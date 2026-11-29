// Meshtastic traceroute from the dashboard (TODO 52, upstream feat/v0.8.1 #170; their
// tests/frontend/rf_traceroute.test.cjs, ported). The node card's probe flow with a fake
// <dialog> and fetch, and the packet detail's route rendering.
// Run: node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

function fixture(packets, { readOnly = false } = {}) {
    let now = 100000;
    const elements = [];
    const requests = [];
    let shown = null;
    function element(tag) {
        const e = {
            tag, style: {}, children: [], open: false, value: '',
            append(...items) { this.children.push(...items); },
            appendChild(item) {
                this.children.push(item);
                if (tag === 'select' && (this.children.length === 1 || item.selected)) this.value = String(item.value);
            },
            insertBefore(item) { this.children.push(item); },
            setAttribute() {}, addEventListener() {}, remove() {},
            showModal() { this.open = true; }, close() { this.open = false; },
        };
        // The "Start traceroute" button is pressed as soon as its handler is set.
        Object.defineProperty(e, 'onclick', { set(fn) { if (e.textContent === 'Start traceroute') queueMicrotask(fn); } });
        elements.push(e);
        return e;
    }
    const context = vm.createContext({
        window: { meshpointReadOnly: readOnly },
        document: { createElement: element, body: { appendChild() {} } },
        URLSearchParams,
        Date: { now: () => now, parse: Date.parse },
        setTimeout(fn) { now += 31000; queueMicrotask(fn); },
        PacketDetailModal: class { show(p) { shown = p; } },
        fetch: async (url) => {
            requests.push(url);
            let data = packets;
            if (url === '/api/messages/channels') data = [{ protocol: 'meshtastic', channel: 2, name: 'Private' }];
            if (url.startsWith('/api/messages/traceroute/')) {
                data = { success: true, packet_id: '000000ab', source_id: '12345678', channel_hash: 55 };
            }
            return { ok: true, json: async () => data };
        },
    });
    vm.runInContext(read('frontend/js/node_cards.js') + '\nthis.Cards = NodeCards;', context);
    const cards = Object.create(context.Cards.prototype);
    Object.assign(cards, { _nodes: [], _tracerouteEnabled: true, _localNodeId: '12345678' });
    return { cards, requests, elements, shown: () => shown };
}

const reply = {
    packet_type: 'traceroute', decrypted: true, capture_source: 'concentrator',
    channel_hash: 55, source_id: 'abcdef01', destination_id: '12345678',
    decoded_payload: { request_id: 171 }, timestamp: new Date(100000).toISOString(),
};

test('sends on the chosen channel and only the matching radio reply completes it', async () => {
    const f = fixture([
        { ...reply, via_mqtt: true },                       // heard via MQTT, not our radio
        { ...reply, channel_hash: 4 },                      // another channel
        { ...reply, decoded_payload: { request_id: 170 } }, // another request
        reply,
    ]);
    await f.cards._runTraceroute('abcdef01');
    assert.equal(f.shown(), reply);
    assert.ok(f.requests.some((url) => url.endsWith('?channel=2&hop_limit=3')));
});

test('MQTT-only or stale replies time out after 60 s', async () => {
    const f = fixture([{ ...reply, via_mqtt: true }, { ...reply, timestamp: new Date(0).toISOString() }]);
    await f.cards._runTraceroute('abcdef01');
    assert.equal(f.shown(), null);
    assert.ok(f.elements.some((e) => e.textContent === 'No reply within 60 s'));
    assert.equal(f.cards._traceRunning, false);
});

test('nothing is sent when our TX path cannot, for a viewer, or to ourselves', async () => {
    const off = fixture([]);
    off.cards._tracerouteEnabled = false;
    await off.cards._runTraceroute('abcdef01');
    assert.equal(off.requests.length, 0);

    const viewer = fixture([], { readOnly: true });
    await viewer.cards._runTraceroute('abcdef01');
    assert.equal(viewer.requests.length, 0);

    const self = fixture([]);
    await self.cards._runTraceroute('!12345678');
    assert.equal(self.requests.length, 0);
});

test('the Traceroute button only shows where it can work', () => {
    const f = fixture([]);
    const can = (n) => f.cards._canTraceroute(n);
    assert.equal(can({ node_id: '!abcdef01', protocol: 'meshtastic' }), true);
    assert.equal(can({ node_id: 'abcdef01' }), true);                         // no protocol = Meshtastic
    assert.equal(can({ node_id: '!12345678', protocol: 'meshtastic' }), false); // our own node
    assert.equal(can({ node_id: 'a1b2c3d4e5f6', protocol: 'meshcore' }), false);
    assert.equal(can({ node_id: 'not-a-node', protocol: 'meshtastic' }), false);
    const viewer = fixture([], { readOnly: true });
    assert.equal(viewer.cards._canTraceroute({ node_id: '!abcdef01' }), false);
});

test('route rendering keeps the return order, marks unknown SNR and uses theme classes', () => {
    const context = vm.createContext({ window: {} });
    vm.runInContext(read('frontend/js/packet_detail_modal.js') + '\nthis.Modal = PacketDetailModal;', context);
    const modal = Object.create(context.Modal.prototype);
    modal._esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); // ours escapes via the DOM
    const rows = modal._traceRows({
        ...reply,
        decoded_payload: {
            request_id: 171, route: ['11111111'], route_back: ['22222222'],
            snr_towards: [4, -128], snr_back: [8],
        },
    }, {});
    assert.match(rows[0].html, /1\.0 dB/);
    assert.match(rows[0].html, /\? dB/);
    assert.match(rows[1].html, /2\.0 dB/);
    assert.match(rows[1].html, /\? dB/);
    assert.match(rows[0].html, /pdm-trace__link--good/);
    assert.match(rows[0].html, /pdm-trace__link--unknown/);
    // Return path is drawn from us back to the target: 22222222's box comes before abcdef01's.
    assert.ok(rows[1].html.indexOf('2222') < rows[1].html.indexOf('ef01'));
    // No fixed colours (light mode): everything comes from the stylesheet.
    for (const r of rows) assert.doesNotMatch(r.html || '', /#[0-9a-f]{6}/i);
});

test('nodes that share a short name get their last 4 hex digits on the route', () => {
    const context = vm.createContext({ window: {} });
    vm.runInContext(read('frontend/js/packet_detail_modal.js') + '\nthis.Modal = PacketDetailModal;', context);
    const modal = Object.create(context.Modal.prototype);
    modal._esc = (value) => String(value);
    const short = { a812269d: 'EMC2', '42e0768f': 'EMC2', '11111111': 'ALAB' };
    const rows = modal._traceRows({
        ...reply, source_id: '42e0768f', destination_id: 'a812269d',
        decoded_payload: { request_id: 171, route: ['11111111'], route_back: [], snr_towards: [], snr_back: [] },
    }, { shortNodeId: (id) => short[id] });
    assert.match(rows[0].html, />EMC2 269d</);
    assert.match(rows[0].html, />EMC2 768f</);
    assert.match(rows[0].html, />ALAB</);   // unique: stays as it is
});
