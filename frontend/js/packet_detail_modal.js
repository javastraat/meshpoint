/**
 * Modal breakdown of a single packet from the live WebSocket feed.
 * Reads only the in-memory packet object — no extra API calls.
 */
class PacketDetailModal {
    constructor() {
        this._overlay = null;
        this._selectedRow = null;
        this._onClose = null;
        this._onKeyDown = this._onKeyDown.bind(this);
    }

    /**
     * @param {object} packet — WebSocket packet payload
     * @param {{ formatNodeId?: function, onClose?: function, selectedRow?: HTMLElement }} opts
     */
    show(packet, opts = {}) {
        this.close({ skipCallback: true });

        packet = this._normalize(packet);
        this._onClose = opts.onClose || null;
        this._selectedRow = opts.selectedRow || null;
        if (this._selectedRow) {
            this._selectedRow.classList.add('packet-row--selected');
        }

        const overlay = document.createElement('div');
        overlay.className = 'pdm-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Packet detail');

        const modal = document.createElement('div');
        modal.className = 'pdm-modal';
        modal.addEventListener('click', (e) => e.stopPropagation());

        const timeLabel = this._formatTime(packet);
        modal.innerHTML = `
            <header class="pdm-modal__header">
                <div>
                    <h2 class="pdm-modal__title">Packet detail</h2>
                    <div class="pdm-modal__meta">${this._esc(timeLabel)} · ${this._esc(this._typeLabel(packet.packet_type, packet.protocol))}</div>
                </div>
                <button type="button" class="pdm-modal__close" aria-label="Close">&times;</button>
            </header>
            <div class="pdm-modal__body"></div>
        `;

        const body = modal.querySelector('.pdm-modal__body');
        for (const layer of [
            this._buildLayer('RF', this._rfRows(packet)),
            this._buildLayer('Mesh', this._meshRows(packet, opts.formatNodeId)),
            packet.packet_type === 'traceroute' && packet.decrypted && packet.decoded_payload
                ? this._buildLayer('Route', this._traceRows(packet, opts)) : null,
            this._buildLayer('Payload', this._payloadRows(packet)),
            this._buildLayer('Capture', this._captureRows(packet)),
        ]) {
            if (layer) body.appendChild(layer);
        }

        modal.querySelector('.pdm-modal__close').addEventListener('click', () => this.close());
        overlay.addEventListener('click', () => this.close());
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
        this._overlay = overlay;

