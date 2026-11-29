/**
 * Slide-out detail drawer for a selected node.
 * Shows identity, signal, telemetry sections, and action buttons.
 */
class NodeDrawer {
    constructor(drawerId, options = {}) {
        this._drawer = document.getElementById(drawerId);
        this._onSendMessage = options.onSendMessage || null;
        this._onViewOnMap = options.onViewOnMap || null;
        this._onTraceroute = options.onTraceroute || null;
        this._canTraceroute = options.canTraceroute || (() => false);
        this._traceOptions = options.traceOptions || (() => ({}));
        this._currentNode = null;
        this._sections = {};
        this._metricsChart = null;
        this._metricsHours = 24;

        if (window.MeshpointNodeFavorites) {
            window.MeshpointNodeFavorites.onChange(() => this._refreshFavoriteButton());
        }
    }

    async open(node) {
        this._currentNode = node;
        this._metricsHours = 24;
        this._renderSkeleton(node);
        this._drawer.classList.add('nd-drawer--open');

        const [detail, metrics, recentPackets] = await Promise.all([
            this._fetchDetail(node.node_id),
            this._fetchMetricsHistory(node.node_id, this._metricsHours),
            this._fetchRecentPackets(node.node_id),
        ]);

        const merged = { ...node, ...detail };
        merged._metricsHistory = metrics;
        merged._recentPackets = recentPackets;
        if (metrics.telemetry && metrics.telemetry.length > 0) {
            merged._telemetryHistory = metrics.telemetry.slice().reverse();
        }
        this._currentNode = merged;
        this._renderFull(merged);
    }

    close() {
        if (this._metricsChart) {
            this._metricsChart.destroy();
            this._metricsChart = null;
        }
        this._drawer.classList.remove('nd-drawer--open');
        this._currentNode = null;
    }

    isOpen() {
        return this._drawer.classList.contains('nd-drawer--open');
    }

    _renderSkeleton(node) {
        const name = this._esc(node.display_name || node.long_name || node.short_name || node.node_id);
        const shortLabel = this._esc(node.short_name || (node.node_id || '').slice(-4)).toUpperCase();
        const color = this._hashColor(node.node_id || '');
        const isFav = !!(window.MeshpointNodeFavorites && window.MeshpointNodeFavorites.has(node.node_id));
        const favClass = isFav ? ' nd-header__favorite--on' : '';
        const favTitle = isFav ? 'Remove favorite' : 'Add favorite';
        const favGlyph = isFav ? '\u2605' : '\u2606';

        this._drawer.innerHTML = `
            <div class="nd-header">
                <div class="nd-header__left">
                    <div class="nd-avatar" style="background:${color}">${shortLabel}</div>
                    <div class="nd-header__info">
                        <div class="nd-header__name">${name}</div>
                        <div class="nd-header__id">!${this._esc(node.node_id)}</div>
                    </div>
                </div>
                <button class="nd-header__favorite${favClass}"
                        data-favorite-toggle
                        aria-pressed="${isFav ? 'true' : 'false'}"
                        aria-label="${favTitle}"
                        title="${favTitle}">${favGlyph}</button>
                <button class="nd-close" title="Close">&times;</button>
            </div>
            <div class="nd-body">
                <div class="nd-loading">Loading details...</div>
            </div>
        `;

        this._drawer.querySelector('.nd-close').addEventListener('click', () => this.close());
        const favBtn = this._drawer.querySelector('[data-favorite-toggle]');
        if (favBtn) {
            favBtn.addEventListener('click', () => {
                if (!this._currentNode || !window.MeshpointNodeFavorites) return;
                window.MeshpointNodeFavorites.toggle(this._currentNode.node_id);
            });
        }
    }

    _refreshFavoriteButton() {
        if (!this._currentNode) return;
        const btn = this._drawer.querySelector('[data-favorite-toggle]');
        if (!btn) return;
        const isFav = !!(window.MeshpointNodeFavorites
            && window.MeshpointNodeFavorites.has(this._currentNode.node_id));
        btn.classList.toggle('nd-header__favorite--on', isFav);
        btn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
        const title = isFav ? 'Remove favorite' : 'Add favorite';
        btn.setAttribute('aria-label', title);
        btn.setAttribute('title', title);
        btn.innerHTML = isFav ? '\u2605' : '\u2606';
    }

    _renderFull(n) {
        const body = this._drawer.querySelector('.nd-body');
        if (!body) return;

        body.innerHTML = '';
        body.appendChild(this._buildActions(n));
        body.appendChild(this._buildMetricsChartSection(n));
        body.appendChild(this._buildInfoSection(n));
        body.appendChild(this._buildSignalSection(n));
        if ((n.protocol || 'meshtastic') === 'meshtastic') body.appendChild(this._buildTracerouteHistory(n));
        body.appendChild(this._buildRecentPackets(n));
        body.appendChild(this._buildDeviceMetrics(n));
        body.appendChild(this._buildEnvironmentMetrics(n));
        body.appendChild(this._buildPositionSection(n));
    }

    _buildActions(n) {
        const div = document.createElement('div');
        div.className = 'nd-actions';

        const msgBtn = document.createElement('button');
        msgBtn.className = 'nd-action-btn nd-action-btn--primary';
        msgBtn.textContent = 'Send Message';
        msgBtn.addEventListener('click', () => {
            if (this._onSendMessage) this._onSendMessage(n);
            this.close();
        });
        div.appendChild(msgBtn);

        if (n.has_position) {
            const mapBtn = document.createElement('button');
            mapBtn.className = 'nd-action-btn';
            mapBtn.textContent = 'View on Map';
            mapBtn.addEventListener('click', () => {
                if (this._onViewOnMap) this._onViewOnMap(n);
                this.close();
            });
            div.appendChild(mapBtn);
        }

        if (this._onTraceroute && this._canTraceroute(n)) {
            const traceBtn = document.createElement('button');
            traceBtn.className = 'nd-action-btn';
            traceBtn.textContent = 'Traceroute';
            traceBtn.title = 'Trace the route to this node over our own radio';
            traceBtn.addEventListener('click', () => this._onTraceroute(n));
            div.appendChild(traceBtn);
        }

        return div;
    }

    /** Collapsible list of the traceroutes this node took part in (as origin,
     * target or a hop on the way), 10 at a time (upstream ae6e6189). Loads
     * only when opened; each entry opens the packet detail with the route. */
    _buildTracerouteHistory(n) {
        const section = document.createElement('div');
        section.className = 'nd-section';
        const header = document.createElement('div');
        header.className = 'nd-section__header';
        header.innerHTML = '<span class="nd-section__title">Traceroutes</span><span class="nd-section__arrow">\u25B6</span>';
        const content = document.createElement('div');
        content.className = 'nd-section__content';
        content.style.display = 'none';
        const list = document.createElement('div');
        list.className = 'nd-trace-list';
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'nd-action-btn';
        more.textContent = 'Show more';
        more.hidden = true;
        content.append(list, more);
        let offset = 0;
        let busy = false;
        const norm = id => String(id || '').replace(/^!/, '').toLowerCase();
        const load = async () => {
            if (busy) return;
            busy = true;
            more.disabled = true;
            const notice = document.createElement('div');
            notice.className = 'nd-section__empty';
            notice.textContent = 'Loading…';
            list.appendChild(notice);
            try {
                const res = await fetch('/api/packets/traceroutes/' + encodeURIComponent(n.node_id) + '?limit=10&offset=' + offset);
                if (!res.ok) throw new Error('History unavailable');
                const packets = await res.json();
                notice.remove();
                const opts = this._traceOptions();
                const name = id => opts.formatNodeId?.(id) || '!' + norm(id);
                for (const p of packets) {
                    const reply = !!p.decoded_payload?.request_id;
                    const from = reply ? p.destination_id : p.source_id;
                    const to = reply ? p.source_id : p.destination_id;
                    const role = norm(n.node_id) === norm(from) ? 'Origin'
                        : norm(n.node_id) === norm(to) ? 'Target' : 'Transit';
                    const item = document.createElement('button');
                    item.type = 'button';
                    item.className = 'nd-trace-item';
                    const title = document.createElement('div');
                    title.className = 'nd-trace-item__title';
                    title.textContent = name(from) + ' \u2192 ' + name(to);
                    const meta = document.createElement('div');
                    meta.className = 'nd-trace-item__meta';
                    meta.textContent = new Date(p.timestamp).toLocaleString() + ' \u00B7 ' + role + ' \u00B7 ' + (reply ? 'Reply' : 'Request');
                    item.append(title, meta);
                    item.addEventListener('click', () => new PacketDetailModal().show(p, opts));
                    list.appendChild(item);
                }
                offset += packets.length;
                if (!offset) {
                    list.innerHTML = '<div class="nd-section__empty">No traceroutes recorded</div>';
                }
                more.hidden = packets.length < 10;
            } catch (e) {
                notice.textContent = e.message;
                more.hidden = false;
            } finally {
                busy = false;
                more.disabled = false;
            }
        };
        header.addEventListener('click', () => {
            const opening = content.style.display === 'none';
            content.style.display = opening ? '' : 'none';
            header.querySelector('.nd-section__arrow').textContent = opening ? '\u25BC' : '\u25B6';
            if (opening && !offset && !busy) {
                list.textContent = '';
                load();
            }
        });
        more.addEventListener('click', load);
        section.append(header, content);
        return section;
    }