        document.addEventListener('keydown', this._onKeyDown);
        modal.querySelector('.pdm-modal__close').focus();
    }

    close(opts = {}) {
        document.removeEventListener('keydown', this._onKeyDown);
        if (this._overlay) {
            this._overlay.remove();
            this._overlay = null;
        }
        if (this._selectedRow) {
            this._selectedRow.classList.remove('packet-row--selected');
            this._selectedRow = null;
        }
        const cb = this._onClose;
        this._onClose = null;
        if (!opts.skipCallback && cb) cb();
    }

    _onKeyDown(e) {
        if (e.key === 'Escape') this.close();
    }

    /** Some protocols' list-endpoint rows (and their own live-WS mirror of
     * that shape) return fields flattened at the top level rather than the
     * destination_id + nested decoded_payload object every other
     * protocol's packet rows already have -- reshape to the common shape
     * here so the rest of this file doesn't need a per-protocol branch in
     * every _xRows method below. A plugin-owned protocol (e.g. DAPNET)
     * registers its own normalize() -- see js/protocol_format_registry.js. */
    _normalize(packet) {
        const fmt = packet && window.getProtocolFormat && window.getProtocolFormat(packet.protocol);
        if (fmt && fmt.normalize) {
            const normalized = fmt.normalize(packet);
            if (normalized) return normalized;
        }
        // GET /api/pager/messages rows carry from_capcode/to_capcode/text
        // top-level too (same reasoning as DAPNET above) -- reshape into
        // the common decoded_payload shape. The real over-the-air JSON
        // (and source_id/destination_id, already shown correctly in the
        // Mesh section above) always has from/to; this was previously
        // dropping them from the Payload section's own JSON dump, a
        // display-only gap, not a sign anything was actually missing
        // from what got sent/stored.
        if (packet && packet.protocol === 'pager' && !packet.decoded_payload) {
            return {
                ...packet,
                decoded_payload: {
                    from: packet.from_capcode, to: packet.to_capcode, text: packet.text,
                    id: packet.packet_id, status: packet.status,
                },
            };
        }
        return packet;
    }

    /** Some protocols' packet_type values carry a prefix (DAPNET's
     * dapnet_alpha, dapnet_numeric, ...) to stay unambiguous next to
     * Meshtastic/MeshCore's own type constants in the shared `packets`
     * table -- strip it back off for display, since every other
     * protocol's types (text, position, advert, ...) already read as
     * plain words. See js/protocol_format_registry.js's `typePrefix`. */
    _typeLabel(type, protocol) {
        if (!type) return type;
        const fmt = window.getProtocolFormat && window.getProtocolFormat(protocol);
        if (fmt && fmt.typePrefix && type.startsWith(fmt.typePrefix)) {
            return type.slice(fmt.typePrefix.length);
        }
        return type;
    }

    /** A traceroute's path as node boxes with the SNR of every hop between
     * them (TODO 52, upstream 4ab5081c + 89788d60): a reply shows Forward and
     * the reported Return path, a request what it collected so far. SNR in
     * the payload is in quarter dB; -128 means the hop didn't report one. */
    _traceRows(packet, opts = {}) {
        const p = packet.decoded_payload;
        const id = v => (typeof v === 'number'
            ? (v >>> 0).toString(16).padStart(8, '0')
            : String(v).replace(/^!/, '').toLowerCase());
        const fmt = v => (id(v) === 'ffffffff' ? 'Unknown hop' : (opts.formatNodeId?.(id(v)) || '!' + id(v)));
        const reply = !!p.request_id;
        const route = Array.isArray(p.route) ? p.route : [];
        const back = Array.isArray(p.route_back) ? p.route_back : [];
        const rows = [];
        // Box labels: the short name, but when two different nodes on this
        // route share one (all of an owner's Meshpoints are often "EMC2"),
        // add the last 4 hex digits so they can be told apart.
        const short = n => opts.shortNodeId?.(id(n)) || id(n).slice(-4);
        const owners = new Map();
        for (const n of [packet.source_id, packet.destination_id, ...route, ...back]) {
            if (n == null || id(n) === 'ffffffff') continue;
            if (!owners.has(short(n))) owners.set(short(n), new Set());
            owners.get(short(n)).add(id(n));
        }
        const boxLabel = n => {
            if (id(n) === 'ffffffff') return 'Unknown';
            const s = short(n);
            return owners.get(s)?.size > 1 && s !== id(n).slice(-4) ? s + ' ' + id(n).slice(-4) : s;
        };
        const render = (label, nodes, snrs, reverse) => {
            const parts = [];
            const box = n => `<span class="pdm-trace__node" title="${this._esc(fmt(n) + ' \u00B7 !' + id(n))}">${
                this._esc(boxLabel(n))}</span>`;
            const link = v => {
                const known = Number.isFinite(v) && v !== -128;
                const db = known ? v / 4 : null;
                const level = !known ? 'unknown' : db >= -7 ? 'good' : db >= -14 ? 'fair' : 'poor';
                return `<span class="pdm-trace__link pdm-trace__link--${level}"><span>${known ? db.toFixed(1) + ' dB' : '? dB'}</span>`
                    + `<span class="pdm-trace__arrow">${reverse ? '\u27F5' : '\u27F6'}</span></span>`;
            };
            const order = nodes.map((_, i) => i);
            if (reverse) order.reverse();
            order.forEach((i, j) => {
                if (j) parts.push(link(snrs[reverse ? i : i - 1]));
                parts.push(box(nodes[i]));
            });
            rows.push({html: `<div class="pdm-row pdm-row--block"><div class="pdm-row__key">${this._esc(label)}</div>`
                + `<div class="pdm-trace">${parts.join('')}</div></div>`});
        };
        if (reply) {
            render('Forward', [packet.destination_id, ...route, packet.source_id], p.snr_towards || [], false);
            const snrs = [...(p.snr_back || [])];
            // The last hop back is to us: our own radio measured that one.
            if (opts.localNodeId && id(opts.localNodeId) === id(packet.destination_id) && !packet.via_mqtt
                && packet.capture_source === 'concentrator' && snrs.length === back.length) {
                const snr = packet.signal?.snr ?? packet.snr;
                if (Number.isFinite(snr)) snrs.push(snr * 4);
            }
            render('Return (reported)', [packet.source_id, ...back, packet.destination_id], snrs, true);
        } else {
            render('Request (observed so far)', [packet.source_id, ...route], p.snr_towards || [], false);
            rows.push({key: 'Target', val: fmt(packet.destination_id)});
        }
        if (opts.elapsedMs != null) {
            rows.push({key: 'Elapsed', val: (opts.elapsedMs / 1000).toFixed(1) + ' s (includes polling)'});
        }
        return rows;
    }

    _buildLayer(label, rows) {
        const rowsEl = document.createElement('div');
        rowsEl.className = 'pdm-layer__rows';
        for (const row of rows) {
            // Skip rows with no meaningful value rather than printing an
            // empty "n/a" / "(unknown)" -- e.g. Modem/RSSI/SNR/Channel on a
            // bare LoRaWAN join. From/To are composite ("name (id)") so they
            // never match and always show.
            if (!row.html && !row.expandable
                && (row.val === 'n/a' || row.val === '(unknown)')) {
                continue;
            }
            if (row.html) {
                rowsEl.insertAdjacentHTML('beforeend', row.html);
            } else if (row.expandable) {
                rowsEl.appendChild(this._expandableBlock(row.key, row.full, row.previewLen));
            } else {
                rowsEl.appendChild(this._row(row.key, row.val, row.valClass));
            }
        }
        // DAPNET has no RF signal metrics at all (see dapnet_source.py --
        // the companion's serial protocol reports none), so its RF layer
        // would otherwise render as a bare "RF" heading with nothing under
        // it once every row above gets skipped -- drop the whole layer
        // instead whenever that happens, for any protocol.
        if (!rowsEl.children.length) return null;

        const layer = document.createElement('section');
        layer.className = 'pdm-layer';
        layer.innerHTML = `<div class="pdm-layer__label">${this._esc(label)}</div>`;
        layer.appendChild(rowsEl);
        return layer;
    }

    _row(key, val, valClass) {
        const row = document.createElement('div');
        row.className = 'pdm-row';
        const cls = valClass ? ` pdm-row__val--${valClass}` : '';
        row.innerHTML = `
            <span class="pdm-row__key">${this._esc(key)}:</span>
            <span class="pdm-row__val${cls}">${this._esc(val)}</span>
        `;
        return row;
    }

    _expandableBlock(key, fullText, previewLen) {
        const wrap = document.createElement('div');
        wrap.className = 'pdm-row';
        const needsToggle = fullText.length > previewLen;
        const preview = needsToggle ? fullText.slice(0, previewLen) + '…' : fullText;

        const keySpan = document.createElement('span');
        keySpan.className = 'pdm-row__key';
        keySpan.textContent = `${key}:`;

        const pre = document.createElement('pre');
        pre.className = 'pdm-payload-text';
        pre.textContent = preview;

        wrap.appendChild(keySpan);
        wrap.appendChild(pre);

        if (needsToggle) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pdm-expand';
            btn.textContent = 'Show more';
            let expanded = false;
            btn.addEventListener('click', () => {
                expanded = !expanded;
                pre.textContent = expanded ? fullText : preview;
                btn.textContent = expanded ? 'Show less' : 'Show more';
            });
            wrap.appendChild(btn);
        }
        return wrap;
    }

    _rfRows(packet) {
        const sig = packet.signal || {};
        const rssi = sig.rssi != null ? sig.rssi : packet.rssi;
        const snr = sig.snr != null ? sig.snr : packet.snr;
        // 0 = not reported (e.g. MeshCore rows stored before the receiver
        // snapshot), same as the feed table: "n/a", not "0.000 MHz · SF0".
        const reported = (v) => (v != null && Number(v) !== 0 ? v : null);
        const freq = reported(sig.frequency_mhz != null ? sig.frequency_mhz : packet.frequency_mhz);
        const sf = reported(sig.spreading_factor != null ? sig.spreading_factor : packet.spreading_factor);
        const bw = reported(sig.bandwidth_khz != null ? sig.bandwidth_khz : packet.bandwidth_khz);
        const protocol = (packet.protocol || '').toLowerCase();
        const cr = sig.coding_rate || packet.coding_rate;

        const modemParts = [];
        // Same field, different meaning per modulation (see
        // simple_packet_feed.js's own comment) -- a pager row's "sf" is
        // really its raw FSK bitrate in bps, not a spreading factor.
        if (sf != null) modemParts.push(protocol === 'pager' ? `${sf}bps` : `SF${sf}`);
        if (bw != null) modemParts.push(`BW${Number(bw)}`);
        // LoRaWAN packet rows from protocol endpoints do not currently
        // carry coding_rate, while live feed packets may. Hide CR for
        // LoRaWAN so both entry points render the same modem label.
        if (cr && protocol !== 'lorawan') modemParts.push(`CR ${cr}`);

        return [
            { key: 'Frequency', val: freq != null ? `${Number(freq).toFixed(3)} MHz` : 'n/a' },
            { key: 'Modem', val: modemParts.length ? modemParts.join(' · ') : 'n/a' },
            {
                key: 'RSSI',
                val: rssi != null ? `${Number(rssi).toFixed(0)} dBm` : 'n/a',
            },
            {
                key: 'SNR',
                val: snr != null ? `${Number(snr).toFixed(1)} dB` : 'n/a',
            },
        ];
    }

    _meshRows(packet, formatNodeId) {
        const fmt = typeof formatNodeId === 'function' ? formatNodeId : (id) => id || 'n/a';
        const hopsTaken = packet.hop_count != null
            ? packet.hop_count
            : (packet.hop_start > 0 ? packet.hop_start - packet.hop_limit : null);
        const hopLabel = packet.hop_start > 0
            ? `${hopsTaken != null ? hopsTaken : '?' } hop${hopsTaken === 1 ? '' : 's'} taken (${packet.hop_limit} left of ${packet.hop_start})`
            : 'n/a';

        const rows = [
            { key: 'From', val: `${fmt(packet.source_id)} (${packet.source_id || 'n/a'})` },
            { key: 'To', val: `${fmt(packet.destination_id)} (${packet.destination_id || 'n/a'})` },
            { key: 'Type', val: this._typeLabel(packet.packet_type, packet.protocol) || 'n/a' },
            { key: 'Protocol', val: packet.protocol || 'n/a' },
        ];
        // Hop info is often unknown (MeshCore direct packets, Meshtastic
        // packets with no hop_start) -- omit the row rather than show "n/a".
        if (hopLabel !== 'n/a') {
            rows.push({ key: 'Hops', val: hopLabel });
        }
        rows.push({ key: 'Want ACK', val: packet.want_ack ? 'Yes' : 'No' });

        if (packet.channel_hash != null && packet.channel_hash !== 0) {
            rows.push({
                key: 'Channel hash',
                val: `0x${Number(packet.channel_hash).toString(16).padStart(2, '0')}`,
            });
        }
        if (packet.relay_node) {
            rows.push({
                key: 'Relay byte',
                val: `0x${Number(packet.relay_node).toString(16).padStart(2, '0')}`,
            });
        }
        if (packet.via_mqtt) {
            rows.push({ key: 'Via MQTT', val: 'Yes' });
        }

        const portnum = packet.decoded_payload && packet.decoded_payload.portnum;
        if (portnum != null) {
            rows.push({ key: 'Portnum', val: String(portnum) });
        }

        // MeshCore adverts carry a node type (0=None 1=Client 2=Repeater
        // 3=Room server 4=Sensor) -- otherwise only a bare int in the JSON.
        const nodeType = packet.decoded_payload && packet.decoded_payload.node_type;
        if (nodeType != null) {
            const labels = { 0: 'None', 1: 'Client', 2: 'Repeater', 3: 'Room server', 4: 'Sensor' };
            rows.push({ key: 'Node type', val: labels[nodeType] || `type ${nodeType}` });
        }

        return rows;
    }

    _payloadRows(packet) {
        const p = packet.decoded_payload;
        const type = packet.packet_type || 'unknown';
        const protocol = (packet.protocol || '').toLowerCase();
        // MeshCore adverts/nodeinfo are decoded, not decrypted with a
        // Meshtastic channel key, so the "Decrypt / No matching key" row
        // is meaningless for it -- always show its decoded content. Same
        // for any plugin-owned protocol broadcast in the clear (e.g.
        // DAPNET/POCSAG) -- see decryptedByDefault in
        // js/protocol_format_registry.js.
        const fmt = window.getProtocolFormat && window.getProtocolFormat(protocol);
        const isMeshcore = protocol === 'meshcore';
        const decryptedByDefault = !!(fmt && fmt.decryptedByDefault);
        const isLorawan = protocol === 'lorawan';
        const decrypted =
            isMeshcore || decryptedByDefault || (packet.decrypted !== false && type !== 'encrypted');
        const hasObj = p && typeof p === 'object' && Object.keys(p).length > 0;

        if (!decrypted && !isLorawan) {
            const hex = (p && p.raw_hex) ? p.raw_hex : null;
            const rows = [
                {
                    key: 'Decrypt',
                    val: 'No matching key',
                    valClass: 'bad',
                },
                { key: 'Channel', val: this._channelLabel(packet) },
            ];
            if (hex) {
                rows.push({
                    key: 'Raw bytes',
                    expandable: true,
                    full: hex,
                    previewLen: 120,
                });
            }
            return rows;
        }

        const rows = [];
        if (!isMeshcore && !decryptedByDefault) {
            if (isLorawan && packet.decrypted === false) {
                rows.push({ key: 'Decrypt', val: 'No app session keys', valClass: 'bad' });
            } else {
                rows.push({ key: 'Decrypt', val: 'Success', valClass: 'good' });
            }
        }
        rows.push({ key: 'Channel', val: this._channelLabel(packet) });

        const summary = this._payloadSummary(packet);
        if (summary) {
            rows.push({ key: 'Content', val: summary });
            // Show every decoded field, not just the ones the summary picked:
            // Meshtastic position/telemetry/nodeinfo carry extras (sats in
            // view, ground speed, precision, humidity, pressure, channel
            // utilization, air-util, uptime, role, public key...) that the
            // one-line summary drops. Skip plain text, where the summary IS
            // the whole payload.
            if (hasObj && type !== 'text') {
                rows.push({
                    key: 'Details',
                    expandable: true,
                    full: JSON.stringify(p, null, 2),
                    previewLen: 480,
                });
            }
        } else if (hasObj) {
            rows.push({
                key: 'JSON',
                expandable: true,
                full: JSON.stringify(p, null, 2),
                previewLen: 480,
            });
        } else {
            rows.push({ key: 'Content', val: 'n/a' });
        }

        return rows;
    }

    _captureRows(packet) {
        return [
            { key: 'Packet ID', val: packet.packet_id || 'n/a' },
            { key: 'Source', val: packet.capture_source || 'n/a' },
            { key: 'Timestamp', val: packet.timestamp || 'n/a' },
        ];
    }

    _channelLabel(packet) {
        if (packet.channel_hash != null && packet.channel_hash !== 0) {
            return `hash 0x${Number(packet.channel_hash).toString(16).padStart(2, '0')}`;
        }
        const name = packet.decoded_payload && packet.decoded_payload.channel;
        return name || '(unknown)';
    }

    _payloadSummary(packet) {
        const p = packet.decoded_payload;
        if (!p || typeof p !== 'object') return '';

        // A plugin-owned protocol's own packet_type values (e.g. DAPNET's
        // dapnet_alpha/numeric/tone/activation) get first refusal on the
        // summary text -- see js/protocol_format_registry.js's
        // `summaryFor`. Falls through to the built-in switch below when
        // it declines (returns undefined) or no format is registered.
        const fmt = window.getProtocolFormat && window.getProtocolFormat((packet.protocol || '').toLowerCase());
        if (fmt && fmt.summaryFor) {
            const custom = fmt.summaryFor(packet.packet_type, p);
            if (custom !== undefined) return custom;
        }

        switch (packet.packet_type) {
            case 'text':
                return p.text || '';
            case 'position': {
                const parts = [];
                if (p.latitude != null) parts.push(`${Number(p.latitude).toFixed(5)}°`);
                if (p.longitude != null) parts.push(`${Number(p.longitude).toFixed(5)}°`);
                if (p.altitude != null) parts.push(`alt ${p.altitude} m`);
                return parts.join(', ');
            }
            case 'nodeinfo':
                return [p.long_name, p.short_name, p.hw_model].filter(Boolean).join(' · ');
            case 'telemetry': {
                const parts = [];
                if (p.battery_level != null) {
                    // Meshtastic firmware convention: 101 = externally
                    // powered, no battery attached (not a real percentage).
                    parts.push(p.battery_level === 101
                        ? '\u{1F50C} battery powered'
                        : `battery ${p.battery_level}%`);
                }
                if (p.voltage != null) parts.push(`${Number(p.voltage).toFixed(2)} V`);
                if (p.temperature != null) {
                    const t = window.MeshpointDisplayUnits
                        ? window.MeshpointDisplayUnits.formatTemperature(p.temperature)
                        : `${Number(p.temperature).toFixed(0)}°C`;
                    if (t) parts.push(t);
                }
                return parts.join(' · ');
            }
            case 'routing':
                return p.error_reason || p.reply_id != null ? `reply ${p.reply_id}` : '';
            case 'traceroute': {
                const route = Array.isArray(p.route) ? p.route.join(' → ') : '';
                return route ? `route: ${route}` : '';
            }
            case 'neighborinfo': {
                const n = Array.isArray(p.neighbors) ? p.neighbors.length : 0;
                return n ? `${n} neighbor(s) reported` : '';
            }
            default:
                return '';
        }
    }

    _formatTime(packet) {
        if (packet.rx_time) {
            return new Date(packet.rx_time * 1000).toLocaleString([], { hour12: false });
        }
        if (packet.timestamp) {
            return new Date(packet.timestamp).toLocaleString([], { hour12: false });
        }
        return new Date().toLocaleString([], { hour12: false });
    }

    _esc(str) {
        const el = document.createElement('span');
        el.textContent = str == null ? '' : String(str);
        return el.innerHTML;
    }
}

window.PacketDetailModal = new PacketDetailModal();