    _buildInfoSection(n) {
        const rows = [];
        if (n.hardware_model) rows.push(['Hardware', this._hardwareName(n.hardware_model)]);
        if (n.role != null) rows.push(['Role', this._roleName(n.role)]);
        rows.push(['Protocol', (n.protocol || 'meshtastic').toUpperCase()]);
        const band = this._bandLabel(n.latest_capture_source);
        if (band) rows.push(['Band', band]);
        if (n.firmware_version) rows.push(['Firmware', n.firmware_version]);
        rows.push(['Node ID', `!${n.node_id}`]);
        rows.push(['First Seen', this._formatDate(n.first_seen)]);
        rows.push(['Last Heard', this._formatDate(n.last_heard)]);
        if (n.packet_count) rows.push(['Packets', n.packet_count.toLocaleString()]);

        return this._buildSection('Node Info', rows, true);
    }

    _buildMetricsChartSection(n) {
        const section = document.createElement('div');
        section.className = 'nd-section nd-section--chart';

        const header = document.createElement('div');
        header.className = 'nd-section__header';
        header.innerHTML = `<span class="nd-section__title">Metrics over time</span>
            <span class="nd-section__arrow">\u25BC</span>`;

        const content = document.createElement('div');
        content.className = 'nd-section__content nd-metrics';

        const range = document.createElement('div');
        range.className = 'nd-metrics__range';
        range.setAttribute('role', 'group');
        range.setAttribute('aria-label', 'Time range');
        const ranges = [
            { h: 1, label: '1H' },
            { h: 6, label: '6H' },
            { h: 24, label: '24H' },
            { h: null, label: 'All' },
        ];
        ranges.forEach(({ h, label }) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'nd-metrics__range-btn';
            btn.textContent = label;
            if (h === this._metricsHours) btn.classList.add('nd-metrics__range-btn--active');
            if (h === null && this._metricsHours === null) {
                btn.classList.add('nd-metrics__range-btn--active');
            }
            btn.addEventListener('click', () => this._onMetricsRangeChange(n.node_id, h, range));
            range.appendChild(btn);
        });
        content.appendChild(range);

        const wrap = document.createElement('div');
        wrap.className = 'nd-metrics__chart-wrap';
        const canvas = document.createElement('canvas');
        canvas.className = 'nd-metrics__canvas';
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'Node metrics chart');
        wrap.appendChild(canvas);
        content.appendChild(wrap);

        const hint = document.createElement('p');
        hint.className = 'nd-metrics__hint';
        hint.textContent =
            'Built from telemetry packets and per-packet RSSI. Click legend labels to show or hide lines (RSSI is off by default when there are many points).';
        content.appendChild(hint);

        const empty = document.createElement('div');
        empty.className = 'nd-metrics__empty';
        empty.style.display = 'none';
        empty.textContent = 'Not enough history yet. Values appear as telemetry packets arrive.';
        content.appendChild(empty);

        if (window.NodeMetricsChart) {
            this._metricsChart = new NodeMetricsChart(canvas);
            const ok = this._metricsChart.render(n._metricsHistory);
            if (!ok) {
                wrap.style.display = 'none';
                empty.style.display = 'block';
            }
        } else {
            wrap.style.display = 'none';
            empty.style.display = 'block';
            empty.textContent = 'Chart library not loaded.';
        }

        header.addEventListener('click', () => {
            const visible = content.style.display !== 'none';
            content.style.display = visible ? 'none' : '';
            header.querySelector('.nd-section__arrow').textContent = visible ? '\u25B6' : '\u25BC';
        });

        section.appendChild(header);
        section.appendChild(content);
        return section;
    }

    async _onMetricsRangeChange(nodeId, hours, rangeEl) {
        this._metricsHours = hours;
        rangeEl.querySelectorAll('.nd-metrics__range-btn').forEach((btn) => {
            btn.classList.remove('nd-metrics__range-btn--active');
        });
        const labels = { 1: '1H', 6: '6H', 24: '24H' };
        const activeLabel = hours == null ? 'All' : labels[hours];
        rangeEl.querySelectorAll('.nd-metrics__range-btn').forEach((btn) => {
            if (btn.textContent === activeLabel) {
                btn.classList.add('nd-metrics__range-btn--active');
            }
        });

        const metrics = await this._fetchMetricsHistory(nodeId, hours);
        if (this._currentNode) {
            this._currentNode._metricsHistory = metrics;
            this._currentNode._telemetryHistory = (metrics.telemetry || []).slice().reverse();
        }
        if (this._metricsChart) {
            const wrap = this._drawer.querySelector('.nd-metrics__chart-wrap');
            const empty = this._drawer.querySelector('.nd-metrics__empty');
            const ok = this._metricsChart.render(metrics);
            if (wrap && empty) {
                wrap.style.display = ok ? '' : 'none';
                empty.style.display = ok ? 'none' : 'block';
            }
        }
    }

    _buildSignalSection(n) {
        const rssi = n.latest_rssi ?? n.rssi;
        const snr = n.latest_snr ?? n.snr;
        const rows = [];

        if (rssi != null) {
            const q = this._signalQuality(rssi);
            rows.push(['RSSI', `${rssi.toFixed(1)} dBm`]);
            rows.push(['Quality', q.label]);
        }
        if (snr != null) rows.push(['SNR', `${snr.toFixed(1)} dB`]);
        if (n.latest_hops != null) rows.push(['Hops', n.latest_hops]);

        return this._buildSection('Signal', rows, true);
    }

    _buildDeviceMetrics(n) {
        const rows = [];
        const v = n.latest_voltage;
        const b = n.latest_battery;
        const ch = n.latest_channel_util;
        const air = n.latest_air_util;

        if (v != null) rows.push(['Voltage', `${v.toFixed(2)} V`]);
        if (b === 101) {
            // Meshtastic firmware convention: 101 = externally powered,
            // no battery attached (not a real percentage).
            rows.push(['Battery', '\u{1F50C} Powered']);
        } else if (b != null && b > 0) {
            rows.push(['Battery', `${b}%`]);
        }
        if (ch != null) rows.push(['Channel Util', `${ch.toFixed(1)}%`]);
        if (air != null) rows.push(['Air Util TX', `${air.toFixed(1)}%`]);

        const telem = n._telemetryHistory;
        if (telem && telem.length > 0) {
            const latest = telem[0];
            if (latest.uptime_seconds) {
                rows.push(['Uptime', this._formatUptime(latest.uptime_seconds)]);
            }
        }

        return this._buildSection('Device Metrics', rows, rows.length > 0);
    }

    _buildEnvironmentMetrics(n) {
        const rows = [];
        const temp = n.latest_temperature;
        const hum = n.latest_humidity;

        if (temp != null) {
            const tempLabel = window.MeshpointDisplayUnits
                ? window.MeshpointDisplayUnits.formatTemperature(temp)
                : `${temp.toFixed(1)}\u00B0F`;
            if (tempLabel) rows.push(['Temperature', tempLabel]);
        }
        if (hum != null) rows.push(['Humidity', `${hum.toFixed(0)}%`]);

        if (temp != null && hum != null) {
            const dpC = this._dewPointCelsius(temp, hum);
            const dpLabel = window.MeshpointDisplayUnits
                ? window.MeshpointDisplayUnits.formatTemperature(dpC)
                : `${(dpC * 9 / 5 + 32).toFixed(1)}\u00B0F`;
            if (dpLabel) rows.push(['Dew Point', dpLabel]);
        }

        const telem = n._telemetryHistory;
        if (telem && telem.length > 0) {
            const latest = telem[0];
            if (latest.barometric_pressure) {
                rows.push(['Pressure', `${latest.barometric_pressure.toFixed(1)} hPa`]);
            }
        }

        return this._buildSection('Environment', rows, rows.length > 0);
    }

    _buildPositionSection(n) {
        const rows = [];
        if (n.latitude != null) rows.push(['Latitude', n.latitude.toFixed(6)]);
        if (n.longitude != null) rows.push(['Longitude', n.longitude.toFixed(6)]);
        if (n.altitude != null) {
            const altLabel = window.MeshpointDisplayUnits
                ? window.MeshpointDisplayUnits.formatAltitude(n.altitude)
                : `${Math.round(n.altitude)} ft`;
            if (altLabel) rows.push(['Altitude', altLabel]);
        }

        return this._buildSection('Position', rows, rows.length > 0);
    }

    _buildSection(title, rows, expanded) {
        const section = document.createElement('div');
        section.className = 'nd-section';

        const header = document.createElement('div');
        header.className = 'nd-section__header';
        header.innerHTML = `<span class="nd-section__title">${title}</span>
            <span class="nd-section__arrow">${expanded ? '\u25BC' : '\u25B6'}</span>`;

        const content = document.createElement('div');
        content.className = 'nd-section__content';
        if (!expanded || rows.length === 0) content.style.display = 'none';

        if (rows.length === 0) {
            content.innerHTML = '<div class="nd-section__empty">No data available</div>';
        } else {
            rows.forEach(([label, value]) => {
                const row = document.createElement('div');
                row.className = 'nd-row';
                row.innerHTML = `<span class="nd-row__label">${label}</span>
                    <span class="nd-row__value">${this._esc(String(value))}</span>`;
                content.appendChild(row);
            });
        }

        header.addEventListener('click', () => {
            const visible = content.style.display !== 'none';
            content.style.display = visible ? 'none' : '';
            header.querySelector('.nd-section__arrow').textContent = visible ? '\u25B6' : '\u25BC';
        });

        section.appendChild(header);
        section.appendChild(content);
        return section;
    }

    async _fetchRecentPackets(nodeId) {
        try {
            const url = `/api/packets/by-source/${encodeURIComponent(nodeId)}?limit=15`;
            const res = await fetch(url);
            if (!res.ok) return [];
            return await res.json();
        } catch { return []; }
    }

    _buildRecentPackets(n) {
        const rows = (n._recentPackets || []).map((p) => {
            const type = (p.packet_type || 'unknown').replace(/_/g, ' ');
            const parts = [type];
            const sig = p.signal || {};
            if (sig.rssi != null) parts.push(`${Number(sig.rssi).toFixed(1)} dBm`);
            if (sig.snr != null) parts.push(`${Number(sig.snr).toFixed(1)} dB`);
            return [this._formatDate(p.timestamp), parts.join(' · ')];
        });
        return this._buildSection('Recent Packets', rows, false);
    }

    async _fetchDetail(nodeId) {
        try {
            const res = await fetch(`/api/nodes/${nodeId}`);
            if (!res.ok) return {};
            return await res.json();
        } catch { return {}; }
    }

    async _fetchMetricsHistory(nodeId, hours) {
        try {
            let url = `/api/nodes/${encodeURIComponent(nodeId)}/metrics_history?limit=500`;
            if (hours != null) url += `&hours=${hours}`;
            const res = await fetch(url);
            if (!res.ok) return { telemetry: [], signal: [] };
            return await res.json();
        } catch {
            return { telemetry: [], signal: [] };
        }
    }

    _signalQuality(rssi) {
        // Tier breaks match the packet feed / protocol panels' -100/-115
        // color bands (duplicated in node_cards.js).
        if (rssi > -80) return { label: 'Excellent', cls: 'excellent' };
        if (rssi >= -100) return { label: 'Good', cls: 'good' };
        if (rssi >= -115) return { label: 'Fair', cls: 'fair' };
        return { label: 'Poor', cls: 'poor' };
    }

    _roleName(role) {
        const names = {
            0: 'CLIENT', 1: 'CLIENT_MUTE', 2: 'ROUTER',
            3: 'ROUTER_CLIENT', 4: 'REPEATER', 5: 'TRACKER',
            6: 'SENSOR', 7: 'TAK', 8: 'CLIENT_HIDDEN',
            9: 'LOST_AND_FOUND', 10: 'TAK_TRACKER',
            11: 'ROUTER_LATE', 12: 'CLIENT_BASE',
        };
        if (typeof role === 'number') return names[role] || `ROLE_${role}`;
        return String(role).toUpperCase();
    }

    // `hardware_model` comes over the wire as a stringified raw protobuf
    // enum int (e.g. "70") -- HW_NAMES (meshtastic_hw_names.js) maps it to
    // a real model name, same lookup meshtastic_panel.js's own table uses.
    _hardwareName(model) {
        const num = Number(model);
        if (!isNaN(num) && typeof HW_NAMES !== 'undefined') {
            return HW_NAMES[num] || String(model);
        }
        return String(model);
    }

    /**
     * Band tag from the latest packet's labelled capture source (e.g.
     * "serial_433", "meshcore_usb_868"). Not derived from frequency_mhz:
     * the `serial` Meshtastic USB source stamps a hardcoded placeholder
     * frequency regardless of the stick's real firmware region, so the
     * config-driven capture_source label is the only reliable signal.
     */
    _bandLabel(captureSource) {
        if (!captureSource) return null;
        if (captureSource.endsWith('_433')) return '433 MHz';
        if (captureSource.endsWith('_868')) return '868 MHz';
        if (captureSource === 'concentrator') return '868 MHz';
        return null;
    }

    /** @param {number} tempC stored Meshtastic environment temperature (Celsius). */
    _dewPointCelsius(tempC, humidity) {
        const a = 17.27;
        const b = 237.7;
        const alpha = (a * tempC) / (b + tempC) + Math.log(humidity / 100);
        return (b * alpha) / (a - alpha);
    }

    _formatDate(ts) {
        if (!ts) return '--';
        const d = new Date(ts);
        return d.toLocaleString([], {
            month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit', hour12: false,
        });
    }

    _formatUptime(seconds) {
        const d = Math.floor(seconds / 86400);
        const h = Math.floor((seconds % 86400) / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        if (d > 0) return `${d}d ${h}h`;
        if (h > 0) return `${h}h ${m}m`;
        return `${m}m`;
    }

    _hashColor(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        return `hsl(${Math.abs(hash) % 360}, 55%, 45%)`;
    }

    _esc(str) {
        const el = document.createElement('span');
        el.textContent = str || '';
        return el.innerHTML;
    }
}
