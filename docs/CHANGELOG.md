# Changelog

### Unreleased

#### Upstream sync

- **The concentrator says what it listens on.** At startup every active
  receive channel is logged (`RX IF8: 869.5250 MHz RF0 BW250`), and each
  captured packet keeps the IF channel it came in on. Groundwork for pinning
  a channel to an RF chain: an invalid pin is refused before the radio is
  touched. No plan pins one yet, so reception is unchanged (upstream
  `feat/164-rf-mapping` #164, not in their main yet).

- **Meshtastic traceroute from the dashboard.** A Traceroute button on a
  Meshtastic node's card and in its drawer (admins only, not for our own
  node) sends a probe over our own radio on the channel and hop limit you
  pick, then waits up to 60 s for the reply. The packet detail shows the
  route there and back as node boxes with the SNR of every hop, and the
  drawer gets a Traceroutes history (as origin, target or hop on the way).
  Two fixes inside: the gateway no longer answers traceroute *replies*
  addressed to it, and its own replies no longer list the requester as the
  first hop back (upstream `feat/v0.8.1` #170, not in their main yet).

- **A Viewer can only read, everywhere.** Every protected route (core and
  plugins) now refuses a Viewer anything but GET/HEAD/OPTIONS, so a write
  route that forgets `require_admin` is still admin-only. A Viewer can
  still change its own password (new `require_session`). In core nothing
  changes in practice (every write was already admin-only); the Reticulum
  plugin 1.1.4 moved plain NomadNet page reads and downloads to GET so
  viewers keep browsing; install it before or with this (upstream
  `b91d994b`).
- **MeshCore nodes get their position from the companion's contact list.**
  The companion knows the advertised coordinates of its contacts, but we
  only copied their names. Now a MeshCore node heard through a key-only
  advert also lands on the map, a later advert without coordinates keeps
  the known position, and an unset (0,0) or invalid pair never erases one.
  A contact refresh doesn't count as reception (last heard and packet
  count stay). For Meshradar users, these nodes reach the heartbeat with
  their position (upstream `4439c2a8`).
- **MQTT: right topics for LongTurbo and USB nodes, honest preview.**
  LongTurbo is now a known standard channel, so its packets get a proper
  MQTT topic instead of an unknown one. Packets from a Meshtastic USB node
  use the channel name that node reports (its hash byte is a table index,
  not a real hash). Configuration → MQTT previews the topics for the
  channels you actually publish, and none for one you don't; long topics
  wrap (upstream `8ba70630`).
- **Fix: the mesh position privacy setting was ignored with a fixed pin.**
  With `transmit.position.coordinate_source: static` (the default) the
  Meshpoint always broadcast its exact pin, whatever
  `location_precision` said; that setting only worked for live GPS. It now
  applies to both. **The default is `approximate`**, so a Meshpoint on the
  defaults now broadcasts its pin rounded to two decimals (about a 1 km
  grid) instead of exactly; set `location_precision: exact` to keep the old
  behaviour. Configuration → GPS always shows the setting. A skipped
  broadcast ("none" or no coordinates) now also waits a full interval
  before trying again (upstream `5a9383d2`).
- **Fix: received channel messages were all stored as channel 0.** The
  conversation knew the channel (broadcast:<protocol>:<index>), but the
  message row itself always said channel 0; now it stores the real index
  (MeshCore, Meshtastic by hash, USB-node channel name, keyed channels).
  DMs and unmapped channels stay 0 (upstream `121c2d3a`).
- **MeshCore USB companions: steadier connection.** Restarting message
  fetching after a send no longer stacks up an extra subscription each time
  (the library's start isn't idempotent). On CP210x USB bridges (older
  ESP32 boards) DTR is released after opening, so the companion no longer
  falls into its rescue console; native USB boards are unchanged, and a
  node that doesn't answer still gets one retry with DTR inverted. An
  unplugged companion, or the library reporting the link gone, reconnects
  within seconds instead of after missed health probes. A failed connect is
  cleaned up, and an unplugged/busy port logs one line instead of a
  traceback (upstream `b91d994b`).
- **Messages is read-only for a Viewer.** A Viewer login no longer sees New,
  the compose box is disabled ("Read-only: sending needs an administrator"),
  there is no delete button, and opening a chat no longer tries to mark it
  read. Reading, filters, favourites and Monitor work as before. The server
  already refuses these writes for a Viewer (upstream `b91d994b`).
- **README: hardware and accessory links for EU868.** A table of optional
  parts (Heltec V3/V4, Seeed XIAO kit, RAK starter kit, CM4 base board,
  antennas, hub, cables, SD card, GPS) with plain manufacturer links and
  the 868 MHz variants. Upstream's version uses Amazon affiliate links and
  915 MHz parts; this one has neither (upstream `d476e296`).
- **Docs: USB nodes guide, "nodes" instead of "sticks", security notes.**
  New `docs/USB-NODES.md`: how to add Meshtastic USB nodes and MeshCore
  companions next to the concentrator (adapted to this fork: no nRF DFU or
  CP210x DTR release yet, `meshcore_usb` as a list, TCP companions), linked
  from the README and CONFIGURATION. Meshtastic radios on USB are called
  "nodes" in the docs and the Serial/firmware cards (GPS sticks stay
  sticks). `SECURITY.md` explains what the Viewer role, the web terminal
  switches and plugin sources mean here (upstream `58e4e9b1`, `4ad2903f`,
  `b91d994b`).
- **MeshCore: one command at a time per companion.** Sends, adverts,
  contacts, repeater polls, channel sync, renames, device queries and the
  health probe used to overlap on the companion's serial line, so the
  library could take another command's reply or time out, and a timeout
  made Meshpoint reconnect the companion. They now take turns on one lock
  per companion, shared by the TX client and that companion's capture
  source; a radio change holds it for the whole set-and-reboot. A send
  during a repeater poll waits for the poll to finish (upstream
  `b91d994b`, `6ea8de00`).
- **MeshCore: Set Radio waits for the companion.** Changing a companion's
  radio from Configuration → MeshCore failed on a Heltec V4.3 with
  "MeshCore handshake failed during exclusive radio set". The exclusive
  connection now waits 3 s after closing the live one before the reset
  pulse, 3 s after the pulse before opening, and 1 s before the retry with
  DTR inverted (as the meshcore library does itself).
- **Optional public view.** Settings → Auth → Public view lets an
  administrator share a read-only summary page that anyone can open without a
  login: node counts (Dashboard), packet and signal averages (Stats) and the
  configured radio parameters (Radio), each page chosen separately. Off by
  default; never names, IDs, positions, messages or configuration; no session
  and no live connection for visitors; numbers cached for 10 seconds. See
  `docs/DASHBOARD-ACCESS.md` (upstream `b91d994b`).
- **A broken channel key no longer crashes Meshpoint.** A Meshtastic channel
  with an invalid Base64 PSK in `local.yaml` used to stop the service at
  startup. Now that one channel is marked unavailable (the other channel
  numbers stay the same), sending on it is refused instead of quietly using
  the primary key, and Configuration → Channels shows "Channel unavailable.
  Enter its Base64 PSK." The Channels editor rejects an invalid key before
  saving anything. MeshCore channel keys have their own list, and a
  Meshtastic channel save no longer drops them until the next restart
  (upstream `c2e6c495`).
- **Preset chips and a preset filter on the dashboard.** Every packet in the
  table gets a chip for the preset it came in on (LF, MF, LT, SF ... from its
  SF and bandwidth; MC for MeshCore, LM for LocalMesh; LongMod is "LMd" here,
  because LM already means LocalMesh). Pills in the Packets header ("All"
  plus every preset heard so far) show only that preset in the packet table,
  the node list and on the map; the choice is remembered. On the map every
  node shows its preset chip next to its dot, and popups name the preset
  (upstream `829a17e4`, `45adf5c5`).
- **Update progress at the top.** Settings → Updates shows the progress of
  an apply or rollback (steps, live output) at the top of the page and
  scrolls to it, instead of below "Automatic checks" where it was easy to
  miss. Release notes and the update log stay below.
- **Thin scrollbars everywhere; small "24h / total" labels.** Every page,
  core and plugin, gets thin scrollbars in theme colours instead of the
  browser's bright default track (Dashboard Nodes list, packet table, plugin
  lists); lists with their own style keep it. The Dashboard's "24h / total"
  labels used an unstyled class and showed as large text; they now look like
  every other card's small grey label.
- **One look for all plugin pages.** Plugin pages (and the theme editor)
  share upstream's plugin-page style: cards, tabs, buttons, input fields,
  tables and fieldsets follow the active theme the same way on every
  plugin, with clear focus rings and disabled buttons, and a phone layout
  under 640 px (stats two per row, tables scroll in their box). Built-in
  pages are untouched (upstream `b91d994b`, `css/plugin_pages.css`).
- **Plugin store look for Browse.** Settings → Plugins → Sources → Browse
  shows a source's plugins and themes as cards in a grid: icon, category,
  a one-line description, installed/update badge, details fold-out and the
  Install/Update/Reinstall button, with a search box and category chips
  (Networks, Radio, Aviation, Sensors, Paging, Tools, Examples, Themes).
  The Sources tab opens with upstream's "Optional modules" banner.
  Batch selection, dependencies and pinning work as before (look after
  upstream `b91d994b`, `ede788c8`).
- **Plugins know the Meshpoint's region.** Plugins get `reg.radio_region`
  (the configured `radio.region`), so they can pick region defaults; the
  radio plugin uses it for FM de-emphasis, 75 µs in the US and South Korea,
  50 µs elsewhere (upstream `b91d994b`).
- **Installer repairs an interrupted dpkg first.** On an upgrade,
  `install.sh` and `install-debian.sh` now run `dpkg --configure -a`
  before any apt call, so an earlier run or apt upgrade cut short (power
  cut, Ctrl+C, dropped SSH) no longer makes every apt-get refuse with
  "dpkg was interrupted". The full `apt-get upgrade` and the venv refresh
  stay as they were (upstream `3ca92469`, which skips both; ours keeps
  them because the dashboard Apply never runs `install.sh`).
- **Docs: dashboard access, docs index, more common errors and FAQ.**
  New `docs/DASHBOARD-ACCESS.md` (administrator vs. Viewer, enabling a
  Viewer, the switches only the device can set; no public view in this
  fork) and a `docs/README.md` index of all guides. COMMON-ERRORS gains:
  Viewer gets 403, restore rejecting symlinks and other non-regular
  members, USB `Permission denied` after the `0660`/`dialout` rule, a
  Meshtastic USB node that keeps retrying while the rest runs, and the
  REBOOTING/RECONNECTING pill after Set Preset. FAQ: adding USB radios,
  the USB workaround for a second preset, plugins are optional, Viewer as
  read-only login, and MeshCore over TCP is now a yes. ONBOARDING: adding
  a Meshtastic USB radio and optional extras (upstream `b91d994b` and the
  v0.8.0 docs; their public-view, nRF DFU, PiMesh and P25 parts left out).
- **Stats: range follows a km/mi switch at once; small frontend fixes.**
  The Range cards (direct, mesh, MeshCore) redraw as soon as the distance
  unit changes instead of on the next poll. The packet detail popup shows
  `n/a` instead of "0.000 MHz · SF0 · BW0" for MeshCore packets stored
  before the receiver snapshot. Transmit settings end in "Transmit save
  failed." when a request is rejected instead of staying on "Saving…".
  More tests: top-bar MeshCore badges, MeshCore send feedback in the chat,
  and an audit that every write route in the app needs an admin or a
  write-checked session, also on newer FastAPI (upstream `b91d994b`,
  `553bdd83`, `471a81da`, `fc15bc36`).
- **CI: frontend tests and `httpx2`.** CI also runs the Node frontend tests
  and installs `httpx2`, which newer starlette's TestClient needs; ruff
  stays pinned at 0.15.1 (upstream release-candidate CI).
- **Node list can sort by packets.** "Sort: Packets" puts the busiest nodes
  first (nodes without packets last, ties by last heard; favourites stay on
  top). Comparator by yourasmit15-web, upstream PR #128 (upstream `b91d994b`).
- **Fix: a viewer opening a chat marked it read for everyone.** Marking a
  conversation read is now admin-only, like every other write in Messages;
  a viewer's chat still opens, the shared unread count stays (upstream
  `b91d994b`).
- **Plugin sources: upstream's catalog as a preset.** Settings → Plugins →
  Add source now also offers "Meshpoint upstream (KMX415)" next to
  Einstein's; its description says its shared plugins are older than ours
  (upstream `622ce563`).
- **Docs: Heltec HT-M2808 guide, Bobcat G285, RAK6421 store link.** New
  community installation guide for the Heltec HT-M2808 (sicXnull, upstream
  PR #138; not verified on this fork), linked from the README and hardware
  matrix. The Bobcat guide now has a separate G285 recipe (SPI1, GPIO
  125/122/149; upstream #137) next to the G295 one. The README's RAK
  WisMesh Pi Node link points to the current RAK6421 store page. The
  G285 then got its own guide, `BOBCAT-G285.md` (image-specific microSD/SPI1
  install, upstream #165), and `BOBCAT-300.md` points there. These guides
  clone this fork, like the README (upstream `486a2d2e`, `44262226`,
  `ba50853f`, `c7bf59f4`, `72a9c2cd`, branch `fix/bobcat-g285-docs-
  reconciliation`: `fd5b4d1d`, `dd834718`).
- **MeshCore: TCP companions, TX switch, and verified channel saves.**
  A MeshCore companion can now also be reached over TCP (MeshCore on the
  same Pi, or a companion with WiFi firmware), set per companion in
  `local.yaml` under `capture.meshcore_usb`: `connection_type: tcp`,
  `tcp_host`, `tcp_port` (default 127.0.0.1:5000); a wrong value skips
  that companion with an error instead of stopping the service, and the
  dashboard keeps these fields when it saves the companion list.
  Switching TX off under Configuration → Transmit now also stops MeshCore
  channel messages, DMs and adverts right away (before: only after a
  restart). Saving MeshCore channels writes them to the companion and
  reads every slot back before reporting success; if a key or removal
  didn't stick, the save says so (upstream `6ea8de00`).
- **MeshCore: hover or tap "Heard N repeats" to see which repeaters.**
  A small popover lists each heard copy's repeater path, with names from
  the local node list where the ID prefix matches one node (else
  "Ambiguous" / "Unknown repeater"), and RSSI/SNR as measured at this
  Meshpoint's radio. Up to the first 32 copies per message keep their path
  (new `heard_paths` column, added on startup); older messages may have a
  count without paths. Escape, the close button or a tap outside closes it
  (upstream `a451d1e2`).
- **MeshCore send feedback in Messages: repeats heard, DMs delivered.**
  A channel message sent from the dashboard shows "Heard N repeats": how
  often this Meshpoint's own companions heard repeaters pass it on
  (matched by channel key, exact text and timestamp; not unique repeaters
  or reach). With several companions, their copies add up on one message.
  A DM shows "Sent · Delivery unconfirmed" until the recipient's ACK comes
  in, then "Delivered" (received, not read). Stored with the message
  (new `heard_repeats` column, added on startup) and updated live; echoes
  and ACKs are matched for 15 minutes after sending, up to 128 recent
  sends (upstream `e8c4c6e1`).
- **MeshCore: adverts get their own signal and hop count, packets their CR.**
  An advert took the RSSI/SNR of whatever RF frame the companion logged
  last, which could be another packet. It is now matched to its own raw
  advert frame by full public key (one copy within 2 s, else unchanged),
  and then also gets its hop count from that frame's flood path. MeshCore
  packets also carry the companion's coding rate (CR 4/5 instead of
  "N/A"), taken when the packet came in, and it survives a page reload
  (upstream `fc15bc36`).
- **Meshtastic USB shows REBOOTING or RECONNECTING while recovering.**
  After Set Preset / Set Region / Bluetooth the node
  reboots: the top-bar chip now shows an amber "REBOOTING 12s" countdown,
  "RECONNECTING" after a lost link, and Configuration → Serial says which
  of the two is happening and when the next try is, updating live. The
  top bar polls every second while that lasts, back to 10 s after. The
  first retry after a reboot waits 15 s so it isn't spent on a board that
  is still booting (upstream `459c4d7c`).
- **Fix: a Meshtastic USB node that dropped while running never came back.**
  The reconnect loop only ran when the first connect failed. Set Preset,
  Set Region and Bluetooth saves reboot the node, and an unplug or USB
  hiccup drops the link too: the dashboard stayed green, no packets came
  in until a service restart. The dead link is now closed and reconnected
  with the same backoff (5 s up to 60 s), on meshtastic's
  `connection.lost` and right after those config writes (upstream
  `93866842`).
- **MeshCore cards show a plugged-in USB companion even with TX off.**
  Configuration → MeshCore said "No companion connected" and the Radio
  page's companion card "NONE" whenever native TX was off, even while the
  USB companion was connected and receiving. They now say "USB companion
  connected" / "USB CONNECTED", using each capture source's own status
  (already shown in the top bar) (upstream `23a5fe7e`).
- **Fix: every dashboard stats refresh froze the whole service for 0.5 s.**
  `/api/device/metrics` (and remote `get_metrics`) measured the CPU with
  `psutil.cpu_percent(interval=0.5)` inside the event loop: every request,
  websocket and the concentrator receive loop stood still for half a
  second, every 15 s per open dashboard. A background task now samples the
  CPU every 2 s and requests read that value; for the first ~2 s after a
  start it shows "N/A" (also in `meshpoint report`) (upstream `4d4b22df`).
- **Meshtastic channel listens for the 16-symbol preamble Meshtastic sends.**
  The SX1302 HAL sets the LoRa service modem (ch8, Meshtastic) to an
  8-symbol RX preamble on every start; Meshtastic transmits 16. It is now
  set to 16 after every start, including "Restart concentrator", and read
  back; the log says `LoRa service modem RX preamble verified: 16 symbols`.
  LoRaWAN (ch0-7), the pager (ch9) and TX are untouched. Unlike upstream,
  a failure here is logged and receiving carries on with the HAL default,
  instead of stopping the concentrator (upstream `fcacc92b`, #179).
- **Relay: no more relaying our own packets, and relays carry our ID.**
  The native relay could forward a Meshtastic packet this Meshpoint sent
  itself when it heard it back; those are now skipped (`own_packet`). A
  relayed packet now carries this node as the last relayer (header byte
  15), instead of the previous relayer's byte, so other nodes see who
  really passed it on. Source, packet ID, channel, next hop and payload
  stay untouched (upstream `f4d19492`, #175/#182).
- **Fix: after "Restart concentrator" nothing was received any more.** The
  restart ended the receive loop for good, so the gateway stayed deaf
  until meshpoint itself was restarted. The loop now waits while the
  SX1302 is stopped and reconfigured, and carries on after it; a failed
  restart still stops capture cleanly (upstream `027899ed`, #176).
- **Espressif USB rule keeps an operator's own rule.** And the service
  can't lose its radios over it. The installer and the updater used to overwrite
  any `99-meshpoint-esp.rules` that wasn't ours; now they only replace a
  missing rule or our old world-writable `0666` one. Before tightening it
  to `0660`/`dialout` they make sure the `meshpoint` user is in `dialout`,
  so a box without that group doesn't lose access to its Heltec/T-Beam
  (upstream `5ff1ec6a`).
- **Fix: closing the web terminal with `exit` left the shell behind.** After
  `exit` the read side marked the session closed, and `terminate()` then
  returned straight away: the shell was never reaped (a zombie per
  session) and the PTY file descriptor stayed open. Cleanup now always
  reaps the shell and closes the PTY exactly once (upstream `1b2c8ff5`, #166).
- **MQTT: Meshtastic packets carry the time we received them.** `rx_time`
  is set from the capture time, for decoded and encrypted packets, so MQTT
  consumers no longer have to guess it from the publish time (upstream
  `06af14ba`).
- **Fix: received packets always showed coding rate 4/8.** They now show
  the rate they were sent with (upstream `536a9149`, #163). The concentrator never passed the
  HAL's received coding rate on, so every packet got the default "4/8",
  also LongFast and MeshCore traffic that is really 4/5. It now shows the
  real rate (4/5-4/8), or "Unknown" for a value the HAL doesn't define.
  Packets loaded from the database (page reload) showed "4/8" for the
  same reason; the packets table doesn't store the coding rate, so those
  now show no CR at all instead of a wrong one. Display only: our own TX
  setting is untouched.

- **ACARS refuses a mistyped frequency.** A wrong entry in
  `plugins.acars.freqs` (`131.725MHz`, `1317.25`, more than 8 channels) used
  to go straight to acarsdec, which failed vaguely or listened on nothing.
  Start now stops with a clear message in the tab (1 to 8 numbers between
  118 and 137 MHz); without the setting the EU channels stay the default
  (acars plugin, check after upstream `meshpoint-plugins`).

#### Dashboard

- **Reloaded packets keep their coding rate.** The packets table now stores
  the received coding rate (4/5-4/8), so after a page reload the packet
  modal still shows `CR 4/5` (or whatever was really received) instead of
  no CR at all. Packets stored before this update have none and stay
  without. A placeholder ("Unknown", "N/A") is never stored. The new column
  is added once at startup. Our own addition, not in upstream.
- **Fix: Repeaters page Trends lost the pressure and humidity lines after
  a MeshCore 1.18 update.** The poller stored a repeater's sensors by fixed
  LPP channel numbers (barometer on channel 3, humidity on 4), but 1.18
  numbers its sensors differently (barometer on 2, humidity on 3), so
  pressure and humidity were no longer written to the history, while the
  Sensors card, which lists every reading, still showed them. Pressure and
  humidity are now matched on sensor type, whatever channel they're on.
  The gap since the update stays: those readings were never stored.
- **Settings → System: "Display units" card renamed "Display &
  notifications"**, with a description that also covers the message
  notification options (popup/sound) added to it earlier.

- **Fix: disabling `tls_enabled` could leave Firefox permanently
  redirecting to HTTPS anyway.** The plain-HTTP `:8080` → HTTPS
  redirect used `308` ("permanently" moved), which browsers are free
  to cache indefinitely on that promise alone, no `Cache-Control`
  needed -- confirmed live: a real user's Firefox kept redirecting to
  `:8443` hours after `tls_enabled` was turned off and the service
  restarted, because `308` had told it this was forever. But the
  redirect isn't actually permanent -- it only exists while
  `tls_enabled` is on. Now `307` (preserves the same "don't silently
  convert a non-GET request to GET" behavior `308` did, unlike
  `301`/`302`) with an explicit `Cache-Control: no-store`, so this
  can't happen going forward. Recovering from an already-cached `308`
  on an older build still needs a manual Firefox cache clear (with the
  time range set to **Everything**, not a limited window) -- see
  "Firefox still redirecting..." under `tls_port` below.
- **The self-signed HTTPS cert now reads "issued by us, to you"
  instead of "meshpoint" on both sides.** Issuer (fixed): `CN=meshpoint`,
  `O=Meshpoint`, `L=Earth`, `OU=https://github.com/KMX415/meshpoint`
  (credit to the upstream project). Subject: `CN=<device.device_name>`
  -- the specific device the cert belongs to -- plus the same
  `O=Meshpoint`/`OU=...` as the issuer, but not `L=Earth` (fine as the
  software's own origin, a stretch as this specific device's).
  Purely cosmetic, no effect on browser trust (still self-signed by the
  same embedded key either way, still shows the expected warning) --
  diverging the CN doesn't change what "self-signed" means
  cryptographically. Renaming the device now also triggers the same
  automatic cert regeneration an IP/hostname drift already did. New
  `meshpoint tls-regenerate` CLI command force-regenerates the cert/key
  on demand, restart to apply -- useful for picking up a fixed-issuer-
  field change, since nothing watches those for drift.
- **Local map tiles.** OSM raster with a dark invert filter, replacing
  CARTO Dark Matter after anonymous CARTO raster requests started
  returning an API-key watermark.
- **Map tile source is now configurable, for offline/emergency use.** New
  `dashboard.map_tile_url` (default: today's public OSM server, unchanged)
  feeds both the Dashboard and Topology maps through one shared helper
  instead of each hardcoding the URL. Point it at a local tile source (e.g.
  the community `offline-map` plugin's own `/api/offline-map/tiles/...`
  route) to read pre-downloaded tiles straight off disk with no internet
  reachable at all.
- **Web terminal's Settings toggle needs a filesystem-only opt-in first.**
  Settings → System's "Web terminal" card is now hidden by default (no
  card, no note, no hint it exists) until `web_terminal_toggle: true` is
  hand-set under `dashboard:` in `config/local.yaml` and the service
  restarted. Once opted in, the existing on/off checkbox works as before.
  Closes the same class of gap as the plugin-sources change below: a
  hijacked admin session could previously enable the terminal and
  self-trigger a restart via two ordinary admin-audited API calls, no
  filesystem access needed.
- **Fix: several pages' content sat noticeably further from the topbar
  than others, and Stats/RF Environment/every Configuration subtab had
  their top padding silently doubled.** Found while comparing
  screenshots of Dashboard, Topology, Bluetooth Scanner, and WiFi &
  Network side by side. A full audit of every page's top-of-content
  spacing turned up three real double-applied-padding bugs, on top of
  the community-plugin one fixed earlier this session (see
  `raspberry-network`/`bluetooth-scanner` above): **Stats** (48px
  instead of 24px) and **RF Environment** (40px instead of 20px) both
  had their real content class (`.stats-panel`/`.rf-panel`) applied
  twice -- once on the static host `<div>` in `index.html`, again on
  the div the page's own JS renders inside it on first load. Fixed by
  dropping the class from the static host, matching how every other
  page's host div is unclassed and lets its own JS supply the real
  wrapper. **Every Configuration subtab** (Identity, Radio, Channels,
  MeshCore, Serial, Firmware, Transmit, MQTT, GPS, Peripherals,
  Repeater Poll, Metrics) plus **Settings → Storage** had 56px instead
  of 24px: their static host divs keep a `section__placeholder`
  skeleton class (32px padding, meant only for the "Loading..." text
  shown before the real card mounts) forever, because
  `configuration_panel.js`'s mount routines clear `innerHTML` but never
  touched `classList`. New `_mountHost()` helper does both together,
  used at all 13 call sites. Settings → Storage specifically had no
  matching outer padding rule at all (`configuration.css`'s
  `[data-section^="configuration/"]` selector doesn't match its
  `settings/storage` route), so removing the stale class alone
  would've left it flush -- added it to that same selector instead
  of inventing a separate rule, since Storage's mount logic already
  lives in this same file. **Topology** now also gets a real page title
  (`<header class="lw-panel__head">`, "Topology") above the graph panel,
  matching every other list/graph page, instead of the small uppercase
  toolbar caption ("MESH TOPOLOGY" inside `.panel__header--tabs") it
  had before -- that toolbar label is meant for a sub-panel caption
  like Bluetooth Scanner's "Devices", not a page title, and read
  noticeably smaller/plainer once placed side by side with LoRaWAN/
  Reticulum's real titles. Safe to add without touching the graph's own
  sizing: `.topo-canvas-wrap`'s height is a fixed `min(65vh, 640px)`,
  not inherited from the panel's own box, so `topology_tab.js`'s
  `_resize()` (reads the wrap's actual `clientWidth`/`clientHeight` at
  call time) just sees whatever space is left, no hardcoded assumption
  to break. The new title skips the usual `clamp()` side inset other
  page titles get, though -- the graph panel itself has always sat
  edge-to-edge with no side margin (deliberate, screen space matters
  for a mesh diagram), so an indented title above a flush-edge panel
  would've been its own new mismatch. Checked Reticulum Browser too
  (the user's specific comparison point) -- already correct,
  `.lw-panel__head` throughout,
  no change needed. Dashboard's own tighter 8px top padding and
  Settings/RTL-SDR/Offline Maps/OLED's 24px are unchanged, deliberately
  -- different page types (dense overview vs. list-with-table vs.
  form-heavy settings) reading with different visual weight is
  intentional, not an inconsistency to stamp out.
- **Fix: card boundaries were invisible on Settings → Themes, Settings →
  System, and Settings → Plugins, in both Light and Dark theme.** Every
  card on those three pages (`<article class="auth-card">` -- "Default
  theme," "Display units," "Backup and restore," the plugin browse/
  source cards, ...) showed its title/text/fieldsets fine but had no
  visible background or border around itself, confirmed live in both
  themes from screenshots. Root cause: `.auth-card`'s background/border/
  radius, plus every `.auth-status`/`.auth-form` input's colors, were
  CSS custom properties (`--auth-card-bg`, `--auth-card-border`, ...)
  defined only on `.auth-panel` -- correct for Settings → Auth, which
  carries that class, but `.auth-card` is also reused by Settings →
  Themes (`.theme-editor`), Settings → System (`.dangerous-panel`), and
  Settings → Plugins (`.plugins-panel`), none of which are `.auth-panel`
  too -- so every one of those tokens was simply undefined there, in
  every theme, not a light/dark-specific gap. Hoisted the whole token
  set to `:root` (`frontend/css/settings.css`) so any page can use
  `.auth-card`/`.auth-status`/etc. correctly regardless of its own
  container class. While there, `--auth-card-bg`/`--auth-card-border`/
  `--auth-input-bg`/`--auth-input-border` turned out to be exact
  numeric duplicates of the already-theme-aware `--overlay-weak`/
  `--hairline` (dashboard.css) in dark mode, just never given a light-
  theme override of their own -- aliased them to those tokens instead
  of keeping separate copies, which also fixes what would otherwise
  have been a second, light-theme-only near-invisible-card bug on top
  of the scoping one. `--auth-danger`/`--auth-success` kept their own
  distinct hex values (not aliased to `--accent-red`/`--accent-green`
  -- a deliberately different, close-but-not-identical shade for this
  UI) since they already read correctly unthemed on either background.
- **Settings → System's cards now flow into a responsive grid instead
  of stacking full-width, one per row.** With borders now visible
  (above), the "Display units"/"Backup and restore"/"Landing page"/
  "Web terminal" cards took up the whole content width each on a wide
  screen even though most of them are short and narrow. Wrapped them
  in `.auth-panel__grid` -- the exact same responsive grid
  (`repeat(auto-fit, minmax(320px, 1fr))`) Settings → Auth already uses
  for its own five cards -- rather than inventing a new layout. Removed
  `.meshpoint-display-card`/`.backup-restore-card`'s old `margin-bottom`/
  `max-width` rules, which were doing this page's spacing and width-
  capping job in the old single-column layout and would've fought the
  grid's own `gap`/column tracks otherwise (double-applied spacing, and
  a fixed width narrower than the column actually available).
- **Configuration → Peripherals' four cards (Board preset/Fan/Status
  LED/User Button) get the same fix, plus their own narrow fields
  finally flow into columns.** Same full-width-stacking issue as
  Settings → System above, so a new `.cfg-section--grid` modifier
  (`repeat(auto-fit, minmax(320px, 1fr))`, `align-items: start` since
  these four cards' heights vary a lot more than System's did) wraps
  them -- scoped to this modifier rather than changing `.cfg-section`
  itself, since Radio's own two-card page also uses `.cfg-section` and
  deliberately wants its (tall, complex) cards to keep stacking full
  width. Separately, the Fan/Status LED/User Button forms' own
  `.cfg-field--narrow` fields (GPIO pin, ramp thresholds, hold times,
  ...) were never wrapped in `.cfg-row`, the grid-of-narrow-fields
  convention Configuration → GPS/MQTT/MeshRadar's own cards already use
  -- so six 140px-capped fields on the Fan card were stacking one per
  row instead of flowing into a compact grid alongside each other.
  Wrapped each form's narrow-field group in `.cfg-row` to match.
- **OLED Display's page (a community plugin) rebuilt on the shared page
  chrome instead of its own bespoke look.** It had a bare `<h2>`/`<p>`
  page title (core's generic `.plugin-page` fallback, meant for a
  minimal plugin with no CSS of its own) and its own `.oled-card` class
  for "Live preview"/"Settings" -- visibly different from every other
  settings-shaped page. Title now uses `.lw-panel__head`/
  `.lw-panel__title` like every other plugin page. The old single
  eight-field "Settings" card is now two: **Hardware** (I2C address,
  controller -- physical wiring, set once per board) and **Settings**
  (on/off, timing, rotation -- everything behavioural), matching how
  Peripherals itself splits Fan/LED/Button into separate cards instead
  of one giant form, and incidentally fixing a real spacing problem the
  single-card version had -- sitting in a 2-item grid next to Live
  preview gave it a much wider column than Peripherals' own cards ever
  get, so `.cfg-row`'s auto-fit spread every narrow field into one wide
  row with long labels wrapping over lone 140px inputs. Both cards
  still submit together as one `PUT /api/oled-display/settings` call
  (`_save()` unchanged) -- kept in a single `<form>` wrapping both
  `.cfg-card`s rather than splitting the backend, with `display:
  contents` on the form so it doesn't become its own grid cell and
  break the three cards out of the shared row; each card gets its own
  `type="submit"` Save button (either one saves everything) so every
  card visually has an action, matching every other multi-card page.
  Fields get the same `.cfg-row`/`.cfg-field--narrow` treatment
  Peripherals' cards just got above, and the two checkboxes switched to
  the real `.cfg-field--toggle` markup instead of nesting a checkbox
  inside a label's text span (worked by accident via normal inline
  flow, wasn't actually using the shared toggle convention).
  `.oled-preview`'s hardcoded-black styling (the real physical screen,
  deliberately not themed) is unchanged, as is `.oled-card`'s
  already-fixed `--bg-card` token usage -- neither was broken, just no
  longer needed once the cards are `.cfg-card`.
- **Offline Maps and RTL-SDR get the same page-chrome consistency pass
  as OLED Display above.** Offline Maps had the same shape of bespoke
  styling -- bare `<h2>`/`<p>` title, an `.om-card` class that already
  happened to reuse the `--auth-card-*` tokens (fixed to `:root` above)
  rather than the real `.cfg-card`/`.cfg-card__head`, and its own
  `.om-form` grid instead of `.cfg-row`. Switched all three to the real
  shared classes; its "Downloader"/"Dashboard map source"/"Settings"
  cards now sit in the same `.cfg-section--grid` Peripherals/OLED use,
  and the Settings card's four narrow numeric fields (port/max
  workers/rate limit/max retries) flow into a `.cfg-row` ahead of the
  three full-width path fields (maps/presets directory, log file) --
  paths stay full width on purpose, unlike a GPIO pin they can
  genuinely run long. RTL-SDR is a bare host shell other plugins (Radio,
  DAB+, P2000, ...) inject their own hook tabs into -- no cards/settings
  of its own to restructure, so only its title moved to
  `.lw-panel__head`/`.lw-panel__title`; while there, fixed an invalid
  nested `<p>` a naive version of this same edit would have introduced
  (the existing empty-state text is itself already a `<p>`), giving it
  the shared `.lw-empty` class instead of wrapping it in a second one.
  Both pages' `.plugin-page`-supplied scroll behavior replaced with the
  same explicit `.section[data-section="..."] { overflow-y: auto }`
  opt-in used everywhere else this pass touched. **`hello-world-github`
  deliberately left alone** -- its own header comment states it's "the
  minimal reference plugin for the sidebar seam," used as the
  architecture's own teaching example; re-skinning it to match every
  real feature page would work against its actual documented purpose.
- **Settings → System's "Service actions" cards now show "Loading…"
  instead of a blank gap while they fetch.** Every sibling card
  (Display units, Backup and restore, Landing page) shows *something*
  immediately from the static page markup; the Service actions list
  started as a genuinely empty `<div>` with no placeholder at all, so
  any delay in `GET /api/dangerous/actions` -- most noticeable right
  after a restart, when every capture-source subprocess is starting up
  and competing for the Pi's CPU/IO at once -- read as the section
  being missing rather than just loading. The endpoint itself is a
  trivial in-memory lookup with no fix needed there; this is purely
  the missing loading-state UX.
- **Docs: fixed a stale "hasn't been flashed or tested on real hardware
  yet" claim about the emergency pager project (ch9/FSK), in four
  places.** `frontend/js/configuration/radio_pager_card.js` (both its
  module comment and the on-page hint text under Configuration → Radio
  → Radio (pager)), `src/api/routes/system_config_routes.py`'s
  `update_radio_pager()` docstring, and `src/config.py`'s
  `pager_enabled` comment all still said no real firmware existed yet.
  `src/api/routes/emergency_pager_routes.py`'s own header comment
  already correctly says this was "confirmed working end-to-end on real
  hardware (extra/pager_client.ino, a Heltec V3) as of 2026-08" -- the
  other four just never got updated when that happened. All four now
  match. Also fixed a second, related inaccuracy in the same on-page
  hint text: it stated the ETSI EU868 "sub-band P" window
  (869.40-869.65 MHz) as if it were a hard, universal requirement --
  the actual backend check (`update_radio_pager()`) validates the
  frequency against RF1's real anchor for whatever `radio.region` is
  currently configured, so a US915 (or other region) setup is validated
  against that region's own anchor, not against EU868 at all. Reworded
  to make clear 869.4625 MHz is only the *default*, chosen for EU868,
  not a rule every region's hardware is held to.
- **New Configuration → Concentrator page (Hardware sidebar group):
  Radio (advanced) and Radio (pager) moved out of Configuration →
  Radio.** Radio (advanced) (spectral scan/SX1261 SPI path) and Radio
  (pager) (the independent ch9 FSK channel) configure the concentrator's
  own shared RF hardware, not anything Meshtastic-protocol-specific --
  unlike the base Radio card they used to sit alongside, which stays
  under Meshtastic on purpose: region/modem preset/frequency/hop limit
  are genuinely Meshtastic firmware concepts, as are the NodeInfo and
  Telemetry broadcast cards that share that same page. Filing the
  concentrator-level cards under "Meshtastic" implied otherwise, most
  visibly for the pager card, which has nothing to do with Meshtastic
  at all. New route `#/configuration/concentrator`
  (`configuration_panel.js` gained a `concentrator` mount branch,
  `cfg-radio-advanced`/`cfg-radio-pager` moved out of the `radio`
  branch's host div into their own; `index.html` gained a matching
  `<section>`/skeleton and sidebar `<li>`, registered in `app.js`'s
  `allowedRoutes` and command palette). `radio_advanced_card.js`/
  `radio_pager_card.js`'s own header comments updated to describe their
  new home. **Fixed a real bug caught live**: the new route was denied
  with "Admin access required" even for an actual admin session --
  `src/api/routes/identity_routes.py`'s `_ADMIN_SECTIONS` is a hardcoded
  allowlist every `configuration.*` route needs a matching entry in
  (feeds `available_sections` on the session identity, which
  `app.js`'s client-side route guard checks); `"configuration.
  concentrator"` was never added when the route was, so even an admin's
  own `available_sections` didn't include it. Added the missing entry.

#### Plugins

- **New plugin: Reticulum Repeaters** (`reticulum-repeaters`, requires
  reticulum). A sidebar page in the Radio section, next to MeshCore
  Repeaters, that monitors your own ScotMesh microReticulum repeaters over
  NomadNet: battery, uptime, restarts and reset reason, radio (frequency,
  SF, TX power, noise floor, RSSI/SNR, airtime), health (RAM, link pool and
  fragmentation, closed links, TX failures), sensors, neighbours and
  routes, with trends. An overview table lists every repeater (status,
  battery, noise, neighbours, restarts, last poll); click one for its full
  cards. Only repeaters you add are ever contacted. Stats
  every 15 min, lists every 60 min, firmware/location daily, all set on
  the page's Settings tab (admins). Adding a repeater fetches everything
  once, including the 7 days of history the repeater keeps itself;
  **Refresh now** fetches everything again (admins, once a minute).
  Boards without sensors or history are never asked for them. A restart
  (the repeater's restart count going up) shows as a warning on its card.
  The repeater list and poll settings live in the plugin's own database
  table, not in `local.yaml`: updating a plugin through Plugin sources (and
  switching it on/off) rewrites its `local.yaml` section from the copy core
  read at startup, which wiped the list in the first version (0.1.1 brings
  repeaters it still has data for back by itself).
- **Reticulum Dashboard: repeaters on the map.** Repeaters and other nodes
  that announce their location over Reticulum (the interface-discovery
  announces rmap.world collects: ScotMesh repeaters with their rmap option
  on, discoverable meshpoints, public TCP/backbone nodes) now appear on the
  Dashboard's map as a separate layer with an antenna icon. Click one for
  its name, frequency/SF/bandwidth, hops, when it was last heard and its
  software; nodes not heard for 3+ days are greyed out. Two switches above
  the map, **RNode only** and **Hide stale** (both on by default,
  remembered per browser), keep it to nearby live LoRa repeaters, since
  the backbone carries these announces from the whole network. Off by
  default: turn it on with **Show discovered repeaters on the dashboard
  map** in the Reticulum Settings tab (`plugins.reticulum.discover_interfaces`)
  and restart rnsd. `rnsd` then stores the announces it hears
  (`discover_interfaces = Yes`, autoconnect explicitly off) and the new
  `GET /api/reticulum/discovered` reads them. The public address of
  TCP/backbone nodes is only sent to admins. The map fills as nodes
  announce, every few hours.
- **Reticulum Dashboard: the map panel is now just "Map"** (was "Telemetry
  Map"), since it shows discovered repeaters next to telemetry peers.
- **Reticulum peer drawer: location, radio settings and telemetry.** Click
  a ScotMesh repeater (its LXMF or NomadNet address) anywhere the peer
  drawer opens, on the Reticulum Dashboard or the Reticulum page's Peers
  tab, and it now shows a **Location & radio (announced)** section from
  its discovery announce: location (OpenStreetMap link), height,
  frequency, bandwidth, SF/CR, software and when it was last heard. A
  peer that sent us telemetry (another meshpoint) gets a **Telemetry**
  section: temperature, load/RAM/disk, location and when it arrived. The
  match works because a repeater uses one identity for its discovery
  announce, LXMF and NomadNet, so `GET /api/reticulum/discovered` now
  returns each entry's `lxmf` and `nomadnet` addresses. A meshpoint's
  discovery announce comes from rnsd's own transport identity, unrelated
  to its LXMF address, so meshpoints show only their telemetry here.
- **Fix: turning on the repeater map stopped Reticulum from starting.**
  The generated `rnsd` config said `autoconnect_discovered_interfaces = No`,
  but RNS reads that option as a number (how many discovered interfaces to
  connect to automatically), so `RNS.Reticulum()` raised on it and neither
  `rnsd` nor meshpoint's Reticulum service started. It now writes `0` (off),
  and a test parses the lines the way RNS does. Also, browsing a NomadNet
  page while Reticulum isn't running now says "Reticulum is not running"
  instead of failing with HTTP 500: the check for a running RNS now also
  requires its transport identity, which a half-started instance lacks.
- **Reticulum: internet announce traffic no longer drowns out local
  LoRa.** With the TCP backbone on, `rnsd` re-sent every announce heard
  from the internet over the RNode radio. LoRa is half-duplex, so the
  radio spent its airtime transmitting those and could miss local RF,
  for example a nearby RT repeater (found live: the repeater was only heard
  with TCP off). The generated `rnsd` config now puts the backbone in
  `mode = internal` and writes `announces_from_internal = No` on the
  RNode, so RNS no longer passes internet announces on to LoRa. Announces
  heard over RF still go out to the internet, and this node's own
  announces (LXMF, NomadNet node, the Announce button) still go out over
  LoRa. Both interface modes are new **Interface mode** dropdowns on the
  Reticulum Settings tab (`plugins.reticulum.rnode_interface_mode`,
  default full / `backbone_interface_mode`, default internal; choices
  full, gateway, access point, roaming, boundary, internal), and each
  extra interface gets an optional mode too (default full, as before;
  give a second backbone *Internal*). Applied on **Restart rnsd**. Set
  the backbone to *Full* for the old behaviour.

- **Settings → Plugins: Update all, and batch actions with checkboxes.**
  An **Update all (N)** button appears above the list whenever sources
  offer newer versions (downgrades are left out; they stay one-by-one).
  Every installed row has a checkbox (plus select-all in the header) and a
  bar for the selection: **Update / Reinstall / Enable / Disable**. A
  source's Browse panel gets the same: tick entries (or a section's
  select-all) and **Apply** installs, updates or reinstalls each one. A
  hook plugin's missing host (or a `requires` dependency) from the same
  catalog is added automatically and installed first, and "Enable newly
  installed" switches new plugins on in the same go. Each batch has one
  confirm listing every step, runs one plugin at a time (a failure doesn't
  stop the rest), ends with a ✓/✗ summary and a single restart prompt. No
  new backend endpoints: it uses the same per-plugin calls as the buttons.

- **Fix: Settings → Plugins no longer collapses an open source's Browse
  panel after Install/Update.** Every install ended in a full re-render of
  the sources list, which recreated each Browse panel closed (and the
  catalog refresh went into the old, already-replaced element), so you had
  to press Browse and scroll again after every single install. Open panels
  are now remembered across the re-render, keep their content on screen,
  and refresh quietly in place.

- **"Keep running" checkbox on the RTL-SDR decoder tabs.** The shared pager
  panel (P2000, Pagers, POCSAG, RTL433, ACARS tabs) shows a **Keep running**
  checkbox next to Start listening when the plugin supports it (plugin
  1.2.0+, detected from a `keep_running` field in its status), so the
  10-minute auto-stop can be switched off from the web instead of
  `local.yaml`. It saves `plugins.<id>.keep_running` through the plugin's
  own `PUT /api/<id>/keep-running` and applies without a restart.

- **New community plugin: `raspberry-network`** -- scan for WiFi
  networks and switch the Pi's WiFi connection from the dashboard, no
  shell needed. Install from Settings → Plugins
  ([meshpoint-plugins](https://github.com/javastraat/meshpoint-plugins)).
  Read-only status is always available; scanning and connecting are
  admin-only. Uses NetworkManager (`nmcli`) -- already the real network
  stack on Bookworm-era Raspberry Pi OS (`scripts/provision_config.py`
  already writes `.nmconnection` files for offline SD-card
  provisioning); its own `check.sh` verifies `nmcli`/NetworkManager are
  actually present and running before claiming to be usable, since not
  every supported board is (the Bobcat Miner 300 runs community
  Armbian). New core addition: `src/api/nmcli.py`, a small FastAPI-free
  `sudo nmcli ...` wrapper mirroring `src/api/systemctl.py`'s own
  shape exactly, plus matching narrowly-scoped grants in
  `config/sudoers-meshpoint` (exact literal argv for scan/status,
  wildcarded only on the one line that genuinely needs it --
  connecting, since the SSID/password vary). The one thing that
  matters most: a connect attempt never tears down a working
  connection to try a failing one -- `nmcli device wifi connect`
  itself blocks until it knows the real outcome, and a failure leaves
  whatever was connected before untouched, with `nmcli`'s own real
  error text surfaced on the page rather than hidden behind a generic
  message. Confirmed live, and fixed a real bug found doing so:
  reconnecting to an already-known network with no new password typed
  failed with `802-11-wireless-security.key-mgmt: property is missing`
  -- passing an *empty* password to `nmcli device wifi connect` makes
  it try to build a connection profile with a blank (invalid) PSK,
  rather than reusing an already-saved network's real stored
  credentials or connecting outright to a genuinely open one, which is
  what a blank password on this page is actually meant to request. An
  empty password now omits the `password` argument to `nmcli`
  entirely instead of passing `""`. A second, related failure surfaced
  next: connecting to a *different* network with a real password typed
  hit the same error text. `nmcli device wifi connect` doesn't always
  build a fresh connection profile -- it can reuse/update an existing
  one of the same SSID, and a profile left over broken from an earlier
  attempt can still be missing its security fields after only its
  password gets updated. A non-empty password now deletes any existing
  profile of that name first, guaranteeing a clean one every time real
  credentials are actually supplied (never done on the empty-password
  path, which explicitly wants to keep what's already saved). Status
  now also shows IP address, gateway, and DNS, not just connection
  name/state -- new `nmcli -t -f IP4.ADDRESS,IP4.GATEWAY,IP4.DNS
  device show <device>` query, matching sudoers grant, device name
  always server-determined (whatever the status query itself just
  found), never client-supplied. Also fixed the top stat cards'
  horizontal alignment -- they used a plain vertical margin instead of
  matching `.lw-panel__head`'s own `clamp(16px, 3vw, 32px)` side inset
  (the same convention `bluetooth-scanner`'s `.bts-stats`/`.bts-error`
  already establish), so they sat flush left instead of lining up with
  the page title above them. The page is now two tabs -- **WiFi**
  (everything above) and **Network** (the wired `eth0` connection's own
  status, read-only, new `ethernet_status()` in `src/api/nmcli.py`,
  same shape as `wifi_status()` minus the SSID scan) -- built the same
  way the Reticulum plugin's own Peers/Messages/Send/Settings tabs are,
  entirely within one plugin (`.lw-tabs`/`.lw-tab`, `data-rn-tab`/
  `data-rn-view`), deliberately *not* the RTL-SDR host/hook pattern
  (separate plugins hooking into a shared host page) -- that mechanism
  is for independently-installable plugins sharing one page; WiFi and
  Ethernet are two views of one "network settings" concern, always
  shipped together, nothing gained by splitting into two plugin folders
  just for a tabbar. The permanent "changing WiFi here can disconnect
  this dashboard" warning now sits below the scan results table (inside
  the panel, using the same inset as the connect form below it) instead
  of above the stat cards, so the WiFi and Network tabs' top sections
  line up identically -- page title, then stat cards, then the tab bar,
  on both. The DNS stat card (both tabs) now wraps instead of
  overflowing past its own card border when a device reports more than
  one DNS address -- `.stat-card__value` is `white-space: nowrap`
  globally, so this plugin adds its own scoped override class rather
  than touching the shared one.
- **Fix: `bluetooth-scanner` and `raspberry-network` pages sat visibly
  further right than LoRaWAN/Reticulum/every other core page, and
  their content could get clipped instead of scrolling.** Both wrapped
  their markup in core's generic `.plugin-page` class (dashboard.css --
  free padding/typography for a minimal plugin that doesn't need its
  own CSS) while *also* using the "real" `lorawan.css` page structure
  (`.lw-panel__head`/`.lw-stats`/`.lw-section`), which carries its own
  matching `clamp(16px, 3vw, 32px)` side padding -- applying the same
  horizontal inset twice. Every core page using that real structure
  (LoRaWAN, Reticulum, Meshtastic, MeshCore) skips `.plugin-page`
  entirely and gets the inset once, from `.lw-panel__head` alone.
  Dropped `.plugin-page` from both plugins' markup; since `.section`
  defaults to `overflow: hidden` and `.plugin-page` was also silently
  supplying this page's only scroll behavior, each plugin's own CSS now
  opts its `.section[data-section="..."]` into `overflow-y: auto`
  directly, the same way `lorawan.css` already does for its own five
  sections. Confirmed via `grep` that the other four plugins using
  `.plugin-page` (`offline-map`, `oled-display`, `hello-world-github`,
  `rtlsdr`) are genuinely minimal pages that never adopted the
  `lw-panel__head` structure, so they don't have this bug and were left
  untouched.
- **Fix: a plugin source's browse catalog never showed a plain `requires`
  dependency, only a `[hook]` one -- two bugs, not one.**
  `reticulum-browser` and `reticulum-dashboard` (both
  `requires = "reticulum"`, no `[hook]`) rendered as ordinary standalone
  rows with no indication they need Reticulum installed first. First
  bug: `src/plugins/sources.py`'s server-side catalog validator
  (`_entry()`) only ever preserved `hook_host` when re-validating a
  fetched `repo.json` -- `requires` was silently stripped before the
  catalog JSON ever reached the browser, even though
  `make-repo-json.py` already put it in `repo.json` for exactly this
  purpose (its own comment says so). Second bug, found while checking
  why the fix for the first one still didn't show up live:
  `plugins_panel_controller.js`'s catalog rendering also only ever
  checked `hook_host`. Both fixed -- `_entry()` now preserves `requires`
  the same way it preserves `hook_host`, and `_orderCatalogApps()` +
  the row's dependency note check it too, showing "Requires: `<id>`"
  (vs. "Hooks into: `<id>`" for a real hook) and nesting the row under
  its host the same way. (Once installed, both plugins already nested
  correctly in the installed-plugins list -- that view resolves both
  relationship types the same way via the backend's `dependency` field;
  this was purely a browse-catalog-before-install gap.)
- **Fix: pinning a plugin source could fail with "... is larger than
  524288 bytes" on an ordinary commit.** Resolving a source's ref to a
  concrete commit (used by the Pin action, and to show "will update to")
  hit GitHub's *single*-commit API (`/commits/<ref>`), which embeds a
  full unified diff for every file the commit touched -- a real
  multi-file commit (moving several plugins' worth of files at once)
  easily produces a response past the 512 KB fetch cap; hit this for
  real against a 91-file commit (970 KB). Only `sha`/`commit.message`/
  `commit.author.date`/`html_url` were ever read from it. Switched to
  the *list*-commits endpoint (`?sha=<ref>&per_page=1`) instead --
  identical fields, without the diff payload, a few KB regardless of
  the commit's real size.
- **Reticulum itself moved out of core, into the community
  [meshpoint-plugins](https://github.com/javastraat/meshpoint-plugins)
  repo.** Install it from Settings → Plugins like any other community
  plugin; no longer `locked`, so it can be deleted once installed.
  Existing installs: after upgrading, Reticulum is simply gone until
  reinstalled + re-enabled from the catalog, a one-time step (move your
  `plugins.reticulum.*` config first if you had one, same as before --
  nothing about the config shape changes). The `reticulum_peers` table,
  the RNode/Heltec-V4 firmware-flashing routes (Configuration →
  Firmware), and the `systemctl` allowlist wrapper for `rnsd` all stay
  in core, deliberately: the firmware flashers are genuinely
  independent of the messaging plugin (flash a board with or without
  Reticulum installed), the DB table sits inert until the plugin is
  present, and the systemctl wrapper is a thin, necessarily-shared OS
  primitive -- same shape as `sdr_registry` staying in core for the
  RTL-SDR family.
- **CI caught what the earlier RTL-SDR/DAPNET plugin moves missed**:
  `tests/test_plugin_loader.py` had three integration tests
  (`TestShippedAcarsPlugin`, `TestShippedDapnetPlugin`,
  `TestShippedReticulumPlugin`) that loaded the *real* on-disk
  `plugins/apps/<id>/` folder for each -- FastAPI-gated, so they were
  silently skipped on a machine without FastAPI installed and only ran
  for real in CI. Removed all three now that their subject no longer
  ships in this repo; the loader mechanism itself (listener/routes,
  capture/protocol, service registration) stays covered by the
  existing synthetic-fixture tests in the same file, which were never
  tied to any specific real plugin.
- **Reticulum Call, Reticulum Browser, and Reticulum Dashboard moved out
  of core, into the community
  [meshpoint-plugins](https://github.com/javastraat/meshpoint-plugins)
  repo.** Install from Settings → Plugins like any other community
  plugin; no longer `locked`, so each can be deleted once installed.
  The core **Reticulum** plugin itself is unaffected and stays built
  in -- these three only ever called its already-public
  `/api/reticulum/*` routes, no direct core coupling, so nothing else
  changes. Existing installs: after upgrading, these three are simply
  gone until reinstalled + re-enabled from the catalog, a one-time
  step.
- **DAPNET moved out of core, into the community
  [meshpoint-plugins](https://github.com/javastraat/meshpoint-plugins)
  repo.** Install it from Settings → Plugins like any other community
  plugin. No longer `locked`, so it can be deleted once installed.
  Existing installs: after upgrading, DAPNET is simply gone (the files
  no longer ship with core) -- add the meshpoint-plugins source and
  reinstall + re-enable it, a one-time step. A handful of small
  DAPNET-aware touchpoints stay in core unchanged (log formatting for
  DAPNET packet types, `PacketRepository.delete_dapnet_capcodes()` and
  its own test, and the `meshpoint report` command's DAPNET status
  section) -- all still work fine against the now-external plugin, just
  not moved as part of this pass.
- **The whole RTL-SDR plugin family moved out of core, into the community
  [meshpoint-plugins](https://github.com/javastraat/meshpoint-plugins)
  repo.** RTL-SDR, Radio, ACARS, POCSAG, RTL433, ADS-B, DAB+, P2000 and
  Pagers are no longer bundled with this repo -- install them from
  Settings → Plugins like any other community plugin. They're also no
  longer `locked`, so (unlike before) they can be deleted from the
  Plugins page once installed. Existing installs: after upgrading, these
  plugins are simply gone (the files no longer ship with core) -- add the
  meshpoint-plugins source and reinstall + re-enable whichever ones you
  were using, a one-time step. DAPNET stays a core plugin for now.
- **Reticulum Browser spots sibling Meshpoints.** A blue ⓘ badge appears
  in the toolbar whenever the NomadNet node you're browsing also serves
  `/page/info.mu` -- checked silently in the background right after a
  page loads (one extra fetch over the already-open Link), matching the
  literal "Meshpoint node" text every Meshpoint-hosted node's info page
  always carries. Click it to jump straight there.
- **Fix: a plugin's own `[sidebar] category = "configuration"` page was
  unreachable for every role, admins included.** The frontend's route
  guard requires a literal `"configuration.<route>"` entry in
  `available_sections` to allow navigation, but that list was a static,
  core-only set with no way for a plugin to add itself to it — every
  existing plugin sidestepped this by using a different category
  (`networks`/`radio`/`ops`), so it went unnoticed until the community
  `oled-display` plugin became the first to actually use `configuration`.
  `identity_routes.init_routes()` now takes the loaded plugins'
  configuration-category routes (computed in `server.py` from
  `_loaded_plugins`) and folds them into the admin section list —
  viewers still get none of them, same policy as every core
  `configuration.*` entry.
- **Plugin sources are off by default, filesystem-only to turn on.** Settings
  → Plugins → "Add source" (and installing from an already-added one) now
  403s until `plugin_sources_enabled: true` is hand-set in `config/local.yaml`
  and the service restarted — there's no API route or UI toggle for it, so a
  compromised admin session can't re-enable the capability on its own. The
  Add-source form hides itself (no explanatory note, matching Web terminal
  above) while it's off; an already-configured source's Browse/Pin/Remove
  stay available regardless.
- **Reticulum Browser gains form submission, file downloads, and identity
  fingerprinting.** Ported the form-field-gathering and `/file/...`
  download flow from the reticulum plugin's own Browse tab into the
  multi-tab Reticulum Browser plugin. Also adds an "ID" toolbar button
  that identifies your Reticulum identity to the current NomadNet node
  over its Link, so that node's next form submission automatically
  carries your LXMF address -- useful for guestbook/registration-style
  `.mu` pages. New `POST /api/reticulum/nomad/fingerprint` route
  (`plugins/apps/reticulum/backend/nomad.py`'s `identify_link()`).
- **Fix: Reticulum Browser's raw-mode page view was nearly unreadable in
  dark mode.** `.rb-page` set a hardcoded dark background (`--bg-elevated`
  has no light-theme value) but no explicit text colour, so raw mode's
  plain-text dump rendered dark-on-dark. Same trap as the earlier
  `.rb-tab`/`.rt-pages__src` fixes — same explicit light-gray colour applied.
- **Browse now recognizes an already-installed theme.** A source's catalog
  view showed "Install" forever for a theme even after installing it —
  only app plugins were checked against what's actually on disk. Themes now
  show "installed"/"Reinstall" too, and flag an update the same way apps do
  when a later install recorded a newer version.
- **Fix: "Community presets…" dropdown was always empty.** The installers'
  `rsync --exclude='data'` skipped every directory named `data`, including
  `frontend/data/`, so `plugin_sources.json` never reached the device and
  the dropdown only showed its placeholder. The exclude is now anchored
  (`/data`) so it only protects the runtime `data/` directory at the top level.

#### Hardware

- **New `scripts/probe_sx1261.py`** -- tests whether a carrier's SX1261
  companion chip is reachable at a given SPI path without editing
  `config/local.yaml`. Reuses the exact config/channel-plan/HAL wrapper
  the real service uses, so a pass/fail here reflects what the service
  would actually do. Carries the same real risk `sx1261_spi_path`
  always has (documented above, under "Opting in to true spectral
  scan") -- an unreachable SX1261 aborts `lgw_start()` entirely, not
  just spectral scan -- this just avoids touching the config file and
  runs as an isolated one-shot with the service already stopped first
  (which it checks for and refuses to skip without `--force`), so
  there's no live capture to interrupt during the test.
- **Band Spectrum card on RAK2287 boards (no SX1261), from the SX1302's
  own capture RAM.** New opt-in `radio.capture_ram_spectrum: true` (default
  off), also a toggle on Configuration → Concentrator → Radio (advanced). Every `spectrum_sweep_interval_seconds` it takes eight ~1 ms raw
  I/Q snapshots of each radio (capture RAM sources 2/3), FFTs them in
  plain Python and draws the result on the existing Band Spectrum card.
  Only covers +/-1.5 MHz around each RF chain centre (EU868: ~866.8-870
  MHz), and levels are **dB over the noise floor, not dBm**: the radios'
  AGC makes raw levels meaningless, so each snapshot is normalised to its
  own floor. The card labels it "dB over floor · capture RAM". It's the
  last fallback: the real SX1261 scan wins, then the rfenv companion.
  Optional **Calibrate** button: a longer sweep whose median shape is saved
  as a baseline (`data/capture_ram_baseline.json`, survives restarts) and
  subtracted from later sweeps, so the radios' own filter shape (e.g. a
  steady +8 dB hump near 868.0 MHz on the first live run) no longer looks
  like a signal; **Reset cal** forgets it. The calibration sweep itself
  is never shown (minus its own baseline it's flat by definition); a
  normal sweep runs straight after and is what the card displays. The RF Environment page's
  **Channel histogram** is filled too, from the tuned channel's readings
  in each sweep (also dB over floor); its Spectral scan card shows the
  sweep interval and labels its counters "Sweeps completed" / "Captures
  skipped" (16 captures per sweep, skipped while TX is busy), and stays enabled even with
  `spectral_scan_interval_seconds: 0`, since that key doesn't drive it.
  It never feeds the noise-floor tracker.
- **Band Spectrum card: "MC?" reference line at MeshCore's default
  frequency** (EU868: 869.618 MHz, US: 910.525 MHz) when no MeshCore radio
  is configured, faint and dotted, so a peak there reads as "probably
  MeshCore" rather than an unknown signal. A configured MeshCore radio
  still gets its normal MC marker instead. The SX1302 wrapper now has a
  shared HAL lock: capture, TX and start/stop take it, and `receive()`
  skips a poll instead of blocking while it's held. A capture is skipped
  while TX is busy. Channel plan untouched.

#### Docs

- **`docs/API-ENDPOINTS.md` complete again.** 60 core routes were missing:
  emergency pager, LoRaWAN keys, plugins and plugin sources, themes, every
  firmware-flash route (Meshtastic, MeshCore, RNode, RF Environment, pager,
  Reticulum node), spectrum calibration, Metrics API keys, and several
  Serial / MeshCore / RF Environment companion config routes. All 183 core
  routes are now listed with their role; the Reticulum section gains the 12
  routes it was missing, the DAPNET plugin points at meshpoint-plugins, the
  RTL-SDR decoders (incl. `keep-running`) and the other plugins' prefixes
  are listed, and outdated descriptions (`radio/advanced`, spectrum) fixed.

- **README brought up to date with the code.** Capture table now shows
  LoRaWAN downlinks on ch5 and the optional emergency pager on ch9 ("5+
  networks"); architecture diagram no longer draws the RTL-SDR listener as
  core (it's the `radio` plugin) and adds ch9, capture RAM, the RF
  Environment companion and the spectrum sources; the plugin box lists all
  plugins (they all live in meshpoint-plugins now; core only ships the
  hello-world examples). Band Spectrum explains the SX1261 / companion /
  capture-RAM options, LoRaWAN mentions payload decryption with your own
  device keys, pager settings point at Configuration → Concentrator, the
  RTL-SDR section gains ACARS and Keep running, and the CLI/API lists gain
  the missing commands and routes (`stop`, `version`, `tls-regenerate`,
  `plugin index`; pager, plugins, plugin sources, LoRaWAN keys, spectrum
  calibration). Raspberry Pi 5 is now listed as supported (validated
  with a RAK2287), and WisMesh Node is marked upstream-only instead of
  "installs from feat/wismesh-hat until v0.7.6". New "Optional: Reticulum RNode" and
  "Optional: Other ESP32 companions" hardware sections (RNode flasher and
  supported boards, standalone Heltec V4 Reticulum node, RF Environment /
  DAPNET / pager companions). Plus a "Flashing companions and nodes" section: one
  table of every Configuration → Firmware card (Meshtastic, MeshCore,
  RNode, RF Environment, Pager, POCSAG, Reticulum node) and what they have
  in common. "What's Different in This Fork" no longer claims to
  track upstream in full (the forks have diverged; fixes are ported
  selectively), no longer implies the RTL-SDR/Reticulum features are
  built in (they're meshpoint-plugins), and lists the fork's main
  additions per area. CLI list now shows the real arguments
  (`meshcore-radio [region] [--port]`, `plugin setup -y`, `plugin index
  -w`) and runs `tls-regenerate` as the service user (`sudo -u meshpoint`)
  so a freshly created key isn't root-owned and unreadable to the service.

- **`keep_running` documented for the RTL-SDR listener plugins.** Commented
  examples in `config/default.yaml` and a "RTL-SDR plugins: keep running"
  note in `docs/CONFIGURATION.md`: `plugins.<id>.keep_running: true`
  (adsb, rtl433, pagers, p2000, pocsag, dab, acars; plugin 1.1.0+) stops
  them auto-stopping after 10 minutes with nobody watching their tab.

- **Bobcat 300 capture yaml.** Step 5 now uses `capture.concentrator_spi_device`
  instead of a nested `capture.concentrator` block that Meshpoint ignores.
  GPIO reset stays in the systemd drop-in. Fixes
  [#125](https://github.com/KMX415/meshpoint/issues/125).

### v0.7.9 (August 2026)

Firmware flash for Meshtastic/MeshCore companions, serial footgun fixes, MeshCore live radio + messaging harden, dashboard hygiene ports, and companion-app bearer login. Edge-only, pure Python. **Upgrade:** Settings → Updates → **Stable**, or the full SSH block in `docs/COMMON-ERRORS.md` (`git fetch`, `checkout main`, `pull`, `scripts/install.sh`, `restart`). Witness-tested on RAK V2 (USB smoke: flash MC+MT, installed versions, MeshCore presets, serial live modem, busy-serial soft-fail, MeshCore messaging). Settings → Updates RC picker now points at **v0.8.0** on `feat/v0.8.0`.

#### Auth

- **Bearer token on login for non-browser clients.** `POST /api/auth/login` still sets the HttpOnly session cookie for browsers. Callers that send `X-Meshpoint-Client` (companion apps) also receive the JWT in the JSON body as `token`, matching the existing `Authorization: Bearer` path.

#### Capture and serial

- **Busy Meshtastic serial no longer kills the service.** If a configured USB
  serial port fails to open (held by gpsd, wrong path, or busy), that source
  soft-fails and retries in the background while the concentrator and other
  capture sources keep running.
- **GPS vs radio port picker hints.** Configuration → Serial marks known GPS
  USB devices, prefers `/dev/serial/by-path/…` labels, and warns before save
  when a GPS-class port is selected as a Meshtastic serial device.

#### Firmware flash

- **esptool is a real dependency.** Pinned `esptool>=4.7.0,<5` in
  `requirements.txt`; `install.sh` always installs it into the venv (never
  skips because a system `esptool` is on PATH).
- **Flash uses `write_flash` (esptool 4.x).** The hyphen form only works on
  esptool 5+ and left RC boards on the old companion build while the UI said
  reconnect succeeded.
- **Failed flash no longer claims reconnect success.** esptool non-zero exit
  restores USB capture and reports the failure; reconnect wording is only
  after a successful write.
- **Board picker is a dropdown.** MeshCore and Meshtastic Firmware cards use
  a real `<select>` of release assets so mobile/desktop pick exact ids
  (e.g. `Heltec_v3`) without case or underscore typos.

#### Dashboard

- **Firmware page shows installed companion versions.** Configuration → Firmware
  queries the connected MeshCore stick (`DEVICE_INFO`) and Meshtastic serial
  sticks (`metadata.firmware_version`) so operators can see what is already on
  the board before flashing.
- **Externally powered battery display.** Meshtastic battery level `101` shows as Powered instead of a bogus percentage on node cards, drawer, packet feed, detail modal, and metrics chart. Battery chips use green/amber/red severity tiers.
- **Hardware model names on node cards.** Shared HardwareModel lookup translates enum codes to readable names on cards and the node drawer (same map as Stats).
- **Configuration GET errors toast.** Failed Configuration reads (empty dropdowns, rate limits) show a toast instead of failing silently.
- **Messages TX banners.** Banners for TX-not-configured and missing Node ID link to Configuration → Transmit.
- **SQLite Messages hygiene.** Index on `packets(packet_id, protocol)` plus WAL journaling so Messages reads are less likely to stall behind capture writes.
- **Stats Avg Signal Quality dBm.** The quality donut now draws its center reading on first paint and refresh.
- **Farthest-node Null Island filter.** Positions at exactly (0, 0) and implausibly far haversine distances no longer win farthest-direct / farthest-mesh stats.
- **No Dashboard flash on deep-link reload.** URL hash is resolved before app scripts load so `#/settings/updates` (and other routes) paint the correct section first.
- **MeshCore command-timeout reconnect.** Timed-out companion commands (send, advert, rename) mark the USB source for immediate reconnect instead of leaving a wedged command channel looking "connected" until the health loop notices.
- **MeshCore live radio presets.** Configuration → MeshCore can apply community frequency/BW/SF/CR presets over the open USB connection (companion reboots and reconnects). CLI `meshpoint meshcore-radio` and the setup wizard use the full 20-entry community preset list; short US/EU/ANZ aliases still work.
- **Serial live modem controls.** Configuration → Serial can set a connected stick's Region, modem preset, NodeInfo/telemetry intervals, and Bluetooth over the open USB link (device NVS; no Meshpoint yaml rewrite).
- **Configuration → Firmware.** Flash official Meshtastic or MeshCore companion firmware from GitHub releases via esptool (version / flavor / board / port / NDJSON stream). Erase-everything defaults off for in-place upgrades; `install.sh` installs `esptool` into the Meshpoint venv when missing.

### v0.7.8 (July 2026)

Serial multi-stick, Updates UX, native MQTT MapReport, and operator polish on `main` (merge `feat/v0.7.8`). Edge-only, pure Python, no concentrator recompile. **Upgrade:** Settings → Updates → **Stable**, or the full SSH block in `docs/COMMON-ERRORS.md` (`git fetch`, `checkout main`, `pull`, `scripts/install.sh`, `restart`). Witness-tested on RAK V2. Settings → Updates RC picker now points at **v0.7.9** on `feat/v0.7.9`.

#### MQTT and community map

- **Native MQTT MapReport.** Optional public MapReports publish the configured Meshpoint transmit identity to the official Meshtastic map without using LoRa airtime. One-hour minimum cadence, 12-15 bit position privacy, Configuration → MQTT controls, and `/2/map/` ServiceEnvelope compatibility. MapReport requires MQTT enabled (422 if you turn MapReport on while MQTT is off). Closes [#115](https://github.com/KMX415/meshpoint/issues/115).

#### Settings and Updates

- **What's coming preview.** Settings → Updates groups release-notes bullets under CHANGELOG category headings so RC operators can scan the sprint before Apply.
- **Full release-notes modal.** **Read full release notes** opens the untruncated CHANGELOG section for the selected channel.
- **Commit timeline.** One channel-tip list above Apply: unapplied commits marked **NEW**, waiting count badge, muted already-installed rows, and an Apply glow when commits are waiting. Replaces the earlier duplicate incoming + latest-commit strips.

#### Dashboard and storage

- **Cache-bust after restart.** Local dashboard JS/CSS URLs carry a per-boot `?v=` token so Apply no longer leaves browsers on stale scripts until a hard reload.
- **Telemetry retention cap.** `max_telemetry_retained` bounds SQLite telemetry growth on long-running Meshpoints.
- **Stats chart downsampling.** Telemetry and signal history downsample into time buckets for the Stats charts; when history exceeds the chart limit, the newest buckets win.

#### Auth and viewers

- **Viewer write lockdown.** Viewer sessions cannot change config or send messages; channel PSKs are redacted in API responses for the viewer role.

#### Serial Meshtastic and messaging

- **Multiple Meshtastic USB sticks.** `capture.serial` accepts a list of ports so more than one companion can RX on the same Meshpoint; blank rows are ignored on save so multi-stick config cannot double-open a port.
- **Stick-aware replies.** Meshtastic replies go out the USB stick that heard the contact; packets carry stick LoRa freq/SF/BW from the connect handshake.
- **Serial decode and channel routing.** Reconstruct MeshPacket frames for USB decode, route stick-local channel index by name (not OTA hash), and allow replies when the remote channel name differs but the PSK matches.
- **Capture source and band.** Packets are tagged with capture source name; node cards can surface band. Unmapped channel hashes land in their own conversation buckets.
- **Messaging polish.** Channel message sender names are clickable via `source_id`. MeshCore name cross-contamination and sticky conversation titles are fixed. Serial Meshtastic self-telemetry that polluted the feed near -100 dBm is dropped.

#### Not in this release

- **MQTT broker TLS.** Transport TLS (`mqtts`, CA bundle, cert validation) is not implemented on `mqtt_publisher.py` (plain TCP only). Until then use plain port 1883 or a LAN broker without TLS.

### v0.8.1 (August 2026)

- **Fix: Settings → System was slow to load, with the Backup card's
  estimated size and the Web terminal card both appearing late
  together** — not independently slow, but queued up behind a shared
  stall: `GET /api/system/backup/status` called `system_metrics()` (a
  *different* endpoint's own handler, `GET /api/system/metrics`,
  improperly reused as a plain function) just to read one field
  (`disk_percent`), pulling in a full psutil sweep including
  `psutil.cpu_percent(interval=0.5)` — a guaranteed 500ms+ synchronous
  block that, despite the `async def`, never yields, freezing the
  *entire* single-threaded event loop (every open tab, every other API
  call, every websocket) for its duration, not just this request. On
  top of that, estimating the backup size walked the full `data/`
  directory with blocking `stat()` calls on every file, directly inside
  the same handler — same event-loop-stall problem `download_backup`
  right below it in the same file already solved with
  `run_in_executor`, just never applied here. Fixed: `disk_percent` now
  comes from a plain, instant `shutil.disk_usage("/")` instead of the
  whole metrics sweep, and the directory walk now runs on a background
  thread.

  **Follow-up, same day:** moving the walk off the event loop made the
  rest of the page load promptly, but the Backup card's own text still
  took several seconds on a real device. Real second bug: both that
  size estimate and the real backup-build step (`BackupArchiveBuilder
  ._add_data_tree`) used `Path.rglob("*")`, which has no pruning API —
  it always recurses into a directory before a per-file check decides
  to exclude it. A `pre-restore-stash-*` folder (a full copy of the
  data tree, made by every restore and never cleaned up automatically)
  is exactly the kind of thing meant to be excluded, so after even one
  or two real restores on a device, every size estimate and every real
  backup was silently walking several times the real file count just
  to throw most of it away. New `src.backup.paths.iter_included_data_files()`
  uses `os.walk()` with in-place directory pruning so an excluded
  top-level folder is never opened at all, replacing the old
  rglob-then-filter in both places.

  **Regression caught the same day, from a live `HTTP 500` on this
  exact page right after the fix above shipped:** the old `rglob()`
  code filtered every entry through `path.is_file()` before trusting
  it — which never raises, it just returns `False` for a broken
  symlink, socket, FIFO, or device node, silently skipping it. The
  `os.walk()` rewrite dropped that filter: its `filenames` list only
  tests `is_dir()` to sort entries, so a dangling symlink anywhere
  under `data/` lands there same as a real file, and `Path.stat()`
  follows symlinks by default and raises `FileNotFoundError` on one
  with no target — crashing the request instead of skipping it. Fixed
  by restoring the same `is_file()` check before yielding. New test
  (`tests/test_backup_paths.py`) plants a dangling symlink and asserts
  it's silently skipped, not raised — the regression is now covered,
  not just fixed blind.

- **46 new plugin sidebar icons**, and an unknown icon no longer breaks a
  plugin. The curated set grows from 16 to 62 with icons copied
  from [Lucide](https://lucide.dev) (ISC, same line style as the existing
  ones): `bluetooth`, `wifi`, `network`, `radio`, `satellite`,
  `satellite-dish`, `signal`, `cpu`, `server`, `monitor`, `plane`, `ship`,
  `cloud`, `globe`, `bell`, `shield`, `database` and more — full list in
  `docs/PLUGINS.md`. A plugin asking for an icon this Meshpoint doesn't
  know (e.g. one added in a later version) now still loads with the
  default `plug` icon and a warning in the log, instead of being refused
  outright. A new test keeps the icon names in `src/plugins/manifest.py`
  and the drawings in `sidebar_plugin_registry.js` in sync.

- **Settings → Plugins split into Installed / Sources tabs**, reusing the
  same `.lw-tabs` component already shared by the Meshtastic/MeshCore/
  LoRaWAN/Reticulum pages instead of stacking both long cards on one
  scroll. The Sources tab itself only appears under the exact same
  condition that previously hid the whole "Plugin sources" card outright:
  `plugin_sources_enabled` on, or at least one source already configured
  (nothing to show otherwise) — switches away to Installed automatically
  if the tab it's on disappears out from under it (e.g. the last
  configured source gets removed while the feature is off). Tab choice
  persists across reloads (`localStorage`).

- **Fix: a password field that should only show up conditionally (the
  backup card's "Encrypt with a password" field, and the restore-confirm
  modal's password prompt for an encrypted upload) was always visible
  regardless of its `hidden` state.** Both reuse the `.auth-field` class
  (originally only ever used for permanently-visible static form fields),
  whose own `display: flex` has the same specificity as the browser's
  native `[hidden] { display: none }` rule and loads after it in the
  cascade — so it always won, and setting `.hidden = true`/`false` in JS
  never actually changed anything on screen. Same bug class
  `configuration.css`'s `.cfg-field[hidden]` rule already exists to fix,
  just not carried over when `.auth-field` started getting toggled too.
  Added the matching `.auth-field[hidden] { display: none; }` override.

- **Settings → Plugins: "Run setup" is now always available for any plugin
  that has a `setup.sh`, not only while a `[deps] check` script reports
  something missing.** Found while using the page: once a check script
  passed, the button vanished for good — the only way to re-run setup
  afterwards was `sudo meshpoint plugin setup <id>` over SSH/terminal,
  which doesn't help if the web terminal is turned off (or an admin just
  doesn't have SSH access at all). Some setup scripts are safe and useful
  to re-run later (e.g. refreshing a vendored data file) even when the
  dependency check already passes — relabeled **Re-run setup** in that
  case so it's clear it's not re-doing a first-time install.

- **Fix: a restore could leave `meshpoint` stopped indefinitely with no
  automatic recovery**, found during a live encrypted-backup restore test.
  Two compounding bugs in `scripts/restore_finish.sh`: (1) `rnsd` (the
  Reticulum plugin's daemon) is its own systemd unit, deliberately not a
  dependency of `meshpoint.service`, so it kept running — and writing new
  files into `data/reticulum/.../cache/announces/` — the whole time the
  restore script was clearing that same directory, occasionally losing
  the race with `rm -rf` ("Directory not empty"); (2) the script's own
  safety net, a `trap ... ERR` meant to restart the service on *any*
  failure, silently never fired for a failure inside a shell function
  (`_clear_live_data_tree`) because `set -euo pipefail` alone doesn't
  propagate `ERR` traps into functions — only `set -E`/`errtrace` does.
  The combination meant the one realistic failure mode defeated the exact
  mechanism meant to catch it, leaving the service down with no log entry
  explaining why. Fixed: `set -Eeuo pipefail`; `rnsd` is now stopped
  before the data tree is touched and restarted alongside `meshpoint`
  (including from the error path); the clear loop retries a transient
  "directory not empty" up to 3 times before giving up for real. Verified
  with a local harness reproducing the original failure (old script:
  silent, no restart) against the fixed one (new script: retries absorb
  a transient race; a persistent failure now restarts both services and
  logs why) — not a unit test, since this is a root-only bash script with
  no existing test harness in the repo.

- **Optional password-encrypted backups.** Settings → System's backup
  card now has an "Encrypt with a password" checkbox (off by default,
  same opt-in posture as everything else on that card) — checking it
  turns the download into AES-256-GCM ciphertext behind a Scrypt-derived
  key (`N=2**14, r=8, p=1`, random salt + nonce per backup), 8-256
  character password (same bounds `auth_service.py` already enforces for
  login passwords). The whole already-built `.tar.gz` is encrypted as
  one opaque blob behind a fixed 40-byte unencrypted header (magic
  marker `MPBKENC1` + version + KDF params + salt + nonce) — detectable
  by sniffing the first 8 bytes alone, both client- and server-side,
  without ever touching `tarfile.open()` — and the file is renamed
  `....tar.gz.mpenc` so it's obvious at a glance too. Restore sniffs an
  uploaded file's header the same way and only then shows a password
  step in the confirm dialog; a plain backup's restore flow is
  unchanged. Wrong password and a corrupted/tampered file both surface
  as the same generic error — no oracle for guessing which. The
  encryption key is never logged; audit entries record only
  `encrypted: true/false`. `download_backup` moved from `GET` to `POST`
  so a password never sits in a URL or access log.

- **Frontend performance/offline-readiness batch (9 patches from a
  realitygaps audit), applied and live-verified one at a time:**
  - Static JS/CSS now served gzip-compressed (`GZipMiddleware`, level 5,
    min 1KB) — confirmed live: a representative JS asset dropped from
    38.8KB to 10.2KB on the wire (~74% smaller).
  - Cache-Control policy for static assets: version-stamped (`?v=`)
    JS/CSS gets `public, max-age=31536000, immutable` (never revalidates,
    the URL itself changes on every upgrade); un-stamped assets and media
    get `must-revalidate`; HTML stays `no-cache`.
  - All 137 external `<script>` tags in `index.html` now carry `defer`
    (parser-parallel fetch, document order preserved) instead of blocking
    the parser serially — the single biggest first-paint win in the
    batch.
  - Leaflet 1.9.4 + MarkerCluster 1.5.3 self-hosted (`frontend/vendor/`),
    dropping the unpkg CDN dependency — the map engine itself now works
    with zero internet access, independent of (and a prerequisite for)
    the offline-map plugin's own tile-serving story.
  - Inter + JetBrains Mono self-hosted (`css/fonts.css`), dropping Google
    Fonts — `index.html` now has zero external resource references at
    all. Also de-duplicates `terminal_theme.css`'s own font declarations
    into the same canonical sheet.
  - Chart.js, xterm, qrcode, and markercluster now lazy-load per route
    (`js/vendor_loader.js`) instead of parsing ~660KB of JS on every cold
    boot regardless of which page is ever visited.
  - All 26 periodic UI pollers (sidebar badges, topbar, radio cards,
    pager panels, stats/rf tabs, telemetry rail, update checker) now
    pause while the browser tab is hidden (`js/idle_gate.js`) and replay
    once on becoming visible again, instead of polling a backgrounded tab
    at full rate.
  - WebSocket packet fan-out (packet feed / node map / node cards) now
    batches into 8ms animation-frame slices instead of running
    synchronously per message — keeps the UI responsive under a packet
    burst instead of stalling input.
  - Dashboard-only packet DOM work (map/feed/cards) now skips entirely
    while off the `#/dashboard` route or the tab is hidden — the packet
    counter still ticks everywhere, and returning to Dashboard triggers
    an immediate full resync so nothing shows stale.
  - Two real bugs caught and fixed before any of this reached the device:
    the plugin-injection path (`src/plugins/assets.py`) was still emitting
    plain synchronous `<script>` tags after the `defer` change above,
    which broke every installed plugin (`registerSidebarPage`/
    `registerPageHook`/`registerTopbarChip`/`registerProtocolFormat` all
    "not a function") until those tags got `defer` too; and
    `idle_gate.js`'s `MeshpointIdle.every()` had its `(ms, fn)` parameter
    order backwards from how all 23 call sites invoked it, which would
    have broken every converted poller app-wide (caught with an isolated
    Node test before ever touching the Pi).

- **The setup wizard now asks whether to enable external plugin
  repositories** (new `[5/10] External plugin repositories` step, right
  after the API key step) — writes `plugin_sources_enabled` to
  `local.yaml` directly, the only way to turn this on besides
  hand-editing that file (deliberately no Settings/API toggle, see
  `docs/CONFIGURATION.md` "Plugin sources"). Off by default, same as
  before; this just gives installs a one-time chance to opt in instead
  of silently never discovering the flag exists. Prompted by third-party
  plugin repos moving: without this flag already set, an upgrading user
  has no way to find them again post-move short of reading the docs.
- **The setup wizard also asks whether to allow the web terminal**
  (new `[6/10] Web terminal` step) — writes `dashboard.web_terminal_toggle`
  to `local.yaml`, same "no Settings/API route, filesystem-only" design
  as the plugin-sources flag above (see `docs/CONFIGURATION.md` "Web
  terminal"). Only opens the gate; the actual on/off
  (`dashboard.web_terminal_enabled`) stays a normal Settings -> System
  checkbox once this is set, so it isn't asked here too.
- **A physical user-button press now also wakes any plugin's display,
  not just this box's own radios.** The short-press gesture (SenseCap M1
  user button, `button.gpio_pin`) already announced on every TX-capable
  radio; it now also calls `wake()` on every currently-loaded plugin
  service that has one, via the existing `service_registry` seam — fully
  generic, no plugin-specific import or reference in core. First real
  user: the community `oled-display` plugin's Wake/Sleep buttons already
  had exactly this method (un-blank + restart the auto-blank timer from
  now); a button press just triggers the same thing it always could,
  so pressing the physical button to fire an advert also lights the
  screen back up to show status, instead of firing blind into a
  blanked panel.
- **The top-right reconnect pill now proactively shows "Restarting..." the
  moment the post-update page reload lands**, instead of only relabeling
  itself if a WebSocket hiccup happens to occur. With the readiness fix below
  in place, the fresh page's first WebSocket attempt often just succeeds
  cleanly with no visible disconnect at all — so waiting for one to relabel
  meant the pill frequently never appeared, even though the whole point was
  to reassure the user during a restart they explicitly triggered. The update
  flow now leaves a short-lived flag (`sessionStorage`, since a page reload
  tears down and rebuilds the whole JS environment) right before reloading;
  the pill checks it immediately on load and shows "Restarting..." regardless
  of what the connection does next, resolving to "Restarted." (clean connect)
  or the same after a retry, then falls back to its normal "Reconnecting..."
  for any later, unrelated blip.
- **Fix: applying an update could reload the dashboard before the restarted
  service was actually ready, causing a confusing "looks fine, then suddenly
  disconnects" flash right after reload.** The post-apply wait only checked
  that *something* answered `GET /api/identity` with 200 before reloading —
  but `systemctl restart` gives no clean stop/start signal, so the still-dying
  old process could answer that first poll just as easily as the new one,
  and even the new process's HTTP layer can come up before its background
  subsystems (coordinator, hardware handshakes) are fully warmed up. Now
  polls `/api/device/status` (also unauthenticated) and requires either an
  observed drop in that process's own `uptime_seconds` — proof of a fresh
  boot, since it can only increase within one process — or a minimum 6s of
  consistently-online dwell time before reloading, so the fresh page loads
  against a server that's genuinely ready instead of racing its restart.
- **Fix: card/panel hover highlight silently did nothing in Light, Sunlight,
  and High Contrast themes, on every page.** Each of those three themes
  force-overrides `.stat-card`/`.panel`/`.r-card`'s resting border color
  with `!important` (needed so cards get a visible edge against a light
  background, instead of relying on dark theme's glow-only separation) —
  but with no matching `!important` on the existing `:hover` rules, that
  override also permanently pinned the border color, so hovering never
  changed anything. Dark theme was never affected (no such override
  exists there), which is why it looked like only dark "lit up" on hover.
  Added the missing `:hover` variants (still `!important`, still using
  each theme's own accent-cyan/accent-green/border-glow tokens) to all
  three theme files.
- **UART GPS is real now, not a placeholder.** `location.source: uart`
  connects directly to an on-board GPS wired to the Pi's hardware UART
  (GPIO 14/15) instead of USB — the RAK Pi HAT and Pisces P100 boards
  both do this. Parses GGA (position, altitude, fix quality) and GSA
  (2D/3D mode, DOP) sentences over `pyserial`, same live-fix plumbing as
  `gpsd` (skyplot excluded — GSV parsing is a separate job left for
  later; position/altitude/mode/DOP all work). New `location.uart_device`
  (default `/dev/ttyAMA0`) and `location.uart_baud` (default `9600`),
  editable from Configuration → GPS's new UART fieldset. Switching to or
  from `uart` still requires a service restart, same as `gpsd`. New
  `location.uart_enable_gpios` (default `[]`, no-op) drives a list of GPIO
  pins high, one at a time with a 1s gap, before the port opens — needed on
  boards that power-gate their onboard GPS behind pins nothing in the
  generic wiring docs mentions. Confirmed on the Pisces P100
  (`uart_enable_gpios: [12, 20, 16]`, matching its vendor firmware's own
  undocumented boot-time init sequence) via live hardware testing: sentences
  parse correctly (GPS+GLONASS, including the NMEA 4.10 GSA system-ID
  field some receivers append). Also now parses `$TXT` receiver-status
  text (e.g. u-blox's "ANTENNA OPEN") and GGA's satellite-used count even
  with no fix, surfaced through the GPS card's existing error line — so a
  connected receiver quietly waiting on satellites (or reporting an
  antenna fault) looks visibly different from nothing arriving at all,
  without needing to SSH in and read raw serial output to tell them apart.
- **New plugin: Reticulum Browser.** A full multi-tab NomadNet browser under Networks — node search + picker, address bar, back/forward/reload, a raw/rendered view toggle, keyboard shortcuts (`Ctrl/Cmd+T` new tab, `Ctrl/Cmd+W` close, `Ctrl/Cmd+R` reload, `Alt+←`/`Alt+→` back/forward), and favourites sharing the exact same list as the Reticulum page's own Browse tab, its Peers drawer, and the Reticulum Dashboard's quick-browse modal. Each tab keeps its own address/history independently; switching tabs redisplays what that tab already loaded rather than re-fetching. Feature set and name inspired by [fr33n0w/rBrowser](https://github.com/fr33n0w/rBrowser) (MIT) — a clean-room implementation for Meshpoint's own plugin architecture, not a code port (full credit in the plugin's own README.md); not yet included: fingerprint identification of remote hosts, and a local NomadNet search engine + page cache (a background-crawler-sized feature on its own). `requires = "reticulum"`, `locked = true` — ships with the fork like the reticulum-dashboard plugin. When both are installed, the Reticulum Dashboard's "Browse" actions open a fresh tab here instead of its own smaller quick-view modal — an optional, feature-detected upgrade (`window.reticulumBrowserPanel`), not a hard dependency between the two plugins.

- **Reticulum plugin: a hosted NomadNet node's own destination hash is now exposed at all.** `NomadNode.status()` only ever reported `hosting`/`name`/`pages`/`requests_served`/`last_announce_s_ago` — never the node's own hash, even though `_address_hex()` already computed it internally. A hosted node's destination is a genuinely different hash from the identity's own LXMF/delivery address (separate aspect namespace, same identity) — with nothing exposing it, there was no way to tell the two apart from the dashboard. `GET /api/reticulum/status`'s `node` block gains `hash`; the Reticulum Dashboard shows it as a 7th stat card ("Nomad Node", hidden unless node hosting is configured at all — "Not hosting yet" for the window before the destination actually registers) right next to the existing "You" card, so both of a box's own addresses are visible and copyable at a glance.

- **Reticulum plugin: the Browse tab's toolbar splits into two rows instead of cramming 7 controls onto one flex-wrap line.** "Find a node" (filter search, node picker, favourite star) sits above "Navigate" (back/forward/reload, address bar, Go) — the old single row wrapped unpredictably below desktop widths and read as clutter. Pure markup/CSS restructure (`.rt-nomad__bar-row--find`/`--nav`), no JS wiring changes. **Also found and fixed while in there (pre-existing, unrelated):** `reticulum.css` had a self-inflicted comment bug — twice — where writing `lw-*/foo` as shorthand (the `*` ending a class-prefix immediately followed by `/`) accidentally closed the block comment early, corrupting the rest of that comment into invalid "CSS" until the next real `*/`. Both instances were comment-only prose followed by a cleanly-separated rule, so real-world impact was minimal, but genuinely malformed source — fixed.

- **New plugin: Reticulum Dashboard.** A box with only Reticulum configured (no concentrator/serial/MeshCore) showed a completely empty core Dashboard — its map/packet-table/stat-cards are built around the RF capture pipeline's shape, and Reticulum deliberately produces zero packets into that pipeline. Adds a standalone "Reticulum Dashboard" page — sitting right under the built-in Dashboard in the sidebar (a new `"top"` plugin sidebar category, the same tier Dashboard itself occupies, not filed under Networks with Messages/Stats/Topology) — built on the core Dashboard's own literal markup and classes (`main.dashboard`, `.dashboard__stats`/`.dashboard__main`/`.dashboard__map`/`.dashboard__side`/`.dashboard__feed`, `.panel`/`.panel__header`/`.panel__body`), fed from Reticulum's own shape instead of RF's: six stat cards (Status/Known Peers/People/Infrastructure/Conversations/You), a telemetry map (located peers, Sideband-style LXMF telemetry — own Leaflet instance, not the RF NodeMap; follows the same "Dashboard map source" switch as the core Dashboard/Topology maps, online OSM or a downloaded offline-map collection; same panel-header dark/light basemap toggle, "center on home" and expand buttons as the core NODE MAP, plus a distinct home-location pin the core map doesn't draw) beside a live-searchable peer list (click a row for the same right-side drawer the Reticulum page's own Peers tab opens, including a "Browse" action for `nomadnetwork.node` peers), and a flashing real-time announce ticker below (reuses the core dashboard's own new-row flash animation; click a row for the same center modal the Activity tab opens). A `nomadnetwork.node` peer's "Browse" button opens a quick-view modal with the same dark "BBS terminal" page styling and address bar/back/forward/reload/favourite-star as the Reticulum page's own Browse tab — favouriting shares the exact same list across the modal, the Peers drawer, and the Browse tab, plus a compact favourites-only jump menu (no fetch, no search — just the already-short starred list, pick one to navigate) so a favourite is actually reachable from inside the modal, not only visible; still no *general* node-picker/search/form-field support (browsing every known node stays a Browse-tab-only workflow). A Peers-panel-header "Browse" button opens the same modal without a starting peer (address bar focused, pick a favourite or type one) — the modal's own per-peer Browse buttons still work exactly as before. Ships as its own plugin, not a tab on the existing Reticulum page — the manifest only supports one `[sidebar]` entry per plugin, and a second top-level nav item needs a second plugin, same backend-free `provides = ["sidebar"]` shape as the hello-world reference plugin, just reading the reticulum plugin's existing `/api/reticulum/*` endpoints and WebSocket broadcasts instead of its own routes.

- **Plugins can now declare `requires = "<plugin-name>"` — a plain dependency on another plugin, enforced the same way `[hook].host` already was.** Settings → Plugins previously only refused to enable a *hook* plugin whose host page wasn't enabled (and cascaded disable when the host was turned off) — a plugin that just needs another plugin's backend/data, without attaching to its page, had no way to declare that at all. Generalized `[hook].host`'s enforcement (`src/api/routes/plugin_routes.py`'s enable-refusal, cascade-disable, and the `dependency` field `GET` reports) to cover both cases; the Settings → Plugins UI needed zero changes, since it already keyed its "Depends on: … (not enabled)" row and toggle-greying purely on that generic `dependency` field. Reticulum Dashboard is the first plugin to use it: `requires = "reticulum"`.

- **Configuration → Identity/Radio/Channels/Transmit now sit under a "Meshtastic" header.** They were the only items in that submenu with no group label at all (unlike Companions/Network/Hardware below them), reading as unsorted clutter. Left "Serial" under Companions, next to MeshCore — Identity/Channels/Transmit apply to *either* Meshtastic source, not just the concentrator, so folding them under a narrower "Concentrator" label would have been wrong. The Companions entry itself is now labelled "Meshtastic" too (was "Serial"), matching "MeshCore" as a protocol name rather than a transport name — same list still applies to either a concentrator or a serial radio.

- **Fix: the LoRaWAN and Meshtastic sidebar links showed regardless of whether any radio was configured.** Same class of gap as the topbar chip below, but in the sidebar: MeshCore's nav item already hides itself with `data-requires-source="meshcore_usb"` when no companion is configured, but LoRaWAN and Meshtastic never got the same treatment. Now: LoRaWAN requires `capture.sources` to contain `concentrator` (LoRaWAN is concentrator-only, no serial path); Meshtastic requires `concentrator` *or* `serial` (the setup wizard's own "no concentrator, but a serial radio" path). A box with `capture.sources: []` no longer shows either link.

- **Fix: the sidebar "connecting..." status (and the logo's connecting ring) could sit stuck for several seconds on every page load, hard reload or not.** Root cause wasn't caching -- `concentratorWS.connect()` (the actual WebSocket) wasn't called until *after* a serial chain of ~9 HTTP fetches (`_loadInitial` then `_updateStats`, including analytics aggregation queries) had already resolved, and nothing updated the status text until that whole chain finished. The WS now connects first, concurrently with those fetches, and the sidebar text/logo ring flip to "online" as soon as the socket handshake completes instead of waiting on the slowest analytics query. Also dropped a duplicate `/api/identity` fetch on boot (`_redirectIfSetupRequired` and `_loadIdentity` were hitting the same endpoint back to back).

- **Fix: the Meshtastic topbar chip showed green/"online" with no radio configured at all.** Its lamp only ever reflected the dashboard's own WebSocket connection (`aria-label="Dashboard connected"`), never whether Meshtastic itself had any hardware behind it — so a box with `capture.sources: []` (no concentrator, no serial radio) still showed a lit `MESHTASTIC ● <name> · freq | preset` pill, reading as "the radio is up" when nothing was. The MeshCore and Serial chips already hide themselves with nothing configured (`companions.length === 0`); the Meshtastic chip now does the same — hidden until `capture.sources` actually contains `concentrator` or `serial`.

- **Removed: the dead "RTL-SDR Page" toggle on Configuration → Peripherals.** Added in v0.8.0 to hide the built-in RTL-SDR ("Listener") sidebar page for setups with no dongle — but that page was fully extracted into the `rtlsdr` plugin shortly after, taking its sidebar entry with it, and nothing was ever repointed at `capture.rtl_sdr_page_enabled` to gate the plugin's own entry. The checkbox has done nothing since — the real switch is `plugins.rtlsdr.enabled` (Settings → Plugins). Removed the checkbox, `PUT /api/config/hardware/rtl-sdr-page`, and the `capture.rtl_sdr_page_enabled` config field.

- **Hardening: the self-update chain no longer runs `git` or `pip` as root.** `/opt/meshpoint` and its venv have been owned by the `meshpoint` service user for a while (`install.sh` sets it, `post_update.sh` re-asserts it every update), so the `NOPASSWD: git …` (~16 wildcards including `git reset --hard *`) and `NOPASSWD: /opt/meshpoint/venv/bin/pip install *` lines in `config/sudoers-meshpoint` were both unnecessary *and* an arbitrary-code-as-root path for any admin session. They're gone: `apply.py` runs plain `git fetch/checkout/reset` as the service user (with a preflight that fails with a clear "chown the tree" message if ownership ever drifts), and `apply_finish.sh` runs `pip` via `runuser -u meshpoint`. The venv-pip grant is kept but narrowed to `Runas=(meshpoint)` — never root — so `sudo -u meshpoint /opt/meshpoint/venv/bin/pip install <pkg>` still works from the web terminal and SSH (that's the form the "install the missing package" hints and docs now use). `post_update.sh` / `install.sh` also `visudo -c` the file before installing it now, so a malformed drop-in can't lock the box out of `sudo`.

- **Hardening: the web terminal is now opt-in.** Ops → Terminal is a real shell on the device that can run `sudo` — an admin session is effectively root while it's on. It's now **off by default**: new `dashboard.web_terminal_enabled` (default `false`) gates the routes, the websocket, and the sidebar entry. Turn it on with the **Web terminal** card in Settings → System (a confirm dialog spells out the root implication); restart to apply. **If you use the web terminal, re-enable it there after updating** — there's no automatic carry-over.

- **Plugin sources — add a GitHub repo of plugins and themes, then install from it.** Settings → Plugins gains a **Plugin sources** card: paste a GitHub repo URL, confirm a trust prompt (*a source can install code that runs with the service's privileges, and its `setup.sh` runs as root*), and browse what the repo offers. Meshpoint reads a `repo.json` catalog at the repo root and shows each plugin/theme with its version, what it needs, and whether it's already installed / has an update / needs a newer Meshpoint — with a live "— N plugins" count on each source row without clicking Browse. When a source offers a different version of a plugin you already have, an **Update vX → vY** button appears on that plugin's own row in the main list (not just inside Browse), so you don't have to go looking for it — an older version shows as **Downgrade** in amber with an extra confirm warning that older code may not read newer data. Browse also offers **Reinstall** when the versions match, for restoring a plugin you've broken by editing on the device. **Install** downloads just that entry's subtree from GitHub (`…/tarball/<ref>`, no `git` on the box, runs as the unprivileged service user), rejects any unsafe archive member (`..`, absolute paths, symlinks/hardlinks/devices) and caps the unpacked size/file-count against a decompression bomb, re-validates the *real* `plugin.toml` with Meshpoint's own parser (the catalog is never trusted for this), refuses a built-in or `locked` id, and drops it in `plugins/apps/<id>/` — disabled, so enabling it and running any `setup.sh` stay separate steps. **Update** does the same in place and keeps the enabled state; uninstall is the list's existing Delete button. Provenance (source URL, ref, the author's version string, and the commit SHA the ref resolved to) is recorded under `plugins.<id>.source`, each installed plugin's row shows `from owner/repo @ ref · <sha>`, and its Source badge reads **External** (amber) rather than "Community" so third-party code you added is distinguishable at a glance from the plugins shipped with the fork. Because a source normally tracks a *branch* — so a compromised repo or a force-push would land on the next Update automatically — the source row has **Pin** / **Unpin** buttons: Pin freezes the source to the commit it points at right now, Unpin returns to the branch. The Update confirmation shows `installed abc1234 → incoming def5678 "commit message"` and flags when the ref is still a moving branch. New `GET /api/plugin-sources/resolve` + `PATCH /api/plugin-sources`. Sources are saved to `local.yaml` (`plugin_sources:`) so they survive restarts and self-updates. New `meshpoint plugin index <repo>` CLI generates a repo's `repo.json` from its `plugin.toml`/`theme.json` files. New `GET/POST/DELETE /api/plugin-sources` + `GET /api/plugin-sources/catalog` + `POST /api/plugin-sources/install`.

- **Fix: companion firmware compile failed on a fresh box with `secrets.h: No such file or directory`.** The POCSAG/DAPNET companion, Pager, and RF-environment companion sketches `#include "secrets.h"` — a gitignored file (real WiFi/OTA/web-password values never belong in a tracked `.ino`), so it's absent on any machine that only ever `git pull`ed, i.e. the Pi. The Compile button now seeds `secrets.h` from the committed `secrets.h.example` (all placeholders — the sketches treat placeholder/empty WiFi as "no WiFi, standalone RX/TX", and real credentials are set later over serial or each unit's own web UI) when it's missing, and never touches an existing one. Affects `dapnet` plugin firmware, `pager_firmware_routes.py`, `rfenv_companion_firmware_routes.py`.

- **Hardening: Espressif USB serial devices no longer world-writable.** The udev rule Meshpoint installs for native-USB ESP32 boards (Heltec V3/V4, T-Beam ESP32-S3 — `idVendor 303a`, used for relay and MeshCore) shipped `MODE="0666"`, giving *every* local account on the Pi raw read/write to the mesh radios. It's now `MODE="0660", GROUP="dialout"` — the `meshpoint` service user is already in `dialout`, so nothing it needs changes. `scripts/post_update.sh` rewrites the old rule and re-triggers udev on the next self-update; a fresh `install.sh` run also replaces it now instead of skipping when the file already exists. (Devices that enumerate as generic USB-serial — CP210x/CH340, `ttyUSB*` — were never affected; they already get the OS default `0660 root:dialout`.)

- **Optional HTTPS for the dashboard.** New `dashboard.tls_enabled` (config-file only for now) serves the dashboard over TLS instead of plaintext HTTP — closes a real gap: without it, the login form and everything else is sniffable by anything on the same network segment. Since there's no real DNS name to get a CA-signed cert against for a LAN device, meshpoint generates and manages its own self-signed cert (new `src/tls_cert.py`, using the already-bundled `cryptography` package — no `openssl` install needed), covering every address the dashboard might actually be reached at: every IP `hostname -I` reports (LAN, Tailscale/VPN, whatever's live), the machine's hostname and its `.local` mDNS name, and `127.0.0.1`/`localhost`. Auto-regenerates at startup whenever that address set drifts (DHCP renewal, VPN connect/disconnect, hostname change) so it never goes stale against what you're actually connecting to. Private key written `0600`. Falls back to plain HTTP on any cert-generation failure rather than crash-loop the service. Browsers still show the expected self-signed-cert warning on first visit — there's no CA to avoid that. Live-tested on a real device — also fixed the startup banner's `Dashboard` line, which hardcoded `http://` regardless of `tls_enabled` (uvicorn itself logged `https://` correctly; only this cosmetic line was wrong). **Old `http://` bookmarks/QR codes keep working**: a single socket can't serve both HTTP and HTTPS, so `dashboard.port` (`8080`) becomes a minimal redirect-only listener once TLS is on — new `dashboard.tls_port` (default `8443`) is where the real dashboard moves to, and `:8080` now just 308-redirects every request there (following whichever address it actually came in on, matching the cert's own SAN list) instead of failing to connect.

- **Reticulum plugin: Contacts — your own names for peers.** A Reticulum peer only ever tells you the name it announces (or nothing). The Peers drawer now has a **Contact** section (admin only): give a destination hash your own name — "Philster", "TechInc BBS", "my other node" — with an optional note and a "mark as known" flag. That name then wins everywhere the peer shows up: the Peers and Activity tables, the Messages list, and the Send tab's peer picker (which also searches by it). The announced name is never lost — it moves to an "announced as …" sub-line in the drawer and a hover tooltip in the tables, and flags if it later changes. There's also a **Contacts tab** on the Reticulum page (admin): the whole address book in one place — inline-edit name / note / known, remove, and **add a contact from a pasted hash** (a QR, a business card, a hash someone messaged you) without having to have heard an announce from that peer first. Stored locally in `data/reticulum/contacts.json` (new `backend/contacts.py`), never announced to the network — a peer can't see what you've called them. New `GET /api/reticulum/contacts` (any authenticated viewer) + `PUT`/`DELETE /api/reticulum/contacts/{hash}` (admin); `/peers` and `/announces` responses gain a `petname`/`trusted` field when a contact exists.
- **Reticulum plugin: the node can run as an LXMF propagation node.** New optional **`propagation_enabled`** (Settings → *Propagation node*, or `plugins.reticulum.propagation_enabled`) turns the box into a store-and-forward relay — messages for a peer who's offline are held here until their client next syncs. It's an *added* role: `lxmf.delivery` (message me), `nomadnetwork.node` (browse me) and now `lxmf.propagation` (relay for others) all run at once on the same identity, the propagation service on its own separate hash. `LXMF`'s own `LXMRouter` does the work — the plugin enables it, re-announces the propagation destination every 6 h (and on the Announce button), and caps the on-disk store via **`propagation_storage_limit_mb`** (default 250 MB; best-effort, `set_message_storage_limit` isn't in every LXMF version). `GET /api/reticulum/status` gains a `propagation` block (address, store limit, messages held) that the Settings tab shows as a live status line.
- **Reticulum plugin: use another node as your propagation node (client side).** The v0.8.1 propagation feature was relay-only — this is the other half: point *your* node at someone else's `lxmf.propagation` relay. New **`propagation_outbound_node`** (Settings → *Propagation node*, pick an `lxmf.propagation` peer from a dropdown) routes your messages to offline peers through that relay instead of failing, and lets you pull any messages parked there for you. A **"Sync inbox"** button appears in the Reticulum page header when an outbound node is set — it dispatches `request_messages_from_propagation_node` and shows live transfer state (requesting → link → receiving → complete, from LXMF's `propagation_transfer_state`/`_progress`/`_last_result`). Optional **`propagation_auto_sync_interval_s`** (0 = manual only, else ≥300) re-syncs on a timer — and when a sync finishes (manual *or* timed) a `reticulum_propagation_sync` WebSocket event fires so an open page shows "synced N messages" and refreshes the thread immediately, rather than waiting for its own status poll. New `GET /api/reticulum/propagation` (both halves: `local` relay + `client` sync state) and admin `POST /api/reticulum/propagation/sync` + `/sync/cancel`; `GET /api/reticulum/status` gains a `propagation_client` block. Independent of the relay toggle — you can use a propagation node without running one.
- **Reticulum plugin: a Telemetry tab — collect and map peers' telemetry.** The other half of telemetry: a new **Telemetry** tab on the Reticulum page shows the latest reading received from each node that publishes an LXMF telemetry frame (temperature, status line, location), newest first, in-memory (empty after a restart, fills as peers report). Nodes that included a location are plotted on a small OpenStreetMap map on the tab (own Leaflet markers, not the dashboard's node map). Live over a new `reticulum_telemetry` WebSocket event. New `GET /api/reticulum/telemetry/peers`. Also: a telemetry-only frame (no message text) no longer creates a blank row in the conversation history — it's recorded as data, not a message. `SID_LOCATION` is now decoded (struct-unpacked back to lat/lon/alt) on the receive side.
- **Reticulum plugin: publish this node's telemetry.** New optional **`telemetry_enabled`** (Settings → *Telemetry*) periodically sends the box's own host stats — CPU/SoC temperature, 1-minute load, RAM and disk usage, a one-line status string — to one or more **`telemetry_collector`** LXMF addresses (one per line in the Settings field — e.g. your own Sideband client *and* a shared map node) as a Sideband-compatible `FIELD_TELEMETRY` (0x02) frame, every **`telemetry_interval_s`** seconds (default 900, min 300). Reuses `backend/host_stats.py`'s readings; the frame is a msgpacked `{sensor_id: value}` dict using the subset of Sideband's sensor set with an unambiguous pack format (`SID_TIME`, `SID_TEMPERATURE`, `SID_INFORMATION`) — so a Sideband client subscribed to this node sees its temperature and status on its telemetry screen. A **"Send telemetry now"** button on the Settings tab fires one frame on demand. An opt-in **`telemetry_include_location`** adds this node's fixed position (`SID_LOCATION`, from the Configuration → GPS pin — `device.latitude`/`longitude`, no separate keys) to the frame; off means the collector never learns where the node is. New `GET /api/reticulum/telemetry` (status) + admin `POST /api/reticulum/telemetry/send`. Off by default; nothing is sent unless you set a collector. An inbound LXMF message carrying a telemetry field is now logged (decoded `{sensor_id: value}`) at INFO — meshpoint doesn't act on received telemetry yet, but it lets you verify the wire format against a real Sideband client (or a loopback to your own address) and is the groundwork for a telemetry collector.
- **Reticulum plugin: outgoing telemetry now includes the hosted node's SpaceAPI open/closed state, and the Telemetry map popup got a redesign.** When this node is both hosting a NomadNet node (`node_enabled`) *and* has a SpaceAPI URL configured (`node_spaceapi_url` — the same one `/page/spacestate.mu` already reads), the telemetry frame's free-text status line gains a `space OPEN`/`space CLOSED` segment, reusing the exact same cached/rate-limited fetch the hosted page relies on (`NomadNode.spaceapi_snapshot()`) rather than a second poller — so a subscribed Sideband client (or anyone else on the Telemetry map) sees at a glance whether the space is open. Omitted entirely when no SpaceAPI URL is set, or nothing's been fetched yet, rather than sending a meaningless "unknown" on every frame. Separately, the Telemetry tab's map popup was plain Leaflet-default white-box styling with one dense `<br>`-joined line — it's now restyled to match the app's own card look (themed background/border, no more foreign white box) with real structure: peer name + temperature on one line, the info line split into small tags, and the space state tag colour-coded green/red matching the same convention the NomadNet page itself already uses.
- **Reticulum plugin: an "Activity" tab and optional message-arrival notifications.** The Reticulum page has a new **Activity** tab (between Peers and Messages) — the raw announce feed (every `lxmf.delivery` / `lxmf.propagation` / `nomadnetwork.node` / `call.audio` announce heard since the service started, newest first, repeats and all), a 200-entry in-memory ring buffer (`GET /api/reticulum/announces`) fed live over a new `reticulum_announce` WebSocket event. It's the firehose; the **Peers** tab stays the deduped roster. `call.audio` is Activity-only, so voice-capable clients don't pad the roster. `nomadnetwork.node` rows get the same **Browse** button the Peers tab has. And a new optional **`notify_url`** (Settings → *Message notifications*, or `plugins.reticulum.notify_url`): point it at an [ntfy](https://ntfy.sh) topic or any webhook and every inbound LXMF direct message fires a one-line `POST` — message text as the body, sender as an ntfy-style `Title` header. Fire-and-forget off the event loop (`backend/notify.py`, stdlib `urllib`, 8 s timeout, failures logged and ignored). Blank by default; note it hands the message text to that third party.
- **Fix: clicking a Telemetry row showed the generic Peers drawer instead of the telemetry reading.** The Telemetry tab's rows opened the same right-side drawer Peers/Activity use (identity, routing, contact) — which has no telemetry fields at all, so clicking a row that says "load 0.71 · RAM 34% · disk 42.1 GB free" showed everything *except* that. New `ReticulumTelemetryModal` (`reticulum_detail_panels.js`, same `pdm-*` shell as the Activity popup) shows the actual reading — temperature, status line, location link, when it was heard — with a "View peer" button for anyone who still wants identity/routing.
- **Reticulum plugin: click-to-detail on Peers and Activity.** Clicking a Peers row now opens a right-side drawer (destination hash, aspect, first/last seen, a "Browse this node" shortcut for NomadNet nodes, and that peer's recent announces pulled from the Activity buffer already in memory); clicking an Activity row opens a detail popup (full timestamp, destination hash, aspect, and the announce's raw `app_data` in hex when present) with a "View peer" link back to the drawer if it's a known roster entry. Same interaction Meshtastic/MeshCore already have via their node drawer + packet-detail modal, but built as the plugin's own small components (`reticulum_detail_panels.js`) rather than teaching those core, RF-packet-shaped components a Reticulum announce's very different (and much thinner) field set.
- **Reticulum plugin: the Peers drawer and Activity popup now show real signal and routing data, restyled to match Meshtastic/MeshCore's packet-detail layout.** RNS hands announce handlers a packet hash if the receiving interface reports signal quality — `lxmf_service.py` now resolves it into RSSI/SNR/quality (via `self._reticulum.get_packet_rssi/snr/q()`) the same way `reticulum-meshchat` does, so an announce heard over the RNode radio shows real signal data (a TCP-backbone-heard peer correctly shows none — that's a fact about the network path, not a gap). New `GET /api/reticulum/peers/{hash}/link` resolves a peer's *current* hop count, whether a path is known, which local interface would carry traffic to them, whether their identity (public key) is resolved, and how many times they've announced this session — computed on demand for one peer at a time, never for the whole roster (the public network's path table can run into the thousands of entries). Both panels now render this as labelled, collapsible sections — and, per a follow-up ask for pixel-identical parity, the Peers drawer and Activity popup now literally reuse core's own `node_drawer.css`/`packet_detail_modal.css` class names (`.nd-drawer`, `.nd-section`, `.nd-row`, `.pdm-layer`, `.pdm-row`, …) directly, the same way this plugin already reuses `lw-*`/`mt-badge`/`terminal-button`/`cfg-*` elsewhere — same avatar-color hashing, same collapsible-section arrows, same RSSI quality-label thresholds as the Meshtastic/MeshCore drawer, with zero risk of a hand-copied approximation drifting out of sync. No core file touched — this only changes which already-global class names the plugin's own markup emits.
- **Reticulum plugin: the Peers drawer gained a "Send Message" action, a favourite star, and a cleaner routing display.** Comparing against Meshtastic's own node drawer surfaced three real gaps beyond styling: an `lxmf.delivery` peer's drawer now has a **Send Message** button (admin only) that jumps to the Send tab pre-filled with that peer, matching Meshtastic's own Send Message/View on Map action row; a `nomadnetwork.node` peer's drawer now has a **favourite star** — sharing the *exact same* `localStorage` list the Browse tab's own favourites already use, so starring a node from either place shows it favourited in both, not two separate lists; and the "Next hop interface" row (an RNS interface descriptor like `TCPInterface[ReticulumNet Internet/node.reticulumnet.nl:4242]`, much longer than anything Meshtastic's own rows show) now displays just the interface class name with the full descriptor as a hover tooltip instead of wrapping across two lines.
- **Reticulum plugin: a hosted node can show its space's calendar.** New optional `node_events_ical_url` (Settings tab → node hosting, or `local.yaml`) — point it at any iCalendar (`.ics`) feed and the node serves a generated **`/page/events.mu`**: the next dozen upcoming events (`VEVENT` summary + start time + link), past ones dropped, soonest-first. New `backend/ical.py` parses the feed with the stdlib only — RFC 5545 line unfolding, floating / `Z` (UTC→local) / all-day date handling, `\,`/`\;`/`\n` unescaping — no `icalendar` dependency. Same lazy-fetch contract as the SpaceAPI status added earlier this version: one priming fetch at startup, then a refresh only when someone actually opens the page (cached 15 min, kicked off the RNS request thread so the page never blocks on the HTTP call), last-good copy kept on failure. An idle node never polls the feed. The `sample-bbs-techinc/` set drops its hand-maintained `bulletins.mu` for this — menu item 4 is now "Upcoming events" wired to the TechInc wiki's `TechInc.ical` export.
- **Reticulum plugin: hosted-node page navigation fixes.** `sample-bbs-techinc/mesh.mu`'s "Next" link still pointed at `events.mu`, a leftover from before `events.mu` replaced `bulletins.mu` in the page order — now correctly points to `links.mu`. Separately, the backend-generated pages (`info.mu`/`nodes.mu`/`spacestate.mu`/`events.mu`, shared by every hosted node, not just this sample) now cross-link to their one sibling page instead of only ever linking `[Home]`: `info.mu` ↔ `nodes.mu` unconditionally (both always generated), `spacestate.mu` ↔ `events.mu` only when the other is actually configured (`node_spaceapi_url` / `node_events_ical_url` set) so the link never 404s. Deliberately stops there — these generic handlers don't hardcode a jump into an operator's own custom pages (e.g. `meshpoint.mu`), since most hosted nodes won't have a page by that name.
- **Reticulum plugin: a talk-back bot for hosted nodes.** New optional **`talkback_enabled`** (Settings tab → node hosting, or `local.yaml`) auto-replies to an inbound LXMF DM whose first word is `.help`, `.ping`, `.stats`, `.spacestate`, `.events` or `.nodes` — the leading dot required so an ordinary message that happens to say "ping" never triggers a reply — with the same plain-text data those pages already show (`.spacestate`/`.events` reply "not configured" rather than erroring if their URL is blank) — anything else in a DM is left alone, not a bot query. Requires **`node_enabled`**, rejected on save otherwise, since every command answers from data only a hosted node caches (new `NomadNode.stats_snapshot()`/`spaceapi_snapshot()`/`events_snapshot()` plain-text accessors, reusing the same lazy-refresh cache the `.mu` pages read rather than a second fetch path). New `backend/talkback.py`, pure functions — its replies are written so none can itself be parsed as a new command, so two Meshpoint nodes with this on can't ping-pong each other; a per-sender cooldown backs that up. Never replies to its own address. Live-tested end to end on two real nodes.
- **Fix: a Reticulum DM reply didn't show up until the page was reloaded.** Live-tested for the first time end-to-end (talk-back bot replies between two real nodes) and caught: the core cross-protocol **Messages** page only live-updates on a `message_received` WebSocket event, but `lxmf_service.py`'s inbound handler only ever fired a plugin-private `reticulum_message` event (consumed solely by the Reticulum page's own tab) — so an arriving Reticulum message, bot reply or otherwise, never appeared in an already-open Messages thread, only after a manual reload. Now fires both events on every inbound message. Also had `send_message()` start firing a `message_sent` event (nothing previously did, anywhere in the app — the frontend's own listener for it already existed but was dead code) so a second session watching the same conversation sees its sidebar preview update too.
- **Reticulum plugin: add extra RNS interfaces from the Settings tab.** New **Extra interfaces** fieldset (`plugins.reticulum.extra_interfaces`): beyond the RNode radio and the TCP backbone, add any number of `TCPClientInterface` (a second backbone / connect out to another node), `TCPServerInterface` (listen so other nodes can connect in) or `UDPInterface` (a local mesh) entries — each with a name, enable toggle and its type's fields. They're written straight into `rnsd`'s generated config (`write_rnsd_config.py`) and applied on **Restart rnsd**. Validated on save (reserved/duplicate names, port ranges, required fields per type) and again in the config generator, which skips a bad entry with a warning rather than letting it stop `rnsd` from starting. An enabled extra interface now also satisfies the "at least one interface" rule, so you can run e.g. backbone-only-via-a-custom-host with the built-in backbone off.
- **Reticulum plugin: RNode radio and TCP backbone are now independent on/off switches, not always-both-on.** Previously the RNode radio (LoRa) always ran whenever `rnode_serial_port` was set, and the TCP backbone always ran unconditionally with no way to disable it at all — so "RF only, no internet backbone" wasn't achievable even though "backbone only, no RNode" already was (via a blank serial port). New `rnode_enabled` / `backbone_enabled` keys (both default `true`, matching every existing install's current behaviour) plus matching checkboxes on the Reticulum page's Settings tab give the full set of useful combinations: RF+backbone (today's default), RF only, backbone only, and any of those alongside Nomad node hosting. The Settings tab (and the `PUT /api/config/reticulum` API directly) reject saving with both off — that's what Settings → Plugins' own toggle is for, so Reticulum is never left running with zero interfaces. `plugins/apps/reticulum/write_rnsd_config.py` now guards each interface stanza independently rather than backbone being hardcoded into the template.
- **Fixed: `meshpoint plugin setup <id>` prompted for a sudo password instead of running unattended.** Two compounding bugs, found running it fresh on a clean machine: (1) `config/sudoers-meshpoint` never had a NOPASSWD grant for a plugin's `setup.sh` at all — added one covering both tiers (`/opt/meshpoint/plugins/apps/*/setup.sh` and the built-in equivalent), wildcarded on the plugin id since a plugin already runs arbitrary code with full service privileges the moment it's enabled, so this doesn't raise the bar further; (2) even with that grant, the CLI itself passed `sudo bash` a **relative** path for a community plugin's `setup.sh` (`config.dashboard.plugins_dir` is CWD-relative by convention and was never resolved to absolute) — sudo matches argv literally, so the new NOPASSWD rule's absolute-path pattern silently never matched, falling back to a password prompt in a context (the CLI, including from the dashboard's own web Terminal) with no way to answer one. `meshpoint plugin setup` now always resolves and passes an absolute path. Docs (`docs/PLUGINS.md`, `docs/CONFIGURATION.md`, the ACARS plugin's own README) and the Settings → Plugins page's inline "Requires:" hint updated to match — the hint now points at `sudo meshpoint plugin setup <id>` instead of a raw (and previously relative) `sudo bash` command, sidestepping the absolute-path requirement entirely for anyone reading it off the dashboard.
- **Settings → Plugins: a "Restart service" button.** After enabling/disabling/deleting a plugin, restart it right there instead of leaving the page — reuses the existing `restart_service` dangerous action (`POST /api/dangerous/invoke`, admin-only, audited, same action Settings → System's own restart card already triggers), behind the same confirm-to-proceed modal used elsewhere on this page.
- **Fixed: an unconfigured LoRaWAN device dumped a traceback on every boot, and there was no clear "no keys configured" signal.** `config/default.yaml` shipped a placeholder device (`YOUR_DEVICE_EUI_HEX` / `YOUR_*_KEY_HEX`) which is present in every merged config until replaced — and `coordinator._setup_channel_keys` logged its unparseable keys with a full `logger.exception` stack trace each startup. Now: `default.yaml` ships `lorawan.devices: {}` (with the example as a comment); the `YOUR_*` placeholder is recognised and skipped silently for configs that still have it; a genuinely malformed *real* device logs one `LoRaWAN: skipping device <eui> -- malformed config (...)` warning instead of a traceback; the keystore raises a clear `LoRaWAN keys for <eui> must be hex strings` message rather than a bare `fromhex()` error; and with no usable devices you now get one `LoRaWAN: no device keys configured -- captured Data Up frames stay undecrypted` info line so the state is obvious.
- **Fixed: RNS/LXMF's own log lines bypassed Meshpoint's logging** — they wrote straight to stdout in a `[timestamp] [Level] msg` format, so in `journalctl` they looked foreign, and one in particular (`Could not decode display name in included announce data … 'bool' object has no attribute 'decode'`, logged by LXMF at ERROR every time a peer's announce carries app_data its display-name decoder can't parse — common on the public network, harmless, self-recovering) showed up as a scary recurring error. RNS logging is now routed through Python `logging` under an `RNS` logger with levels mapped, and that one known-noisy line is demoted to DEBUG. Applies to both the core Reticulum service and the new plugin copy.
- **Fixed: a temporarily unreachable upstream server spammed the log with full tracebacks.** When the central platform is down or unroutable (`[Errno 113] No route to host`, connection refused, DNS miss, handshake timeout), `UpstreamClient`'s reconnect loop logged a ~20-line stack trace on *every* retry — which reads as a crash loop when you're tailing `journalctl`, even though nothing is actually stuck (the loop keeps retrying with backoff, and packet capture / decode / relay all keep running normally throughout). Expected transient connection failures now log a single `UPSTREAM connection failed: <type>: <detail>` warning line; a genuinely unexpected error still gets the full traceback. No behaviour change — it always did reconnect on its own once the server came back; it just says so quietly now.
- **Reticulum plugin: host your own NomadNet node.** Opt-in (`plugins.reticulum.node_enabled`, off by default, toggle on the Reticulum page's Settings tab). When on, Meshpoint registers a `nomadnetwork.node` destination on the *same RNS identity* as its LXMF address — so on the network you appear as both "message me" and "browse me" on one hash — announces it (the Reticulum page's **Announce** button now re-announces both the LXMF and the node hash), and serves Micron pages: a built-in `/page/index.mu` with live Meshpoint stats (version, uptime, peers heard) plus an about blurb, a `/page/nodes.mu` listing the other NomadNet nodes you've heard, and any `.mu` files you drop in `plugins.reticulum.node_pages_dir` (`data/reticulum/pages/`, with `files/` served at `/file/…`). The Reticulum status now carries a `node` block (hosting state, page count, requests served, last announce). Also: `nomadnetwork.node` announces from others now decode their display name correctly (raw UTF-8, not LXMF's structured app_data — this was the "Could not decode display name" noise), and `/api/reticulum/status` no longer pulls the whole peer table on every 15s poll. Also fixed: `test_nomad_node.py::test_start_is_a_no_op_without_rns` failed in CI (which has the real `rns` package installed, unlike the dev Mac) — it's now `@unittest.skipIf(RNS is not None, ...)`-gated like the sibling `test_lxmf_service.py`/`test_nomad.py` not-available-path tests, instead of relying on a runtime `RNS is None` check that only holds when `rns` genuinely isn't installed.
- **Reticulum plugin: a nicer default NomadNet landing page, and a fixed stats page every custom page can link to.** Every Meshpoint that hosts a NomadNet node used to show the same generated `/page/index.mu` (live stats + an about blurb) unless an operator fully replaced it. That generated content moved to a new `/page/info.mu` — **always served**, regardless of what an operator's own `index.mu` looks like (a same-named file dropped in `node_pages_dir` is ignored) — so any custom `index.mu` can safely link to `:/page/info.mu` and always get real numbers. The default `/page/index.mu` is now a small branding page instead: node name, a blue "MESHPOINT" wordmark, a short explanation of what Meshpoint is, and links to the stats page and the Meshpoint GitHub repo. The sample starter (`plugins/apps/reticulum/sample-pages/index.mu`) and its Micron cheat-sheet header updated to match, with a `:/page/info.mu` link added to its own Links section. An initial ASCII-art SenseCap M1 drawing was dropped in favor of the wordmark — a real NomadNet client renders each Micron line's `` `c `` centering independently, so a multi-line ASCII shape fell apart into scattered fragments instead of staying a box; a single centered line can't misalign with itself. The "runs Meshpoint on a SenseCap M1" line is also no longer hardcoded — it now reads the real `device.hardware_description` (e.g. "RAK2287 + Raspberry Pi 4"), since the same plugin runs on multiple carrier boards. Also fixed: the Reticulum page's own **Browse** tab couldn't open plain `https://` links from a Micron page (including the GitHub link on the page above) — `reticulum_nomad.js`'s `_followLink` always parsed the link target as a `<hash>:/page/...` Reticulum address, so an external URL produced "Link has no node — nothing to open" instead of opening a browser tab, unlike reticulum-meshchat's own parser (which this was ported from) that special-cases `http(s)://` targets.
- **Reticulum plugin: NomadNet browsing.** The Reticulum page gains a 5th tab, **Browse** — a minimal [NomadNet](https://github.com/markqvist/NomadNet) browser: pick a `nomadnetwork.node` peer (or type a `<hash>:/page/index.mu` address), and it fetches the node's Micron pages over RNS Links and renders them, with working links, page forms, and back/forward history. `nomadnetwork.node` rows on the **Peers** tab get a "Browse" button. Backend: `backend/nomad.py` (path discovery → per-node link cache → `link.request`, async-wrapped) + `GET /api/reticulum/nomad/nodes` / `POST /api/reticulum/nomad/page`. Frontend: `reticulum_micron.js` — a Micron-markup → DOM renderer ported from reticulum-meshchat's `MicronParser.js` (MIT; itself a port of NomadNet's `MicronParser.py`). `/file/...` links download; `plugins.reticulum.nomad_timeout_s` (Settings tab, default 20s, applies without a restart) tunes the link budget for slow multi-hop LoRa nodes. The Reticulum page also opens instantly again — it now loads only the tab you're actually on (Settings and Browse each do heavy fetches), and the Settings tab renders its fields before the USB port scan finishes. It's part of the reticulum plugin, not a separate one, because it needs the same live `RNS` attach `LxmfService` already provides. Admin-only (like Send).
- **Reticulum: `rnsd` setup is now the plugin's own `setup.sh`, and `lxmf` moved out of `requirements.txt`.** **If you use Reticulum, run `sudo meshpoint plugin setup reticulum` once after updating.** `scripts/rnsd.service` + `scripts/write_rnsd_config.py` moved into `plugins/apps/reticulum/` (its `ExecStartPre` path changed), so a pre-move install's `rnsd` unit would fail on the next restart — `scripts/install.sh` re-copies it automatically on the normal update, and `meshpoint plugin setup reticulum` does the same plus `pip install lxmf`. `rns` stays a core dependency (the `rnsd` binary + `rnodeconf` for the RNode firmware flasher both need it); `lxmf` is Reticulum-messaging-only and is now the plugin's `setup.sh` step. `install.sh` no longer prompts about `rnsd` (`--skip-rnsd` is accepted and ignored). Net: no Reticulum-specific files left in `scripts/` or `requirements.txt`.
- **Hardened: a plugin background service failing to start no longer aborts meshpoint.** `service_registry.start_all` now catches a service's `build`/`wire`/`start` raising, logs it, and carries on — the same isolation the plugin loader already gives `register()`. Real case: the reticulum plugin's `RNS.Reticulum()` can hit "Address already in use" if it starts a beat before `rnsd` finishes coming up (a transient it recovers from on the next restart) — previously that exception propagated through the lifespan and crash-looped the whole dashboard until `rnsd` was up.
- **Reticulum is now a plugin, not built into core.** **Config change:** native Reticulum/LXMF messaging — the `LxmfService`, `/api/reticulum/*`, the Reticulum page, the topbar pill and the RNode/backbone settings — all moved out of core into `plugins/apps/reticulum/` (`provides = ["service", "routes", "sidebar", "topbar"]`). This is the payoff of the new `"service"` plugin seam. **If you use Reticulum:** move your `reticulum:` block in `local.yaml` under `plugins:` and rename it, i.e. `plugins:` → `  reticulum:` → `    enabled: true` plus your existing keys (`display_name`, `rnode_serial_port`, `rnode_frequency_hz`, …) unchanged — then restart. The top-level `reticulum:` key is no longer recognised (you'll see an "unknown config key" warning until you move it). Nothing else changes: same LXMF address/identity (the storage paths default the same), same peer roster (the `reticulum_peers` table stays), same messaging. The RNode/backbone settings are now the **Settings** tab on the Reticulum page instead of Configuration → Reticulum (which is gone); `scripts/write_rnsd_config.py` reads `plugins.reticulum.*` now. The **RNode firmware flasher** and the **Heltec-V4 Reticulum-node firmware card** stay in core (Configuration → Firmware) — they're hardware provisioning, usable with or without the service. Fresh installs that never enabled Reticulum see no difference. Full background: `memory/plugin-reticulum.md`.
- **Internal: Reticulum extraction, Phase 3 — the Messages page sends Reticulum replies through `/api/reticulum/send`.** Previously the main Messages page routed every send through `/api/messages/send`, which special-cased `protocol == "reticulum"` internally (the "Unknown protocol: reticulum" fix). The frontend now POSTs Reticulum replies straight to the dedicated `/api/reticulum/send` endpoint, so that path belongs entirely to Reticulum's own routes (core's today, the plugin's after the cutover). Core's `messages.py` branch stays as a fallback for now. No user-visible change — same optimistic bubble, same sent/failed status.
- **Internal: Reticulum extraction, Phase 2b — the Settings tab + config routes.** The plugin page gains a 4th tab (admin-only) porting the old Configuration → Reticulum card — display name + RNode radio + TCP backbone fields — backed by a new `backend/config_routes.py` (`GET`/`PUT /api/config/reticulum`, `POST .../restart-rnsd`) that reads/writes `plugins.reticulum.*` instead of core's `AppConfig.reticulum`, with no "enabled" field (Settings → Plugins' toggle is the sole on/off now). `_run_systemctl` (the narrowly-scoped `sudo systemctl … rnsd` helper) is lifted out of `rnode_firmware_routes.py` into a shared `src/api/systemctl.py`. Still dormant — plugin disabled by default; core's Configuration → Reticulum card is untouched and authoritative until the cutover.
- **Internal: Reticulum extraction, Phase 2a — the plugin frontend (sidebar page + topbar pill).** `plugins/apps/reticulum/frontend/` now has `reticulum_panel.js` (ported from core's `frontend/js/reticulum_panel.js` to the `sidebar` seam — `mount`/`show`/`hide`, root-scoped, `window.meshpointIdentity`, plain `fetch`) and `reticulum_topbar_chip.js` (ported to `registerTopbarChip`, self-polling `/api/reticulum/status` like the DAPNET chip). `provides` gains `sidebar` + `topbar`; no new CSS (reuses core's shared `lw-*`/`stat-card`/`mt-badge` classes, and `lorawan.css` already scopes `[data-section="reticulum"]`). **Still dormant** — the plugin is disabled by default, so its frontend isn't served; core's Reticulum page and pill are untouched and authoritative. The two can't run side by side (both would register a `#/reticulum` nav entry), so the frontend swap happens atomically at the cutover.
- **Internal: Reticulum extraction, Phase 1 — the plugin backend scaffold.** `plugins/apps/reticulum/` now exists (`provides = ["service", "routes"]`, `locked = true`, **disabled by default**): `LxmfService` (moved from `src/reticulum/`), the `reticulum_peers` repository (moved from `src/storage/`, the table itself stays in core's schema), `/api/reticulum/*` (moved from `src/api/routes/`), and a `state.py` reading `plugins.reticulum.*` with defaults mirroring core's `AppConfig.reticulum` exactly. **Nothing changes on a running device** — core's own Reticulum service and routes are untouched and still authoritative; the plugin folder is just discovered, not loaded, until someone opts in. Enabling it now (alongside core's `reticulum.enabled`) would run two RNS client attachments at once, so don't — the migration (disable core, enable plugin, move config) is a later phase. The page + topbar pill + RNode settings tab come next. Full plan: `memory/plugin-reticulum.md`. Also fixed `tests/test_plugin_loader.py::TestShippedDapnetPlugin` to skip (not fail) on a machine without FastAPI, matching the ACARS plugin's own loader test.
- **Internal: plugins can register a lifespan-managed background service.** A new `"service"` plugin capability (`src/api/service_registry.py` + `reg.add_service(name, build, wire=None)`), the fourth backend seam after routes/listener/capture — for a plugin that just needs to run an async service for the life of the app (an object with `async start()` / `async stop()`, the same shape as core's own `LxmfService`), rather than a subprocess listener or a packet-pipeline source. `build(context)` gets a `ServiceContext` (the live `pipeline`, the shared `ws_manager`, the full `AppConfig`) and returns the service, or `None` to opt out; it's started right after `pipeline.start()` and stopped on shutdown alongside the other companion services, one that errors on stop never aborting the rest. New reference plugin **Hello Service** (`plugins/apps/hello-service/`) is the minimal worked example — a no-op service that just logs on start/stop (so it also works as a probe to confirm the wiring fires on a real device). This is the groundwork for moving Reticulum out of core (see `memory/plugin-reticulum.md`).
- **Plugins can now add their own top-level sidebar page, not just a Listener sub-tab.** A new `"sidebar"` plugin capability: `plugin.toml` gets a `[sidebar]` table (`route`, `label`, `category` — one of `networks`/`radio`/`ops`/`configuration`/`settings`, an *existing* sidebar section; optional `icon`, a curated key rather than raw SVG — either a handful of generic shapes (`antenna`/`map`/`list`, default `plug`) or an exact copy of one of Meshpoint's own existing sidebar icons (`chart`/`message`/`terminal`/`grid`/`topology`/`rf`/`pager`/`dapnet`/`reticulum`/`lorawan`/`gear`) for a plugin whose domain already matches one) that places a plugin-authored page right in the sidebar, entirely declaratively — no core route list to edit. The plugin's frontend just calls `window.registerSidebarPage({ route, make })` (`make()` returns the familiar `mount`/`show`/`hide` shape) and `frontend/sidebar/sidebar_plugin_registry.js` builds the actual `<li>` + content `<section>` before the Router/sidebar are constructed. New reference plugin **Hello World** (`plugins/apps/hello-world/`) demonstrates the whole thing end to end — a static "Hello, World." page under Networks. Full guide: `docs/PLUGINS.md`.
- **New `meshpoint plugin` CLI commands: `list` and `setup <id>`.** `meshpoint plugin list` shows every discovered plugin's enabled/loaded state from the terminal (works from the dashboard's web Terminal too — it's a real shell on the device) by querying the running service's `GET /api/plugins`, with the same local-root/interactive login fallback `meshpoint report` already uses. `sudo meshpoint plugin setup <id>` is a friendlier front end for a plugin's `setup.sh`: shows its apt package list and script path, confirms (`-y` to skip), then runs it — same script as running `sudo bash plugins/apps/<id>/setup.sh` directly, just with the deps made visible first. Pure local filesystem + subprocess, no running service required (unlike `list`).
- **Settings → Plugins: a community plugin you dropped in yourself can now be uninstalled.** A new Delete button (`DELETE /api/plugins/{id}`, admin-only, audited as `config.plugin_delete`) removes a community plugin's folder under `plugins/apps/<id>/` and its `plugins.<id>` config entry. Built-in plugins are never deletable, and — mirroring how the Themes page already protects the bundled community theme pack — a plugin manifest can now set `locked = true` to mark a shipped/bundled community plugin (git-tracked, not a user drop-in) as also non-deletable; **ACARS ships `locked = true`**, since deleting it wouldn't stick past the next `Update` anyway. The Plugins page shows author + a clickable homepage link per plugin (already parsed from `plugin.toml`'s `[meta]`, just not previously rendered).
- **ACARS's frequencies, gain and RTL-SDR device index are now configurable, not hardcoded.** `plugins.acars.freqs` / `gain` / `device` in `local.yaml` (all optional, defaulting to the previous hardcoded European channel set / gain 34 / device 0) now actually reach the `acarsdec` command line — previously they were documented in `docs/CONFIGURATION.md` as if functional but silently ignored. An unset or invalid `freqs` (wrong type, all-blank entries) falls back to the default channels rather than starting acarsdec with none. Also dropped the unused `"config"` value from a plugin manifest's `provides` list — every plugin already receives its own opaque `plugins.<id>` config unconditionally (this is how ACARS reads `freqs`/`gain`/`device` above), so a separate declared capability for it had no behaviour behind it and just invited confusion.
- **Settings → Plugins page.** A new sub-page lists every discovered app plugin (built-in `src/plugins/apps/` + community `plugins/apps/`) with its version, description, `provides`, and a toggle for `plugins.<id>.enabled` — persisted to `local.yaml` (admin-only, audited as `config.plugin_update`). Since plugins only load once at startup, each card also shows whether it's actually loaded in the running process and flags "restart required" when the saved config and the live state disagree, rather than pretending the flip is instant. A plugin with apt dependencies shows the `sudo bash plugins/apps/<id>/setup.sh` hint inline (no setup CLI yet — that's B4d). New `GET /api/plugins` (any session) + `PUT /api/plugins/{id}` (admin) in `src/api/routes/plugin_routes.py`.
- **ACARS is now a plugin, not a built-in tab.** **Behaviour change:** the ACARS listener, its `/api/acars/*` routes and its Listener tab moved out of core into `plugins/apps/acars/` — the reference for the new plugin architecture. **If you use ACARS:** run `plugins/apps/acars/setup.sh` (once, builds `acarsdec` + `libacars` — a no-op if they're already installed) and add `plugins:` / `  acars:` / `    enabled: true` to `local.yaml`, then restart. Nothing else changes — same tab, same decoding, same shared-dongle behaviour. `scripts/install.sh` no longer builds the ACARS decoders (its RTL-SDR section is back to 5 sub-tools); the plugin's `setup.sh` does. Fresh installs that never enabled ACARS see no difference.
- **RTL433 is now a plugin too, not a built-in tab.** **Behaviour change:** the RTL433 listener, its `/api/rtl433/*` routes and its Listener tab moved out of core into `plugins/apps/rtl433/` — a second, simpler worked example of the plugin architecture (a plain apt install, no from-source build). **If you use RTL433:** run `plugins/apps/rtl433/setup.sh` (once, apt-installs `rtl_433` — a no-op if it's already installed) and add `plugins:` / `  rtl433:` / `    enabled: true` to `local.yaml`, then restart. Previously RTL433 was always on with no config gate; it is now off by default like every other plugin. `scripts/install.sh` no longer apt-installs `rtl_433` (its RTL-SDR section is down to 4 sub-tools); the plugin's `setup.sh` does.
- **ADS-B is now a plugin too, not a built-in tab.** **Behaviour change:** the ADS-B (`dump1090`) listener, its `/api/adsb/*` routes and its Listener tab (aircraft table, map modal, flight-detail modal) all moved out of core into `plugins/apps/adsb/` — third tab-by-tab extraction after ACARS and RTL433, and the first with a genuinely multi-file frontend (`adsb_panel.js` + `adsb_map_modal.js` + `adsb_flight_modal.js` + a new dedicated `adsb_panel.css`, previously three separate `<script>` tags plus rules mixed into core `listener.css`). **If you use ADS-B:** run `plugins/apps/adsb/setup.sh` (once, builds `dump1090` from source — a no-op if it's already installed) and add `plugins:` / `  adsb:` / `    enabled: true` to `local.yaml`, then restart. Previously ADS-B was always on with no config gate; it is now off by default like every other plugin. `scripts/install.sh` no longer builds `dump1090` (its RTL-SDR section is down to 3 sub-tools, renumbered accordingly); the plugin's `setup.sh` does.
- **P2000 is now a plugin, split out of the Pagers/POCSAG code it used to share.** **Behaviour change:** unlike the first three extractions (each a fully standalone tab), P2000 shared one file with two tabs that are staying core for now — `src/audio/pager_listener.py`'s `PagerListener` was one class parameterized by kind (`"p2000"`/`"pagers"`/`"pocsag"`), and `pager_routes.py` wired all three through one combined `init_routes()` call. P2000 (FLEX, 169.65 MHz) is a genuinely different protocol from Pagers/POCSAG (both POCSAG-family, just different bands), so it split cleanly into `plugins/apps/p2000/` with its own `P2000Listener` (FLEX parsing only) and its own `/api/p2000/*` router; `pager_listener.py`/`pager_routes.py` shed the now-dead FLEX-only code and keep serving Pagers/POCSAG exactly as before, `init_routes()` now taking two listeners instead of three. **If you use P2000:** run `plugins/apps/p2000/setup.sh` (builds `multimon-ng` — almost always a no-op, since Pagers/POCSAG staying core means `scripts/install.sh` still builds the same binary unconditionally) and add `plugins:` / `  p2000:` / `    enabled: true` to `local.yaml`, then restart. Previously P2000 was always on with no config gate; it is now off by default like every other plugin. Pagers and POCSAG are unaffected either way — same tabs, same decoding, same shared-dongle behaviour, `scripts/install.sh` still builds `multimon-ng` for them unconditionally.
- **POCSAG is now a plugin too — the second of the three former pager kinds to split out, leaving just Pagers as shared core code.** **Behaviour change:** same split-not-move shape as the P2000 entry above. `pager_listener.py`'s `_KINDS` lookup drops the `"pocsag"` entry (down to just `"pagers"` now); `pager_routes.py` loses `pocsag_router`/`_pocsag`, and `init_routes()` — previously juggling up to three listeners across both this and the P2000 split — now takes a single `PagerListener` directly, matching `DabListener`'s plain (non-tuple) shape in `server.py`'s `_BUILTIN_LISTENERS`. New `plugins/apps/pocsag/` has its own `PocsagListener` (POCSAG512/1200/2400 on 439.9875 MHz, same parsing logic as before) and `/api/pocsag/*` router. **If you use POCSAG:** run `plugins/apps/pocsag/setup.sh` (builds `multimon-ng` — almost always a no-op, since Pagers staying core means `scripts/install.sh` still builds the same binary unconditionally) and add `plugins:` / `  pocsag:` / `    enabled: true` to `local.yaml`, then restart. Previously POCSAG was always on with no config gate; it is now off by default like every other plugin. Pagers is unaffected either way — same tab, same decoding, same shared-dongle behaviour.
- **Pagers is now a plugin — the third and last of the former pager kinds, so `src/audio/pager_listener.py` and `src/api/routes/pager_routes.py` are deleted from core entirely.** **Behaviour change:** unlike the P2000/POCSAG splits above (which trimmed the shared files down but kept them alive for Pagers), Pagers was the only kind left in `_KINDS` — nothing else needed those two files, so this is a clean deletion rather than a further split, closer in shape to the ACARS/RTL433/ADS-B extractions. New `plugins/apps/pagers/` has its own `PagersListener` (POCSAG512/1200/2400 on 172.45 MHz, identical decoding to POCSAG's plugin, different frequency) and `/api/pagers/*` router. `server.py`'s `_BUILTIN_LISTENERS` loses the `"pagers"` entry entirely (down to just `radio`/`dab`); `listener_panel.js` drops its now-dead `pager()` builtin-tab helper along with the entry itself. `window.PagerPanel` (`frontend/js/pager_panel.js`) and `src/audio/sdr_registry.py` both stay in core untouched either way — neither is pager-specific, both are shared framework surface every RTL-SDR plugin (five of them now: Pagers/POCSAG/P2000/RTL433/ACARS) depends on. `scripts/install.sh` no longer builds `multimon-ng` at all (it was the last remaining consumer); its RTL-SDR section is down to 3 sub-tools (rtl-sdr lib, redsea, welle.io), renumbered accordingly, along with every downstream section number and cross-reference in the file. **If you use Pagers:** run `plugins/apps/pagers/setup.sh` (builds `multimon-ng` from source — no longer a "usually a no-op," this is genuinely the only place it gets built now, unless POCSAG's or P2000's copy of the same script already ran first) and add `plugins:` / `  pagers:` / `    enabled: true` to `local.yaml`, then restart. Previously Pagers was always on with no config gate; it is now off by default like every other plugin.
- **Fixed: neither Settings → Plugins nor `meshpoint plugin list` showed a "Requires:"/`deps:` hint at all for a plugin whose `setup.sh` needs no apt packages.** Found immediately by shipping ADS-B above: its `plugin.toml` has no `[deps].apt` (`dump1090`'s build tools are already covered by `scripts/install.sh`'s base system packages), and both the dashboard and the CLI keyed the hint on `apt_deps` being non-empty — so the one plugin that most needs a "go run setup.sh first" nudge (enabling it without building `dump1090` first just gets a broken listener) silently showed none in either place, while ACARS/RTL433 (which do have apt packages) showed theirs correctly in both. `plugins_panel_controller.js` (web) and `src/cli/plugin_command.py`'s `_print_plugin_row` (CLI) both now show the hint whenever *either* `apt_deps` or `setup_script` is present, rendering "a build step" in place of the apt package list for the no-apt-deps case.
- **Fixed: Settings → Plugins' "Restart service" button stayed disabled forever after a successful restart, and the plugin list never refreshed to reflect it.** `_restartService()` set `restartBtn.disabled = true` before invoking the restart, but only ever reset it back to `false` on the two failure paths (HTTP error, network error) — never on success, since a successful restart kills and replaces the whole `meshpoint` process, so nothing was left to run the reset. The button now re-enables immediately in a `finally` block (same pattern `_setEnabled`'s toggle already used); a new `_reconnectAfterRestart()` polls `/api/plugins` every 3s (up to ~18s, generous for a concentrator reinit) until the restarted service answers, then calls `refresh()` so `enabled`/`loaded`/`restart_required` reflect the new process instead of the pre-restart snapshot. A real, independently-worth-fixing bug, but it turned out to be a red herring for the report below — the actual "stuck grey screen" had a different cause entirely.
- **Fixed the real cause of the "stuck grey screen" after any dangerous-action confirm (Restart service, from either Settings → Plugins or Settings → Dangerous) — light theme only.** `DangerousModal` mounts its backdrop element once and keeps it in the DOM forever (only toggling `.danger-modal--open` to show/hide), and unlike every other backdrop in the app, `.danger-modal__backdrop` hides itself by toggling its *own* `background` (`transparent` ↔ `var(--scrim)`, gated on the `.danger-modal--open` parent class — see `terminal.css`) rather than via opacity or mount/unmount. The light theme's own backdrop-lightening rule applied `background: ... !important` to `.danger-modal__backdrop` unconditionally (both directly and via a generic `[class$="__backdrop"]` catch-all), permanently overriding its "transparent when closed" state — so the instant any confirm dialog was used even once (e.g. clicking "Restart service"), a 35%-opacity dark tint sat over the entire viewport (`position: fixed`, full inset, `z-index: 80`) forever after, surviving page navigation and WebSocket reconnects since nothing about the bug was state-dependent — only a hard refresh cleared it. Root-caused by live DOM inspection on the actual device (a console snippet listing every visible `position: fixed` element's computed background caught nothing at first, since `.danger-modal__backdrop` is `position: absolute` relative to its `fixed` parent and wasn't in that list — widening the search to the parent's light-theme override rule found it). Fixed by scoping the light-theme override to `.danger-modal--open .danger-modal__backdrop` specifically (matching the base rule's own conditional) and excluding `.danger-modal__backdrop` from the generic catch-all so it can't be re-matched unconditionally through that path either; every other backdrop (`.nd-backdrop`, `.cmd-palette__backdrop`, `.keymap__backdrop`, ...) hides via opacity/mounting already, so they're unaffected either way. Also fixed in passing, found via the same investigation: `DangerousModal._hide()` never blurred the focused Confirm/Cancel button, leaving focus trapped inside a now `aria-hidden="true"` subtree (Chrome DevTools flags this: "Ancestor with aria-hidden") — it now blurs before hiding.
- **Fixed: Settings → Updates' page scrollbar (and native `<select>` dropdown popups app-wide) rendered dark even in light theme.** `settings.css`'s `.update-panel` and two `<select>` rules (`configuration.css`, `settings.css`) hardcode `color-scheme: dark` so Chrome/Windows paint the OS-native dropdown popup with light-on-dark text matching this app's dark-first baseline, instead of a mismatched white popup with inherited light text — but `color-scheme` also governs every *other* native UI Chrome renders within that element's box, notably the page's own scrollbar when the element is (or contains) the scrolling container, so left unscoped it also darkened the Updates page's scrollbar in light theme. `frontend/themes/light/theme.css` now resets `color-scheme: light` on the same three selectors.
- **Plugins: a panel plugin's frontend files are now served and injected.** A plugin manifest gains a `[frontend]` table (`scripts` / `styles`, relative paths that must exist); a `panel` plugin must declare at least one script. At serve time the dashboard HTML gets a `<script>` / `<link>` for each loaded panel plugin (at a new `<!-- meshpoint:plugin-panels -->` marker right before `app.js`), so the plugin's `window.registerListenerPanel(...)` runs before the Listener page is built. The files are served by a scoped `/plugins/apps/<id>/<path>` route — **only** the exact files the manifest declared, from either the built-in or the community tier, with no directory traversal and nothing else in the folder exposed (not a blanket static mount). Still nothing ships a plugin — end-to-end with B5.
- **Plugins: app plugins now load at startup, from two locations.** `create_app` calls a new `src/plugins/loader.py` which discovers plugins from `src/plugins/apps/<id>/` (built-in, ships in the repo) and `plugins/apps/<id>/` (community drop-ins) — built-ins first, a built-in id winning any collision, mirroring the `frontend/themes` vs `plugins/themes` split. Each is imported (its `backend/__init__.py` → `register(reg)`) against a `PluginRegistry` facade over the route + listener registries (`reg.add_router(...)` / `reg.add_listener(...)`, checked against the manifest's `provides`). **Built-ins load unless `plugins.<id>.enabled: false`; community plugins are opt-in (`enabled: true`)** — an in-process plugin runs with the service's privileges. A plugin that fails to import or register is logged and skipped without stopping the app. New `plugins` config namespace (`plugins.<id>` is opaque — the plugin owns its own sub-schema); see `docs/CONFIGURATION.md`. Frontend assets and the deps/`setup.sh` step come next; nothing ships a plugin yet.
- **Internal: `plugin.toml` schema + a manifest parser for `plugins/apps/<name>/`.** `src/plugins/manifest.py` (stdlib `tomllib`, no FastAPI) parses and validates an app-plugin manifest — `name` (must match the folder), `version`, `meshpoint_api` (rejected if it targets a newer Meshpoint than `PLUGIN_API_VERSION`), `provides` (subset of listener/routes/panel/config), optional `[deps]` (`apt` list + `setup` script that must exist) and `[meta]` — and `discover_plugins()` enumerates the folders, skipping any with a bad manifest. Nothing loads plugins yet; this is just the schema + reader (first slice of the plugin manifest work).
- **Internal: the Listener page's sub-tabs are a data list + a frontend plugin seam.** `listener_panel.js` used to hand-wire each non-radio tab (DAB+, P2000, Pagers, POCSAG, RTL433, ACARS, ADS-B, DAB+ Config) in five places — constructor, `hide()`, tab-show, tab-switch, and the mount markup. That's now one `_subPanels` list looped over everywhere, and a new `frontend/js/listener_panel_registry.js` exposes `window.registerListenerPanel({tab, label, make})` so a plugin script can add its own listener tab (its `make()` returns any panel with `mount`/`show`/`hide`). No visible change; the frontend counterpart of the router and listener registries.
- **Internal: the 8 RTL-SDR listeners are built and torn down through a registry.** `lifespan` used to construct each listener (FM, P2000, Pagers, POCSAG, RTL433, DAB+, ADS-B, ACARS) and its route wiring by hand, then stop them one `if … is not None` block at a time. That's now a greppable `_BUILTIN_LISTENERS` list driven by `src/api/listener_registry.py` — one `start_all()` at startup, one `stop_all()` at shutdown (a listener that errors on stop no longer aborts the rest of shutdown). A plugin under `plugins/apps/<name>/` adds its own listener via `register_listener(...)`. No behaviour change; second plugin seam after the router registry.
- **Internal: `create_app`'s router wiring is now a data list + a plugin seam.** The 60 hand-written `app.include_router(...)` calls became a single `_BUILTIN_ROUTERS` table (each entry a `(router, public)` pair) driven by one loop, and a new `src/api/route_registry.py` lets out-of-core code under `plugins/apps/<name>/` add its own routers via `register_router(router, public=False)` — merged in after the built-ins with the same `Depends(require_auth)` gate. No behaviour change; first step of the plugin app architecture (`memory/plugin-architecture-review.md`).
- **New: ACARS tab (aircraft VHF datalink).** RTL-SDR → ACARS decodes ACARS messages off the shared dongle — same start/stop/clear + live message log as the RTL433 and Pager tabs. Wraps `acarsdec` (`--output json`), listening on the European channels 131.525 / 131.725 / 131.800 / 131.825 MHz; each row shows the flight/tail, message label and text. **ADS-C position contracts** (built with libacars) collapse to a one-line summary — position, altitude, accuracy — with the coordinate linked to OpenStreetMap and the full decode behind a "details" toggle; **plain-text `POS` reports** get their lat/lon lifted out and linked the same way. Airline telemetry (label H1) stays raw — it's carrier-proprietary. Shares the RTL-SDR dongle with the FM / Pager / RTL433 / DAB+ / ADS-B listeners (one active at a time). `scripts/install.sh`'s RTL-SDR section now also builds `f00b4r0/acarsdec` + `szpajder/libacars` from source (opt-in with the rest).
- **Fixed: the dashboard node map's "Topology Links" overlay drew nothing.** It called `/api/analytics/topology`, an old NEIGHBORINFO-only endpoint that returns nothing on modern Meshtastic firmware (and 404s on some builds). It now uses `/api/topology/graph` — the same traceroute + direct-hear + MeshCore-neighbour graph the Topology tab draws — with edges coloured by kind (route / direct / neighbour) and RSSI/SNR in the tooltip. Lines still only appear between two nodes that both have a position.
- **Dashboard node map: a basemap light/dark button.** Next to *Center on home*, a sun/moon toggle flips the map tiles between the dark-inverted look and native OpenStreetMap colours, independent of the dashboard theme and persisted per browser. First use is seeded from the theme so nothing visibly changes; after that it's a manual choice (handy for reading roads/water on a dark dashboard theme). The Topology and ADS-B maps still follow the theme.
- **Dashboard node map: per-protocol layer filter + a "show every marker" toggle.** The layers control (the stack icon, top-right of the map) now lists each protocol that has nodes on the map — Meshtastic, MeshCore, and any other that reports a position — as its own checkbox, so you can hide a protocol's markers without touching the rest. The list is data-driven (a new protocol just appears) and the choice persists per browser. A new button in the panel header (next to *Center on home*) flips the whole map between clustered and flat — every marker shown individually regardless of zoom — also persisted. Markers move in and out of the single cluster group live, so counts stay correct and there's no rebuild flash on a filter toggle.
- **LoRaWAN: the concentrator now recognizes Join-Accept frames** instead of silently dropping them — first step toward real FRMPayload decrypt (deriving AppSKey from a captured Join-Accept via NwkKey, work in progress). Shows up as a new "JoinAccept" badge on the LoRaWAN page's live table, best-effort tagged with whichever Join-Request's DevEUI was seen in the previous 10 seconds. Still shown undecrypted — no key store exists yet.
- **Fixed: the EU868 channel plan had no way to actually receive a Join-Accept even if the code above needed one** — 869.525 MHz (where TTN's RX2 downlink lands) was covered only by the Meshtastic service channel, hardcoded to SF11, while TTN's default RX2 uses SF9. A previously-disabled multi-SF channel now covers SF7-12 at that same frequency, alongside Meshtastic's channel, without disturbing it.
- **Fixed: a packet on that same 869.525 MHz frequency could get misrouted to the Meshtastic decoder instead of LoRaWAN** now that two different channels share it — routing now also checks bandwidth (Meshtastic's channel is 250 kHz; the new LoRaWAN one is 125 kHz), not frequency alone.
- **Fixed the real reason no LoRaWAN downlink (Join-Accept included) ever reached the decoder at all: the concentrator was silently dropping every one of them.** A NO_CRC filter added in v0.7.3 for Meshtastic noise-floor phantom packets was dropping *all* NO_CRC packets regardless of channel — but LoRaWAN downlinks are *always* NO_CRC by spec (the LoRaWAN PHY only puts a CRC on uplinks, never downlinks), so every real downlink looked identical to noise and got discarded before ever reaching a decoder. Confirmed live: a real Join-Accept was proven to physically arrive (`RX NO_CRC ... size=33`, matching the captured frame exactly) but never got further, explaining an empty LoRaWAN table despite a real device rejoining successfully. Now only Meshtastic's own channel and FSK/pager traffic still drop NO_CRC (still genuinely noise there) — LoRaWAN channels pass it through instead.
- **New: LoRaWAN payload decrypt.** Configure a device's OTAA root keys (AppKey/NwkKey from TTN Console) under a new `lorawan.devices` config section (or `GET`/`PUT /api/config/lorawan`), and meshpoint now decrypts that device's Join-Accept live (deriving its session AppSKey per the LoRaWAN 1.1 spec) and its subsequent uplinks' FRMPayload — shown as `decrypted: true` with real fields instead of "No app session keys". Also supports an optional per-device `payload_fields` list — a declarative, non-code field spec (type/offset/scale) for pulling real application values (e.g. a temperature reading) out of the decrypted bytes, shown directly in the packet's JSON. Live-verified end to end against a real device: a real captured Join-Accept decrypted correctly, its derived AppSKey correctly decrypted a real uplink, and a configured `int16_be`/`scale: 0.01` field correctly read back the device's own 36.7°C sensor value.
- **Fixed: a newly-added `lorawan:` config section was silently ignored** ("unknown config key") even though the dataclass field existed — the YAML loader keeps a second, separate list of recognized top-level sections that has to be updated too, a known recurring miss in this codebase (same class of bug already guarded against for `fan`/`led`/`button`). Now covered by its own regression test.
- **Fixed: the Topology tab's Map mode and the Aircraft (ADS-B) map still showed CARTO's watermarked tiles.** The earlier local-map-tiles fix (#126) only swapped the main Dashboard map's basemap — `topology_tab.js` and `adsb_map_modal.js` each had their own separate `L.tileLayer` call still pointed at `basemaps.cartocdn.com/dark_all`, which now returns an "API KEY REQUIRED" watermark for anonymous requests. Both now use the same OSM raster + dark-invert CSS filter the Dashboard map already uses (`frontend/css/topology.css`, `frontend/css/listener.css`), so every Leaflet map in the app shares one basemap style with no CARTO dependency left anywhere.
- **Themes are now a drop-in folder.** Each theme lives in `frontend/themes/<id>/` as a `theme.json` (label, sort order, icon) plus a `theme.css`; a new `GET /api/themes` endpoint scans them and the dashboard's theme picker (topbar toggle + command palette) builds its list from that instead of a hardcoded array. Adding a theme is now "drop a folder and restart" — no JS/Python edit. The three existing themes (`dark`, `high-contrast`, `sunlight`) moved into folders unchanged; `dark` stays the built-in baseline (its palette is still on `:root` in `dashboard.css`, injected synchronously so nothing flashes). First slice of the plugin-architecture work in `memory/plugin-architecture-review.md`.
- **Six new themes:** `light` (the first light-polarity theme), `amber-mono` and `green-crt` (amber / green phosphor terminal), plus community palettes `nord`, `solarized-dark` and `gruvbox-dark` — each is just a `theme.json` + `theme.css`, no code change.
- **Community theme pack:** eight more popular dark palettes ship in `plugins/themes/` — `dracula`, `catppuccin-mocha`, `rose-pine`, `everforest-dark`, `one-dark`, `kanagawa`, `github-dark`, `ayu-mirage` (own CSS, palette values only, each credited to its author).
- **`colorblind-safe` theme:** a neutral high-contrast dark theme whose six accent colours come from the Okabe & Ito Color Universal Design palette, so status/accent hues stay distinguishable under deuteranopia, protanopia and tritanopia. (The charts already use a colour-blind-safe categorical scale in every theme; `high-contrast` remains the pick for low vision.) 18 themes total in the picker.
- **Themes now load from two places.** Built-ins stay in `frontend/themes/` (`dark`, `light`, `high-contrast`, `sunlight`); extra / community themes drop into a new top-level `plugins/themes/<id>/` — the first concrete use of a `plugins/` directory (`memory/plugin-architecture-review.md`). Both are scanned into one picker list, **built-ins always sorted ahead of plugin themes** — the Settings → Themes selectors show them under `Built-in` / `Community` `<optgroup>`s. `order` is a built-in-only curation number; plugin themes drop it and sort alphabetically by a normalised label (a leading `-`/space can't game the order). A built-in id always wins an id collision and a plugin folder can't claim `dark`. Plugin theme CSS is served from a dedicated `/plugins/themes/<id>/theme.css` mount. `theme.json` gains optional `author` / `homepage` / `description` fields, surfaced in the theme builder and filled in by its download. New `dashboard.plugins_dir` config key (default `plugins`). `solarized-dark` / `nord` / `gruvbox-dark` / `amber-mono` / `green-crt` ship in `plugins/themes/` as the starter set.
- **Default theme is now a server setting.** `dashboard.theme` in `local.yaml` (Settings → Themes → *Default theme*, admin-only) sets what a browser sees when it hasn't picked one via the topbar toggle. The server stamps `data-theme` onto `<html>` at serve time so it paints with no flash; a per-browser choice in `localStorage` still overrides it locally.
- **Settings → Themes sub-page with a live theme builder.** Themes get their own settings tab: the default-theme picker moved here out of Settings → System, and alongside it a builder lets you start from any installed theme, tweak its palette (Base / Accents / Sidebar / Surfaces) with colour + opacity inputs, and preview the change on the whole dashboard as you type — charts and terminal follow via `meshpoint:themechange`. "Download theme.css" writes a self-contained file — every core token that differs from the dark baseline, plus the Messages-panel and Terminal chrome (`--msg-*` / `--term-*`) that the base theme already overrides, with an opt-in checkbox to also emit the remaining ones as a commented-out scaffold to hand-tune — plus a matching `theme.json`. Leaving the page reverts the preview.
- **Theme builder: "Save to device" + an "Installed themes" manager.** The builder can now write a theme straight into `plugins/themes/<id>/` on the box (admin-only, audited as `theme.save`) — no restart, reload the dashboard and it's in the picker. Re-saving the same name asks before overwriting. A new **Installed themes** list on the Settings → Themes page shows every theme (built-in / community badge) with a Delete button on the community ones (`theme.delete`, audited). Guards: `theme.css` can't use `@import` (a remote import would leak every visitor's IP), 64 KiB cap, and a built-in id (`dark`, `light`, …) can't be created, overwritten, or deleted through the API. Download still works for sharing / pull requests.
- **Frontend colour tokenization (enables the light theme).** A full pass over ~30 stylesheets replaced hardcoded colour literals with palette tokens: ~200 near-white `color:` values → `--text-*`; ~110 faint white-tint fills/borders → new `--overlay-weak/med/strong` + `--hairline`; ~55 nested "sunken" sub-panels (`rgba(0,0,0,~0.2)`, which turned muddy grey on a light card) → `--sunken`; ~70 dark panel / dropdown / inset / scrim fills → `--bg-inset` / `--bg-popover` / `--scrim`; plus `--brand-amber` (previously undefined) and `--card-bg` / `--border-subtle` / `--surface-1` aliases. Every token keeps its existing dark value in `:root`, so the dark / green-crt / amber-mono themes render unchanged; the `light` theme redefines them for light polarity. Maps drop their dark-invert filter (native light OSM tiles), ADS-B plane markers go dark, and the xterm terminal gets a light ANSI palette. A new `meshpoint:themechange` event drives everything that renders outside CSS: `js/chart_theme.js` pushes the live palette into `Chart.defaults`, gives every chart a colour-blind-safe categorical data palette (`ChartTheme.series` / `.categorical`, with semantic series like battery / temp / RSSI tracking `--accent-*`), and repaints every chart (node metrics, thermals, Stats donut/bars, RF histogram, repeater trends); the hand-drawn spectrum and topology canvases re-read tokens and redraw. Switching theme now re-colours an open dashboard end to end with no reload.
- **Topbar theme button: hold for a picker.** A quick click/tap still cycles themes as before; holding the button (~450ms, mouse or touch) instead opens a small popover listing every discovered theme, current one highlighted, so switching from theme 1 of 18 to theme 17 no longer means 16 clicks. Click a theme in the list to jump straight to it. Closes on selection, an outside click, or Escape.
- **Fixed: the theme builder's "Start from" kept its old selection after you switched themes elsewhere.** Leave the builder, change the theme from the topbar, come back — the builder now re-bases on whatever theme is on screen, so a preview edit isn't suddenly relative to a theme you left behind. In-progress swatch edits are kept (it only re-bases when there's nothing unsaved).
- **Theme icons: a real glyph set instead of nine identical palettes.** The topbar theme button's icons moved into a shared `frontend/js/theme_glyphs.js` (used by the button, its hold-to-open picker, and the new icon column in the **Installed themes** list) and gained nine glyphs — `snowflake` `leaf` `flower` `wave` `droplet` `sparkles` `atom` `mountain` `eye` — so the community pack gets distinctive icons (Nord, Kanagawa, Catppuccin, Dracula, One Dark, Colour-blind safe, Everforest/Gruvbox, Rosé Pine, Ayu Mirage). The icon still describes the *theme*; the Built-in / Community / Custom badge describes where it came from.
- **Fixed: the Installed themes manager could delete or overwrite the community theme pack and other shipped `plugins/themes/` themes, not just your own saves.** Both sat as identical sibling folders with no way to tell them apart. Shipped/example theme manifests now carry `"locked": true`; the save and delete endpoints refuse to touch a locked folder, and the manager splits the old "Community" badge into **Community** (shipped, no Delete button) vs. **Custom** (yours, deletable) so only what you actually built is removable.
- **DAB+ is now a plugin — the last of the RTL-SDR Listener tabs to be extracted, so Radio is the only one left built into core.** **Behaviour change:** the DAB+ listener (welle-cli subprocess + MP3 stream proxy), its `/api/dab/*` routes, and both dashboard tabs (**DAB+** and **DAB+ Config**) moved out of core into `plugins/apps/dab/` — same shape as the ACARS/RTL433/ADS-B/P2000/POCSAG/Pagers extractions before it. `scripts/dab_channel_scan.py` also moved into the plugin folder (`plugins/apps/dab/dab_channel_scan.py`) for full self-containment, including the Terminal tab's three DAB+ scan quick-commands which now point at the new path. **If you use DAB+:** run `plugins/apps/dab/setup.sh` (once, apt-installs `welle.io` — a no-op if it's already installed) and add `plugins:` / `  dab:` / `    enabled: true` to `local.yaml`, then restart. Previously DAB+ was always on with no config gate; it is now off by default like every other plugin. `scripts/install.sh` no longer apt-installs `welle.io` (its RTL-SDR section is down to 2 sub-tools — rtl-sdr lib and redsea — renumbered accordingly, along with every downstream section number and cross-reference in the file).
- **Plugins: a new `"hook"` capability lets a plugin inject content into another plugin's already-rendered page, instead of owning a page/tab of its own.** `"panel"` (a Listener sub-tab) and `"sidebar"` (a whole top-level page) both give a plugin its own space; `"hook"` attaches into a host's space instead — `plugin.toml` gets a `[hook]` table naming the target host by its `[sidebar].route`, and the plugin's frontend calls `window.registerPageHook({ host, make })` (`make()` returns the familiar `mount`/`show`/`hide` shape). A new `frontend/sidebar/page_hook_registry.js` is the seam: every plugin's script runs before `app.js`, so a hook's registration has always landed before any host looks up what's registered for it. A host page opts in by calling `window.mountPageHooks(hostId, containerEl)` once from its own `mount()` — costs nothing when no hook targets it. New reference pair demonstrates the whole thing end to end: **Hello World** (`plugins/apps/hello-world/`) is now also the reference *host* (only adds its hook-content container when something's actually registered, so it renders identically to before for anyone without a hook plugin installed) and **Hello World Hook** (`plugins/apps/hello-world-hook/`) is the reference *hook*, injecting a small message into Hello World's page. Full guide: `docs/PLUGINS.md`.
- **New RTL-SDR plugin: a staging ground for a future RTL-SDR host page, with DAB+ as the first real plugin proving the hook seam out.** `plugins/apps/rtlsdr/` is a `"sidebar"` plugin (own page, under Radio, `enabled: false` by default) that today just shows placeholder text and a hook mount point — `setup.sh` is a deliberate no-op. DAB+ gains `"hook"` alongside its existing capabilities and a small read-only status card (`plugins/apps/dab/frontend/dab_rtlsdr_hook.js`, one-shot `GET /api/dab/status` fetch, no polling) that renders on the RTL-SDR page when both plugins are enabled — DAB+'s own Listener-page tab is completely unchanged. The point: prove the `"hook"` seam works against a real, already-shipped plugin (not just Hello World Hook) before deciding whether to actually split the built-in Listener page's shell (tabbar, `#listener-panel` ownership) out of core the same way — not done yet, `scripts/install.sh`'s RTL-SDR section still does the real dongle/driver setup for every RTL-SDR plugin including Radio.
- **DAB+ moved off the Listener page entirely — the first RTL-SDR plugin to migrate onto the new RTL-SDR Plugins page.** **Behaviour change:** the test above worked, so this isn't a small status card anymore — DAB+'s `provides` drops `"panel"`, and both its player (`dab_panel.js`) and Config panel (`dab_config_panel.js`) now hook into `plugins/apps/rtlsdr/` directly (`window.registerPageHook`, not `window.registerListenerPanel`), stacked on that page. Moved wholesale rather than run in both places at once for a real reason: the player's `<audio>` element is looked up by a hardcoded id (`document.getElementById('dab-audio')`, not scoped to its own mounted root), so two live instances open simultaneously would have fought over playback. The tiny status-card hook file from the previous entry (`dab_rtlsdr_hook.js`) is deleted, superseded by the real thing. **If you use DAB+:** also enable `plugins.rtlsdr.enabled: true` — DAB+ has nothing left to show on the Listener page at all now, only on Radio → RTL-SDR Plugins. `window.dabPanel` (the sidebar mini-player's hook into DAB+) is now set by the hook's own `make()` instead of the Listener page's shell, so the mini-player is unaffected either way.
- **Fixed: two RTL-SDR Plugins page bugs surfaced immediately by DAB+ actually using the `"hook"` seam for real (the previous single-hook test never exercised either path).** (1) `window.mountPageHooks()` handed every hook the SAME container element directly, and a panel's `mount(el)` typically does `el.innerHTML = ...` — so DAB+'s Config panel, mounting second, silently wiped out the player's content instead of appearing below it. Now each hook gets its own wrapper `<div>` under the container. (2) Nothing ever called a mounted hook's `show()` — fine for Hello World Hook (static content), but DAB+'s Config panel loads its channel list from `show()`, and the player's own status polling starts there too, so both silently did nothing (Config stuck on "Loading…" forever). `plugins/apps/rtlsdr/frontend/rtlsdr_panel.js` now keeps the panels `mountPageHooks()` returns and propagates its own `show()`/`hide()` (called by the router on navigation) into each of them. `docs/PLUGINS.md`'s hook-authoring guide covers both fixes for anyone else writing a host page.
- **`"hook"` plugins on the same page now get an automatic tabbar instead of stacking indefinitely.** With the two bugs above fixed, DAB+'s player and Config panel both rendered correctly on the RTL-SDR Plugins page — but one long scrolling stack, not the switchable tabs they had on the built-in Listener page, and every future plugin migrating the same way would only make that stack longer. `registerPageHook({ host, label, make })` gains an optional `label`; `window.mountPageHooks()` now builds a small tabbar (same visual style as the Listener page's own) whenever more than one hook targets a host, keeping only the active tab's panel visible and receiving `show()`/`hide()` — a single hook (e.g. Hello World Hook) still renders directly with no tab chrome, unaffected. DAB+'s two hooks are labeled "DAB+" and "DAB+ Config" to match their old tab names exactly.
- **P2000, Pagers, POCSAG, RTL433, ACARS and ADS-B all migrated off the built-in Listener page onto the RTL-SDR Plugins page, following DAB+.** **Behaviour change:** with the hook mechanism proven on DAB+ (two hooks, real bugs found and fixed), the remaining six RTL-SDR plugins moved the same way — each drops `"panel"` from `provides`, adds `"hook"` with `host = "rtlsdr"`, and swaps its `window.registerListenerPanel(...)` call for `window.registerPageHook(...)`, keeping its `label` matching its old tab name exactly. All six are single-hook (no tab-pairing decisions like DAB+ needed), and the five that share the core `window.PagerPanel` component (Pagers/POCSAG/P2000/RTL433/ACARS) needed no other changes — confirmed `PagerPanel` has no hardcoded element ids that could collide the way DAB+'s `<audio>` element did. ADS-B (`AdsbPanel` + its map/flight-detail modals) checked the same way and also needed nothing extra — both modals are singletons appending straight to `document.body`, independent of wherever `AdsbPanel` itself is mounted. **Radio is now the only tab left on the built-in Listener page.** **If you use any of these plugins:** also enable `plugins.rtlsdr.enabled: true` — none of them have anywhere to render without it now. `frontend/js/listener_panel_registry.js` (the now-unused `window.registerListenerPanel` seam) is kept rather than deleted, since Radio itself is expected to migrate here too eventually.
- **Radio is now a plugin too — the last RTL-SDR tab to migrate, so the built-in Listener page is gone entirely and nothing RTL-SDR-related is built into core anymore.** **Behaviour change:** Radio's listener (`src/audio/rtl_listener.py` → `plugins/apps/radio/backend/listener.py`), its `/api/listener/*` routes (prefix kept unchanged — renaming to `/api/radio` was considered and rejected, to avoid touching the sidebar mini-player, telemetry rail, `<audio>` stream URL, and every doc mentioning it for a purely cosmetic win) and its dashboard tab (`RadioPanel`, converted from a page-owning `ListenerPanel` to a hook-mounted panel — every internal DOM lookup switched from `document.getElementById`/`document.querySelector` to `this._root.querySelector(...)`, since a hooked panel no longer owns the whole document) all moved out of core into `plugins/apps/radio/`, hooking into the RTL-SDR page exactly like the six plugins before it. Every original feature came along unchanged: the VU meter, Digital/Analogue skin switch, tuner, presets, and RDS (via `redsea`, now built by the plugin's own `setup.sh` instead of `scripts/install.sh`). **If you use Radio:** run `plugins/apps/rtlsdr/setup.sh` and `plugins/apps/radio/setup.sh` (or `sudo meshpoint plugin setup rtlsdr` / `radio`), and add `plugins:` / `  rtlsdr:` / `    enabled: true` / `  radio:` / `    enabled: true` to `local.yaml`, then restart. Previously Radio was always on with no config gate; it is now off by default like every other plugin. The built-in Listener page (`frontend/js/listener_panel.js`, `frontend/js/listener_panel_registry.js`, its `<section>` and sidebar `<li>` in `index.html`) is deleted entirely, along with `frontend/sidebar/listener_badge.js` — the sidebar indicator showing which RTL-SDR listener held the dongle. That's a real, acknowledged feature loss with no replacement yet (no general "badge on a plugin sidebar link" infrastructure exists); a future fix could extend `sidebar_plugin_registry.js`'s link-building with an optional badge slot. `scripts/install.sh`'s old RTL-SDR section (librtlsdr build + kernel DVB blacklist, plus the nested redsea build) is deleted and its work moved into `plugins/apps/rtlsdr/setup.sh` and `plugins/apps/radio/setup.sh` respectively; the installer's remaining sections renumber down by two (was 8-24, now 6-22).
- **New `usb` sidebar icon, reused from the deleted built-in Listener page's own glyph.** The RTL-SDR Plugins page's sidebar link previously used the generic default `plug` icon; now that the built-in Listener page's own USB-dongle sidebar item is gone, its glyph moved to `plugins/apps/rtlsdr/plugin.toml`'s `icon = "usb"` instead of being lost. Required a small extension to the curated icon system (`KNOWN_SIDEBAR_ICONS` in `src/plugins/manifest.py`, `_ICON_PATHS` in `sidebar_plugin_registry.js`): a new per-icon `_ICON_VIEWBOX` override, since this glyph uses a much larger native coordinate space and a direct `fill="currentColor"` path rather than every other icon's shared stroke-based `0 0 24 24` rendering.
- **The RTL-SDR sidebar item's "in use by" pill is back, now plugin-agnostic.** Deleted along with the built-in Listener page above since it polled that page's own `/api/listener/status` endpoint specifically; replaced with a small core-owned `GET /api/sdr/status` route (`src/api/routes/sdr_status_routes.py`) that reads `src/audio/sdr_registry.py`'s shared dongle-owner state directly, so the badge works no matter which RTL-SDR plugins happen to be installed or enabled -- unlike piggybacking on any one plugin's own status route, which might not exist at all. New `frontend/sidebar/sdr_status_badge.js` polls it every 5s and shows a green "● Radio" / "● RTL433" / etc. pill next to **RTL-SDR** in the sidebar, exactly like before. Also gave every plugin sidebar page (not just RTL-SDR) a `data-badge-for` slot in `sidebar_plugin_registry.js`'s link-building, so a future plugin badge doesn't need its own one-off markup change.
- **Fixed: the RTL-SDR page still showed its "Enable RTL-SDR plugins to see their content here" placeholder text even with a plugin tab actively open.** `plugins/apps/rtlsdr/frontend/rtlsdr_panel.js`'s `mount()` always rendered that paragraph regardless of whether any hooks were present; it's now shown only as a genuine empty state (reworded, since the built-in Listener page it referenced no longer exists) when zero RTL-SDR plugins are enabled.
- **Repeater-reconnect fix: a MeshCore repeater dropped from the companion's roster by a hardware reset is now re-added automatically, instead of waiting for its own next RF advertisement (which can be hours away).** Not a regression fix -- a genuinely new capability, closing a gap flagged and scoped back on 2026-08-10 but deliberately not built until now. A companion reset (the DTR-pulse recovery in `meshcore_usb_source.py`) wipes its local contact roster entirely; `repeater_poller.py`'s existing 3-attempt retry could keep failing with "contact not in companion roster" for a full stretch after any reset if the repeater's own advert interval hasn't come around yet. `meshcore_tx_client.py`'s `poll_repeater()` now returns the full raw roster record (public_key, type, flags, out_path/out_path_len/out_path_hash_mode, adv_name, last_advert, adv_lat/lon) whenever it finds the repeater in the roster, regardless of whether the rest of that poll succeeds; `RepeaterPoller` caches it per repeater (persisted to a new `data/repeater_contacts.json`, same pattern as its existing `repeater_status.json`) and, on a poll failing specifically with "contact not in companion roster," calls a new `MeshCoreTxClient.add_contact()` (wrapping the `meshcore` library's `commands.add_contact`/`update_contact`) to re-inject the cached record and retries immediately within the same attempt budget, rather than waiting out the normal retry/backoff or the next scheduled poll round. A stale cached routing path that no longer resolves is caught the same way any other poll failure already is -- `poll_repeater()`'s existing `reset_path()` call in its `finally` block. 5 new tests for `add_contact()`, 5 for the cache-and-reinject flow in `_poll_one()`, 2 confirming `poll_repeater()`'s new `"contact"` field -- 59/59 pass (up from 47).
- **Plugin dependencies are now enforced: a "hook" plugin can't be enabled ahead of the host it hooks into, and disabling a host cascades to its dependents.** Previously a hook plugin (e.g. Radio, DAB+, ACARS -- anything with `[hook] host = "..."` in `plugin.toml`) could be enabled with its host plugin off, silently loading with nowhere to render. `PUT /api/plugins/{id}` (`src/api/routes/plugin_routes.py`) now refuses to enable a hook plugin unless its host -- resolved by matching `[hook].host` against every other plugin's own `[sidebar].route`, not just its id -- is currently enabled (400, with a message naming the missing/disabled host), and disabling a plugin automatically disables every currently-enabled plugin that hooks into it, directly or transitively, reported back as a new `also_disabled` list rather than as a silent side effect. `GET /api/plugins` gains a `dependency` field per plugin (`host_route`/`host_id`/`host_enabled`) so the Settings → Plugins page can grey out a not-yet-enableable toggle (with a tooltip naming the host) before anyone tries, show a "Depends on: X (not enabled)" note on the card itself, and surface the cascade message inline after a host gets turned off. 20 tests in `tests/test_plugin_routes.py` (up from 12), including a synthetic transitive case (a hook that is itself a host for another hook) even though nothing shipped uses that shape today.
- **Settings → Plugins: hook plugins now group under their host (host row first), and a new filter box finds a plugin by name, description, or seam.** Previously every plugin listed in one flat alphabetical block, scattering a host from the plugins that hook into it purely by name coincidence -- `rtlsdr` (8 dependents) sorted dead last, after every one of them. `plugins_panel_controller.js`'s new `_groupedPlugins()` walks each plugin's `dependency` chain to its root host and reorders the list host-first per group (stable overall -- group order follows whichever member appears first in the API's own alphabetical order, so the page doesn't reshuffle as plugins are added); a hook's row gets a small "↳" indent and its host row a slightly stronger top rule so the cluster reads visually, not just by position. A new search box (top-right of the page, `plugins-panel__search`) filters the same list live as you type against id/description/`provides` -- typing "hook" surfaces every hook plugin at once, for instance.
- **Settings → Plugins: a host's dependents now fold/unfold on click instead of always listing all of them.** With grouping in place (above), `rtlsdr`'s group alone is 8 of the 11 shipped plugins -- shown open by default, that's most of the page. Clicking a host's name (or its new chevron) now folds its group shut, showing just a "▸ rtlsdr (8)" summary row; clicking again unfolds it. Every group starts folded the first time it's seen, then remembers whatever an admin does with it for the rest of that page session (`_seenGroupRoots` vs. `_collapsedGroups` in `plugins_panel_controller.js`, so a `refresh()` after some unrelated toggle doesn't stomp back over a group just expanded). Fold state is ignored entirely while the filter box has text in it -- a match is never hidden behind a collapsed group, and a host is still shown as context above any of its members that matched even when the host's own text didn't.
- **Fixed: an unrecognized protocol's packets could silently get decoded as if they were MeshCore's.** `_update_node`/`_store_telemetry` in `src/coordinator.py` explicitly skipped LoRaWAN (and DAPNET) but then fell through an *implicit* `if MESHTASTIC: meshtastic_decoder else: meshcore_decoder` -- meaning any protocol that was neither of those two (a future plugin-registered one) got silently run through `meshcore_decoder.extract_node_update()`/`extract_telemetry()` as if it were MeshCore-shaped, instead of being skipped cleanly. Both now use an explicit three-way check (Meshtastic / MeshCore / else-skip, with LoRaWAN's own node-count-bump folded into the skip branch) -- no behaviour change for Meshtastic/MeshCore/LoRaWAN, but closes a latent trap the DAPNET extraction below would otherwise have walked straight into.
- **DAPNET/POCSAG is now a plugin, and two new plugin capabilities (`"capture"` and `"protocol"`) exist because of it.** **Behaviour change, config migration required:** DAPNET was the only capture source left wired directly into the core packet pipeline (`CaptureCoordinator`/`PipelineCoordinator`), same tier as Meshtastic/MeshCore/LoRaWAN -- extracting it meant building the real seam a non-RTL-SDR, protocol-owning plugin needs, not just moving files. `Protocol`/`PacketType` are no longer fully closed enums: `src/models/packet.py` gains `OpenProtocol`/`OpenPacketType` (plain-string subclasses that expose `.value`, so they behave identically to a real enum member at every existing `packet.protocol.value` call site) and `.parse()` classmethods that fall back to them for a value the closed enum doesn't recognize. `src/api/capture_source_registry.py` (`add_capture_source`) lets a plugin register a `CaptureSource` that joins the pipeline unconditionally at boot; `src/api/protocol_registry.py` (`add_protocol`) lets a plugin own decode + post-decode classification (`"ignore"`/`"blacklist"` tiers) for a protocol identity it introduces, matched by a capture-source name prefix. `plugins/apps/dapnet/` now owns everything DAPNET: the serial listener, decoder, capcode-filter/device-list state, all `/api/dapnet/*` + `/api/config/dapnet/*` + `/api/pocsag/firmware/*` routes, and its own page (Recent Pages / Capcodes / Send / a new **Settings** tab replacing the old Configuration → POCSAG page). The companion firmware sketch also moved, from `extra/pocsag_companion/` into `plugins/apps/dapnet/pocsag_companion/` -- it's DAPNET-specific hardware, not a generic `extra/` asset. A status card at the top of the plugin's own page shows connected/board/callsign/frequency info (see the next entry for its topbar chip too). **If you use DAPNET:** move `capture.pocsag_serial` (device list) and the old top-level `dapnet:` block (`blacklist_capcodes`/`ignore_capcodes`/`status_poll_interval_s`) into one `plugins: / dapnet: / devices: / blacklist_capcodes: / ignore_capcodes: / status_poll_interval_s:` block by hand -- **no auto-migration** -- and add `enabled: true` under it, then restart. Skipping the device-list migration is safe (DAPNET keeps working off the old config, capcode filters just silently revert to this plugin's own defaults, `[200, 208, 216, 224]` / `[4512, 4520]` / `60`, until migrated) but don't add the SAME device to both `capture.pocsag_serial` and `plugins.dapnet.devices` at once -- that opens its USB serial port twice.
- **A plugin can now add its own topbar status chip, and DAPNET's is back.** New plugin capability `"topbar"`: `frontend/topbar/topbar_plugin_registry.js`'s `window.registerTopbarChip({ id, make })` lets a plugin's frontend script mount a persistent chip into a new `#topbar-plugin-chips` container, the same visual language (`.topbar-serial` classes) as the built-in Meshtastic/MeshCore/Serial/Pager/Reticulum chips -- `make()` returns `{ mount(rootEl), init()?, destroy()? }`, with `init()` the place to start your own status polling (mirroring `TopbarReticulumChip`'s existing self-poll shape, since a plugin chip has no shared `GET /api/config`-driven data source or enabled flag the way core's own chips do -- it's mounted unconditionally the moment the plugin loads, and owns its own visibility from there). No `[topbar]` TOML table needed -- a chip is fully custom-rendered -- but `[frontend].scripts` is still required, same as `panel`/`sidebar`/`hook`. `plugins/apps/dapnet/frontend/dapnet_topbar_chip.js` is the first real plugin to use it, restoring the callsign/frequency/board badge the plugin extraction above had dropped (self-polling the same `GET /api/dapnet/status` its page-level status card already used) -- both now shown side by side, same as Meshtastic/MeshCore having both a compact topbar chip and a detailed page.
- **Fixed: replying to a Reticulum conversation from the main Messages page failed with "Unknown protocol: reticulum," even though the Reticulum page's own Send tab worked fine.** The unified Messages panel lists Reticulum conversations alongside Meshtastic/MeshCore (all three share the `messages` table) and posts every reply through the one generic `POST /api/messages/send` route -- but that route forwards straight into `TxService.send_text()`, which has only ever known `"meshtastic"`/`"meshcore"` (see its own module docstring) and rejects anything else. Reticulum sending has always gone through a completely different object, `LxmfService.send_message()`, previously wired only into the dedicated `POST /api/reticulum/send` route the Send tab uses. `messages.py`'s send route now branches on `protocol == "reticulum"` and calls `LxmfService` directly instead of falling through to `TxService` -- `LxmfService.send_message()` already persists the sent row itself, so this branch returns before the generic `save_sent()` call further down to avoid double-saving it. 7 new tests (`tests/test_messages_reticulum_send.py`).
- **Fixed: Reticulum (and Pager) conversations in the main Messages page showed a wrong "MT" (Meshtastic) badge/avatar color.** `messaging_chat.js` and `messaging_contacts.js` both hardcoded conversation protocol badges as a binary `protocol === 'meshcore' ? 'MC' : 'MT'` -- correct for the two radio protocols this page was originally built for, but wrong for anything else sharing the same `messages` table. Now a small label map (`MT`/`MC`/`RT`/`PAGER`) with an uppercased-protocol-name fallback for anything unlisted, and the `--mt`/`--mc` color modifier classes are only applied on an actual match -- everything else keeps the badge/avatar/icon's own already-neutral default background (`frontend/css/messaging.css`'s `.msg-convo__proto-badge`/`.msg-contact__protocol` gained that neutral fallback `background` too, matching what `.msg-chat__protocol-badge`/`.msg-convo__icon`/`.msg-chat__avatar` already had) rather than being miscolored as Meshtastic.
- **Settings → Plugins now tells the truth about a plugin's system dependencies instead of nagging unconditionally.** Previously every plugin with a `setup.sh` showed the same "Requires: … run `sudo meshpoint plugin setup <id>`" hint forever — whether or not setup had ever been run — and a plugin that was enabled but silently degraded (Reticulum with `enabled: true` but no `lxmf` in the venv — its imports are guarded, so it loads and mounts routes but can't actually attach) looked identical to a healthy one. New optional `[deps] check = "check.sh"` manifest key: an unprivileged probe (exit 0 = deps satisfied, non-zero = setup needed, stdout = the reason). The loader runs each enabled plugin's check concurrently at boot (~15s cap, advisory only — a failing check never unloads the plugin), and the panel row shows a live verdict — **"Setup needed — {reason}"** or **"Dependencies installed"** — in place of the static hint, with a **Re-check** button on either state (`POST /api/plugins/{id}/check`) so running setup on the device clears the warning without a service restart. `meshpoint plugin list` shows the same verdict as a boot-time snapshot; the new `meshpoint plugin check [<id>]` re-runs the probes live — both from *inside* the service process as the `meshpoint` service account, so which shell you call the CLI from doesn't matter. Reticulum ships the first `check.sh` (probes for `lxmf` in the venv + an installed, enabled `rnsd.service`); every other plugin keeps today's behaviour until it adds one. `GET /api/plugins` gains `has_deps_check` / `deps_ok` / `deps_detail`; `CliApiClient` gains a `post()`.
- **Settings → Plugins: a "Run setup" button installs a plugin's system dependencies from the browser, with live output.** When a plugin's `[deps] check` says setup is needed (previous entry), the row now offers **Run setup** alongside Re-check: it streams `sudo bash plugins/apps/<id>/setup.sh` — the exact thing `sudo meshpoint plugin setup <id>` runs, same sudoers grant, admin-only and audited (`config.plugin_setup`) — into a modal as NDJSON lines (`POST /api/plugins/{id}/setup/stream`, consumed by the same `UpdateStreamClient` the firmware flashers use). One setup runs at a time (`_setup_lock`); 30-minute cap. When it exits 0 the endpoint re-probes `[deps] check` and hands the fresh verdict back, and the modal offers **Enable it** (`PUT /api/plugins/{id}`) and **Restart service** (the existing `restart_service` action) so a fresh plugin goes from "not installed" to "loaded" without leaving the page or SSHing in.
- **Every shipped plugin with a `setup.sh` now ships a `check.sh` too.** Following Reticulum (previous entries), `acars`, `adsb`, `dab`, `dapnet`, `p2000`, `pagers`, `pocsag`, `radio`, `rtl433` and `rtlsdr` each got a `[deps] check` probe that mirrors their `setup.sh`'s own idempotency check — `acarsdec` / `dump1090` / `welle-cli` / `multimon-ng` / `redsea` / `rtl_433` on `PATH`, `rtlsdr` also checks the kernel DVB-T blacklist file, `dapnet` checks `pyserial` imports (it has no build step, so it reports success with an `arduino-cli` note rather than nagging). So Settings → Plugins now shows a real **"Setup needed"** / **"Dependencies installed"** verdict for all of them, not just Reticulum, and a new `tests/test_plugin_manifest.py` case fails CI if a future `setup.sh` lands without a matching `check.sh`.
- **Settings → Plugins: a page-level "Re-check all deps" button.** Next to "Restart service" — runs every plugin's `[deps] check` probe in one request (`POST /api/plugins/check-all`, concurrent server-side via `asyncio.to_thread`), re-renders the whole list, and summarises in the status line ("Setup needed: acars, …" or "All N checked plugins have their dependencies installed"). Saves clicking each row's Re-check one at a time to find out what's missing.
- **Reticulum plugin: a "Pages" tab for editing your hosted NomadNet node's `.mu` files in the dashboard.** With `node_enabled` on, the Reticulum page grows a Pages tab (admin only) — a list of the Micron files under `node_pages_dir`, a raw-source editor, and a **live preview** rendered by the same parser the Browse tab uses. Save (`PUT /api/reticulum/nomad/pages/{name}`) writes the file and re-registers the node's request handlers, so a new or edited page is served immediately without a `systemctl restart meshpoint` — closing the "you have to SSH in to write `index.mu`" gap. A **Load sample** button drops in `sample-pages/index.mu`. Guardrails: `.mu`-only, top level of the pages dir only (no traversal), `info.mu`/`nodes.mu` refused (they're generated), 128 KB cap, and files are always written non-executable — executable "dynamic pages" stay an SSH-only thing on purpose. Delete / discard-changes / load-sample now use the dashboard's styled confirm modal instead of a raw `window.confirm` box. New `backend/node_pages.py` + `GET/PUT/DELETE /api/reticulum/nomad/pages[/{name}]` and `GET /api/reticulum/nomad/sample-page`. Also fixed the sample page's Contact block — `` `Foperator`` was eating "ope" as a (broken) colour code and rendering "rator :"; the labels now use `` `F888…`f`` correctly. New `plugins/apps/reticulum/sample-bbs-techinc/` — a worked example: a small read-only NomadNet "BBS" (splash + About / Meshpoint / Mesh / Links pages plus generated Events + SpaceAPI pages, cross-linked) carrying the real TechInc address and a "Contact us" block (IRC on OFTC, Matrix, e-mail, phone).
- **Reticulum plugin: a hosted node can show its hackerspace's SpaceAPI status.** New optional `node_spaceapi_url` (Settings tab → node hosting, or `local.yaml`). Set it and the node serves a generated **`/page/spacestate.mu`** (open/closed + address + IRC/email/list) and substitutes a **`{spacestate}`** token in any of your own `.mu` pages with a colour-coded `OPEN` / `CLOSED` / `unknown` word. The [SpaceAPI](https://spaceapi.io) endpoint is fetched once at startup and then **lazily — only when someone loads a page that needs the status**, never on a timer — cached 2 min (last-good kept on failure), the refresh kicked off the RNS request thread so the page itself is never blocked on the HTTP call. An unbrowsed node never touches the endpoint. Blank by default — non-hackerspace nodes never see it. `backend/spaceapi.py` normalises the SpaceAPI 0.13/13/14/15 field shuffles and de-obfuscates `a AT b DOT c` addresses.
- **Pages-tab editor gained a Micron formatting toolbar.** Bold / underline / italic, foreground **and** background colour (native picker → nearest 3-hex `` `Fxxx`f `` / `` `Bxxx`b ``), H1–H3, left / centre / right align, divider, link, an emoji picker, a box-drawing / symbols palette, the interactive-field trio (text field / checkbox / radio), and a **?** button opening a Micron cheat-sheet popover (with the “centre aligns per-line” gotcha spelled out). Each inserts the Micron code at the cursor, or wraps the selection where that's meaningful (`` `!selected`! ``); link / field / checkbox / radio prompt for a name or label. All client-side, no new endpoint. (The field widgets render but only submit to an executable NomadNet page — a form on the node's own static page is display-only.)
- **Reticulum plugin: the Browse tab's node picker now filters, and has favourites.** The `nomadnetwork.node` list runs to hundreds of entries — there's now a **Filter nodes…** box that matches name or hash live, and a **star** button that saves the current node to a per-browser favourites list (`localStorage`). Favourites render in their own optgroup at the top of the picker and stay selectable even after they age off the 300-entry recent list. The address bar (which already pre-fills with the current node's full `<hash>:/page/…` address) now honours the `:/page/x.mu` and `/page/x.mu` shortcuts against the node you're on — so you can edit just the path (e.g. to `:/page/info.mu`) and hit Go, even when nothing on the page links there — and it's widened so the whole address is visible. Long node names in the picker are capped at 46 chars (full name still filters + shows in the option tooltip) so a single 140-char name can't blow the native dropdown to full-screen width.
- **Reticulum topbar pill shows the RNode frequency when an RNode is connected.** Matches the Meshtastic / MeshCore / Pager chips (`<address> · 869.463 MHz`). A backbone-only node has no frequency, so it keeps showing the peer count there instead. The hover title always carries the peer count plus which interface is up. `GET /api/reticulum/status` gains a `radio` block (`rf` / `frequency_hz` / `backbone`).
- **Reticulum plugin: the hosted node's `/page/info.mu` gained Host and Mesh-activity sections.** On top of version/uptime/peer counts it now shows a **`>Host`** block — board model (`/proc/device-tree/model`), CPU temp, 1-min load, memory, free disk, all best-effort file reads (no `psutil`, all `None`-safe off-Pi) — and a **`>Mesh activity`** block: total + last-24 h packet counts and a per-protocol split. Aggregate only — deliberately **nothing node-level** (names, IDs, positions), since that page is served to anyone on the Reticulum network. New `backend/host_stats.py`; refresh interval dropped 300 s → 60 s. The **"Meshpoint on GitHub" link on `info.mu` and `index.mu` is now derived from this checkout's `git` origin** (`src.remote.repo_source`, already used by the updater) instead of a hardcoded URL — an upstream install links to `KMX415/meshpoint`, a fork links to itself, a tarball install falls back to `KMX415/meshpoint`. The generated `/page/index.mu` also swaps its one-line wordmark for the full figlet **MESHPOINT** banner (53 cols, left-aligned — Micron's `` `c `` centres each line on its own, which fragments multi-line art) and shows `Node : <name>` / `Address : <hash>` (the `nomadnetwork.node` hash a visitor pastes to browse it) instead of a bare name + "a Meshpoint node" subtitle.
- **Security fix: a restore archive could plant a file outside the restore tree via a symlink member (root code execution).** `validate_archive_path` only checked path/manifest rules against members where `.isfile()` was true, silently skipping symlinks, hardlinks, and device/FIFO entries — but that check gates the exact same archive `restore_finish.sh` later extracts for real, as root, with a plain `tar -xzf`. A crafted archive with a symlink member (e.g. `data/x` → `/etc/cron.d`) followed by a "regular" member at `data/x/payload` is the classic tar symlink attack: tar creates the link, then writes the payload straight through it — landing an attacker-controlled file at an arbitrary root-owned path (a cron drop directory being the obvious one). Now rejects the whole archive the moment any non-regular, non-directory member is found, before any other validation runs.
- **Fix: Reticulum Browser's inactive tabs were unreadable in light mode.** `.rb-tab` painted its background with `var(--bg-elevated, #1a1a1a)` but never set its own text colour — no theme actually defines `--bg-elevated`, so the tab background is *always* that near-black fallback, while the title text inherited the theme's normal (themed) colour. In dark mode that's light-on-dark by coincidence; in light mode it's dark-on-near-black, i.e. invisible. Same trap `reticulum.css`'s `.rt-pages__src` already documents — fixed the same way, with an explicit light-gray text colour on `.rb-tab` instead of inheriting the theme.
- **Internal: removed a stale `capture.rtl_sdr_page_enabled` key left behind in `config/default.yaml` after that field itself was deleted from `config.py` (above).** Harmless in practice — an unknown key is just dropped — but `src.config` logs a WARNING for it on every load, which tripped 5 `assertNoLogs`-based config-loader tests in CI. No behaviour change.
- **Settings → System gains a "Landing page" picker — choose which page loads with no hash in the URL.** Previously hardcoded to the built-in Dashboard, even though the "top" sidebar tier (the Dashboard's own, above "Networks") can now hold more than one page — the bundled Reticulum Dashboard plugin also sits there. New **`dashboard.landing_page`** (default `"dashboard"`) accepts the built-in Dashboard or any currently-enabled "top"-category plugin's `[sidebar].route`; deliberately *not* every sidebar page — most built-in tabs (Meshtastic, MeshCore, LoRaWAN, …) hide themselves with no matching radio/companion configured, so the picker only offers pages meant to work as a self-contained home screen. Takes effect on next page load, no restart: the server stamps the configured value onto `<html data-landing-page="…">` so `app.js` reads it before the first paint (falling back to `"dashboard"` if it's ever stale — e.g. the plugin got disabled after being set). `PUT /api/config/dashboard` gains `landing_page`; `GET /api/config`'s `dashboard` block reports it.
- **Reticulum plugin: the Send tab can attach an image.** A "Image (optional, max 5 MB)" file picker sits under the message field — pick a photo, it goes out alongside the text over LXMF's `FIELD_IMAGE` (the same field/shape reticulum-meshchat's own web UI uses: a bare `image_type` extension string like `"jpg"`/`"png"`/`"webp"` plus raw bytes, not a full MIME type). Image-only for this first pass, not general file attachments — see `memory/reticulum_todo.md` item 1 for the reasoning and the (still open) file-attachments follow-up. New nullable **`attachments`** JSON column on the shared `messages` table (`{kind, id, mime, size}` per entry — generic shape so a future attachment kind doesn't need its own migration), guarded-added the same way `rssi`/`snr`/`rx_count` were. The actual image bytes never touch SQLite: they're written to `data/reticulum/attachments/<random-id>.<ext>` (both for an outbound image and an inbound one), served back at admin-authenticated `GET /api/reticulum/attachments/{id}` with no `Content-Disposition` so it displays inline. The shared Messages chat renderer (`messaging_chat.js`, used by every protocol) shows a click-to-open thumbnail whenever a message carries an image attachment — live over the existing `message_received`/`reticulum_message` WebSocket events for an open thread, no reload needed on either side of the conversation.
- **Messages page: the protocol filter row gains Reticulum and Pager pills, alongside All/MT/MC/★ Fav.** The underlying per-protocol filter logic was already generic — only the buttons themselves were hardcoded, so RT/Pager conversations had no way to be filtered to on their own even though they already carried `RT`/`PAGER` badges in the sidebar list. A pill now also hides itself unless that protocol is actually in the picture: shown if it's either currently configured (the same signal the sidebar nav already uses to hide its own links) **or** has at least one existing channel/conversation. The OR matters — gating purely on "configured" would make old chats look like they'd silently vanished the moment that protocol's hardware got disabled; this way a pill only disappears once both the hardware is off *and* its history is actually gone. Falls back to the "All" filter if the pill you were on gets hidden out from under you. Pure frontend, no API changes — computed from `GET /api/config` plus the already-loaded conversation list.
- **Reticulum plugin: Send tab gains "Paper message" — deliver a message with zero live network path at all.** LXMF has a fourth delivery method beyond DIRECT/OPPORTUNISTIC/PROPAGATED — `PAPER` — for a fully real, fully end-to-end-encrypted LXMF message that's never handed to any transport interface. Click **Paper message** (same Peer + Message fields as a real send, capped at 512 characters so the QR stays scannable) and it's exported as a QR code — reusing the same vendored `qrcode.min.js` + `<canvas>` pattern Configuration → Channels' own Quick Deploy export already uses — plus the raw `lxm://...` URI as copyable text, with a Print button (`@media print` shows just the QR full-bleed, nothing else). Deliver it by any means outside Reticulum entirely — screen, print, another messaging app, in person — and the recipient's own LXMF-compatible client (Sideband, reticulum-meshchat, …) scans or pastes it back in; their private key decrypts it exactly like a normally-received message. Recorded in the shared Messages thread with `status: "paper"` so it's visibly distinct from a real send. New admin-only `POST /api/reticulum/paper`; `LxmfService.paper_message()`. Export-only for now — importing/scanning a paper message *into* meshpoint isn't built (the browser dashboard has no camera-scan path; a real phone running Sideband-class software is the intended receiver).
- **New plugin: Reticulum Call — voice calls over Reticulum, browser to browser, Codec2 encoded.** Adds a **Call** tab to the Reticulum page (via the `hook` seam, `requires = "reticulum"`, `locked = true` — ships with the fork like reticulum-browser/reticulum-dashboard): dial a peer's destination hash, or answer an incoming call from a banner that appears the moment their link connects (there's no separate ring/answer negotiation at the RNS layer itself — confirmed against reticulum-meshchat's own implementation, an `RNS.Link` reaches `ACTIVE` the instant the destination responds), pick a Codec2 mode (3200 down to 450PWB), talk. New opt-in **`plugins.reticulum.audio_calls_enabled`** (Settings tab → "Voice calls", off by default) announces a `call.audio` destination on the same RNS identity as LXMF delivery and NomadNet hosting — a call needs that shared identity, so unlike Reticulum Dashboard/Browser (pure HTTP-API consumers) the call-manager backend lives in the `reticulum` plugin itself rather than the separate plugin, which carries only the call UI and ~1.9 MB of vendored Codec2 WASM (`c2enc`/`c2dec`, MIT, ported from reticulum-meshchat) — kept opt-in rather than bundled into every Reticulum install. New admin `POST /api/reticulum/call/initiate` + `.../call/{hash}/hangup`, and an authenticated WebSocket byte-bridge at `/api/reticulum/call/{hash}/audio` carrying one Codec2-encoded frame per message each way (a small custom framing, not reticulum-meshchat's own protobuf payload — meshpoint-to-meshpoint calls are the target, real interop with an actual Sideband/reticulum-meshchat call isn't guaranteed). `backend/audio_call.py`'s `AudioCall.send_audio_packet()` is a one-line byte forward (`RNS.Packet(link, data).send()`) — no codec/audio awareness anywhere server-side; encode/decode happens entirely in the browser (`getUserMedia` → `AudioWorklet` → Codec2 WASM → the WS bridge, and the mirror image for playback). New `get_jwt_service()` accessor in `src/api/auth/dependencies.py` so the plugin's WebSocket route can gate itself the same way core's dashboard `/ws` already does (`Depends(require_auth)` doesn't resolve correctly against a WebSocket scope). 26 new tests (24 backend, 2 for a fix in the plugin asset pipeline — `src/plugins/assets.py` was blindly `<script>`-tagging every `frontend.scripts` entry regardless of extension, which would have logged a console error for the vendored `.wasm` files on every page load whether or not a call ever happens; now only actual `.js` entries get tagged, non-JS assets stay servable but silent). Also added a **push-to-talk** mode (default on, toggle per-call) alongside open-mic, purely a local sender-side gate on the worklet's frame stream — zero wire-protocol impact, since the receiver just plays whatever frames arrive (mirrors how Sideband/reticulum-meshchat both do it too). Live-verified two-node, cross-device (Pi + VM): dial, incoming-call banner, PTT audio both directions. Fixed along the way: a stray quote breaking the dial button's click handler; `.rtcall__active`/`.rtcall__incoming` using bare `display: flex` instead of `:not([hidden])`, which beat the `hidden` attribute on a specificity tie; a wrong worklet asset path (missing `frontend/` segment) causing a silent 404; the browser's autoplay policy leaving a freshly-created `AudioContext` suspended (packets flowed — TX/RX counters proved it — but nothing played) until an explicit `.resume()` was added. Default Codec2 mode changed **1200 → 3200** (better quality, was previously the lowest-bitrate/most-robotic-sounding option in the list); `getUserMedia` now requests `autoGainControl`/`echoCancellation`/`noiseSuppression` instead of raw unprocessed capture, to fix clipping/popping on close-mic headsets. "Announce now" (Reticulum page) now also re-announces the `call.audio` destination when voice calls are enabled, not just LXMF delivery/NomadNet hosting — otherwise a peer whose path to it went stale had no fix short of a full service restart. Also fixed a misleading Settings-tab hint: "Voice calls" said only "Restart to apply", right next to a "Restart rnsd" button — but `audio_calls_enabled` is read once when the plugin service is built at Meshpoint startup, so restarting rnsd alone never actually creates the call manager (a node that only did that would announce+accept LXMF fine while still refusing every call). Now says "Meshpoint restart" explicitly, matching the NomadNet-node field's existing wording. Separately, found and fixed the reason one calling direction between two real nodes kept failing with "Could not establish a link to that destination" even with both ends correctly configured and running: `call.audio` was only ever announced once, at service start (plus on manual "Announce now"), unlike `lxmf.delivery` which stays warm across a large public mesh from constant re-announces by every other node's own client. A live `GET /api/reticulum/peers/{hash}/link` check on the node with more interfaces confirmed it: zero path knowledge of the other node's `call.audio` destination, at rest, no active call in progress — while the reverse direction happened to work only after roughly 40 outbound attempts kept re-triggering path discovery. Added a periodic re-announce for `call.audio` (every 30 minutes while voice calls are enabled), the same pattern the NomadNet node destination already uses on its own `announce_interval_s`.
- **Reticulum plugin: "Send Message" on a peer or contact now opens that conversation in core's own Messages page**, matching what a Meshtastic/MeshCore node's "Send Message" already does, instead of switching to this plugin's own one-off Send-tab compose form. Reticulum DMs already show up in the shared Messages page today (tagged `RT`, `messaging.js` already has its own `_sendReticulumMessage()` path) — this was just the peer-drawer/Contacts-row button not landing there. `composeMessageTo()` now navigates to `#/messages` and calls `window.messagingPanel.openConversation({node_id, node_name, protocol: 'reticulum'})`, the same call `app.js`'s `_openMessagingForNode()` makes for every other protocol; resolves the peer's name the same way the drawer itself already does (contact petname, then announced display name, then the bare hash). The plugin's own Send tab is unchanged and still reachable directly for composing to a peer not yet in an existing thread.
- **Reticulum Dashboard: the Telemetry Map could get permanently stuck on "No located peers yet" even with a home location configured.** `_loadTelemetry()` and `_loadHomeLocation()` fetch in parallel (`Promise.all`); if telemetry resolves first with zero located peers, the map render bails out and shows the placeholder *without ever creating the Leaflet map at all* — home location arriving a moment later then had no map to attach its own pin to, since `_renderHomeMarker()` alone no-ops when the map object doesn't exist yet, and nothing re-triggered map creation afterward. Fixed by also calling `_renderTelemetryMap()` once home location resolves, which re-checks whether home alone is now enough to justify creating the map.
- **Messages page: the "TX not configured" banner no longer nags on a Reticulum-only box.** It fired purely from `!meshtastic.enabled && !meshcore.connected`, with no check for whether the device uses either protocol at all — on a box with neither configured (confirmed live on vm-meshpoint: Reticulum only, no concentrator/companion), that's both true by design, not a misconfiguration. Now reuses the same `capture.sources`/conversation-history signal the MT/MC filter pills already use to decide their own visibility (`_updateProtocolPillVisibility()`) before showing the warning — stays silent unless Meshtastic or MeshCore is actually in the picture and genuinely not wired up for TX.
- **Reticulum Dashboard: peer drawer gains "Send Message"**, matching the full Reticulum page's own Peers tab. It was deliberately read-only before (view announce, Browse for a NomadNet node) since this page carries no contact/petname data and was scoped as a glanceable companion, not the full management page — but there's no reason opening a peer here shouldn't offer the same one-click path into a live thread in the shared Messages page that the full page's drawer just gained. Reuses the exact same shared `window.ReticulumPeerDrawer` widget (`onSendMessage` was already supported there) and the same `#/messages` + `openConversation({protocol: 'reticulum'})` mechanism; gated on the existing `lxmf.delivery`-only + admin-only rule, using the same `window.meshpointIdentity.role` check the full page's Send/Settings tabs already use.
- **Sidebar "Messages" unread badge is now correct from the very first page load**, not just after Messages (or a "Send Message" action) has been opened once this session. `#msg-unread-badge` lives in the persistent sidebar markup and exists on every page, but was only ever populated by `MessagingPanel._syncSidebarBadge()`, which requires `MessagingPanel.init()` to have run — and `init()` early-returns if `#messaging-panel` (the Messages route's own container) isn't in the current page's DOM. A session landing on any other page first showed no badge at all, even with real unread DMs waiting server-side (the browser tab-title "(N) …" prefix reads the same element, so it was affected too). New standalone `MessagesUnreadBadge` (`frontend/sidebar/messages_unread_badge.js`, wired in `app.js` next to `messageNotifier.init()`) computes the exact same total `MessagingContacts.getDmUnreadTotal()` does — non-broadcast `unread_count` summed from `GET /api/messages/conversations` — independent of whether the full Messages panel exists, refreshed on bootstrap and on every `message_received` event. No conflict with the existing writer: both compute the same number from the same server truth, whichever last runs wins.
- **Messages page: the compose bar gains an image-attach icon for Reticulum threads.** Only shown when the open conversation's protocol is `reticulum` — Meshtastic/MeshCore/Pager have no wire-level attachment mechanism at all, so there's nothing to attach there. Pick an image (5 MB cap, same as the Reticulum plugin's own Send-tab picker), it shows as a removable filename chip above the compose row, then goes out with the next message you send (text is still required, matching the Send tab's own rule) via the exact same `image_type`/`image_b64` base64 fields `/api/reticulum/send` already accepts — no backend changes needed. The optimistic "sending…" bubble shows the picture immediately via a local `data:` URI preview (there was otherwise no way for the sender to see their own attachment until reopening the conversation, since the `message_sent` websocket event only ever updates the sidebar's conversation preview, never an already-open chat bubble); the real thumbnail takes over once the message round-trips into the stored conversation.
- **Peer drawer gains "Paper message" next to "Send Message", on both the Reticulum page and Reticulum Dashboard.** Opening a peer now offers an inline QR-generating form (same 512-character cap, same gating — admin, `lxmf.delivery` peers only, reusing the exact `onSendMessage` signal rather than a separate flag since the two share the same requirement) without needing the Send tab at all — a step toward the peer drawer covering everything the Send/Messages tabs do today, ahead of eventually hiding those tabs. Built entirely in the shared `window.ReticulumPeerDrawer` widget (`reticulum_detail_panels.js`), so it works identically from either plugin's drawer with zero page-specific wiring; reuses the same `/api/reticulum/paper` endpoint and `window.QRCode` (loaded globally, not plugin-scoped) the Send tab's own picker already relies on. Surfaced a real, pre-existing gap while wiring this up: that shared drawer widget's own custom classes (e.g. the Recent Activity rows) only ever had CSS in the Reticulum plugin's own stylesheet, which Reticulum Dashboard's plugin.toml already notes it can't load ("asset serving is scoped per-plugin") — duplicated the needed QR-result styling into Dashboard's own stylesheet, following the exact pattern that file already uses for its telemetry-map/popup rules, rather than leaving the new section unstyled there.
- **Reticulum Settings gains a "Browser preferences" section — four independent "Show the X tab" checkboxes (Messages/Send/Browse/Pages), all hidden by default.** A per-browser preference (localStorage only; never sent to the server, so it's independent per device/browser and affects nobody else), one checkbox per tab rather than one bundled switch — checking "Show the Browse tab" doesn't have to also bring back Send. The peer drawer's Send Message/Paper message/Browse-this-node actions already cover what Messages/Send/Browse did; Pages (managing this node's own hosted NomadNet pages) has no drawer equivalent but is hidden by default too, for consistency — check it back on if you host pages and want to edit them. None of the four tabs' own code is touched — this only hides their buttons and redirects away if you're on one when its checkbox unchecks — so it stays trivially reversible. Deliberately placed *below* "Restart rnsd" rather than next to "Save Reticulum", with its own hint saying so explicitly: nothing in this section is part of Reticulum's own config, applies the instant you click a checkbox, no Save or restart involved. Live: toggling any checkbox immediately updates the tab bar without a page reload (`meshpoint:reticulum-hide-tabs-changed` custom event, since the native `storage` event only fires in *other* tabs/windows).
- **Reticulum Contacts tab redesigned as a clickable list opening the shared peer drawer, plus Export/Import.** The old inline-editable table (its own Name/Note/Known cells, separate Save/Remove/Send/Browse mini-buttons per row) duplicated what the peer drawer already does everywhere else (Contact editing, Send Message, Paper message, Browse) — now each contact is a single row (hash-colored avatar, name, hash, note preview, a checkmark if trusted) that opens that same drawer on click, with editing/removal/actions living there instead of a second copy. **Export** downloads the exact `GET /contacts` response as a JSON file — no new backend route, that endpoint already returns the full shape. **Import** parses an uploaded JSON file and replays each valid entry through the existing `PUT /contacts/{hash}` endpoint (reusing its validation rather than adding a bulk-import route), merging into the current set; a new `silent` option on the shared save helper avoids toasting and fully reloading the list after every single imported row, doing it once at the end instead. Export hides itself when there are no contacts to export.
- **Fixed: "Browse" from a peer drawer (Peers or Contacts) always opened the Reticulum page's own embedded Browse tab, even with the full Reticulum Browser plugin installed and enabled.** `browseNode()` now checks for `window.reticulumBrowserPanel` first and hands off to its full multi-tab experience when present, matching the exact cross-link Reticulum Dashboard's own Browse button already had — the main page's `browseNode()` had simply never gotten that same upgrade, since it already has a reasonably full embedded Browse tab of its own and historically never needed to reach elsewhere. Falls back to the local tab exactly as before when the Browser plugin isn't installed.
- **Fix: the concentrator's in-app GPIO reset now honors the same `RESET_GPIO` override `scripts/reset_concentrator.sh` already reads.** `SX1302Wrapper.reset()` was hardcoded to `[17, 25]` regardless of environment, so setting `RESET_GPIO` for the shell script's ExecStartPre/ExecStopPost still left Meshpoint's own redundant in-app reset (`ConcentratorCaptureSource.start()`) toggling the wrong pins right afterward on any carrier whose real reset line isn't 17 or 25. Surfaced diagnosing a COTX X3 board that recovers from `sudo reboot` but not `sudo systemctl restart meshpoint` — a strong sign the reset GPIO itself is wrong for that board, not reset timing (a longer `CONCENTRATOR_RESET_HOLD_SEC` alone didn't help it either). One `RESET_GPIO` env var (space-separated GPIO numbers) now drives both reset paths consistently, so a candidate pin can actually be tested end to end.
- **New: a blue sidebar pill surfaces plugin/theme updates, alongside the existing orange meshpoint-update pill.** Per-plugin update detection already existed (the Settings → Plugins page's inline "Update" buttons, backed by `GET /api/plugin-sources/catalog`'s `update_available` flag) but was only ever visible if you opened that page — nothing surfaced it globally. The real catalog check for every configured source now runs on a background timer, caching the result into a new `GET /api/plugin-sources/update-badge`; a new `#sidebar-plugin-update-pill` (blue, links to Settings → Plugins) polls that cache cheaply, mirroring exactly how the existing orange update pill already worked. `repo.json` fetches are now cached per `(url, ref)` for 5 minutes (`_get_catalog_cached`, shared by the interactive catalog route and the new periodic check) so the periodic check can't multiply GitHub traffic on top of whatever the Plugins page itself triggers.

  **Deliberately one shared timer, not two.** The new plugin check rides along on the exact same tick as meshpoint's own self-update check (`periodic_update_check_loop` gained an optional `extra_check` callback, wired to `plugin_source_routes.run_periodic_plugin_check` in `server.py`'s lifespan) — so the existing "Automatic checks" interval setting (Settings → Updates) now governs both, rather than adding a second configurable interval for plugins alone. One source is unreachable/misconfigured doesn't stop the rest from being checked (each is tried independently, failures logged and skipped).

  **Found and fixed along the way: the sidebar's own poll cadence wasn't actually tied to that setting either.** The orange pill's background poll (`update_check_badge.js`) was hardcoded to a fixed 5-minute `MeshpointIdle.every`, completely independent of the real check's configured interval — changing "Check interval (minutes)" genuinely changed how often the real `git fetch` ran, but had zero effect on how often the browser bothered to look for a fresh result. `GET /api/update/badge` now also returns `interval_minutes`, and the sidebar poller re-times its own polling to match it (falling back to a sane default until the first response arrives, so polling always starts even if that first request fails) — one number now governs the real check cadence *and* the display-refresh cadence, for both meshpoint and plugins, end to end.

  **Follow-up, same day: Settings → Plugins → Sources gained its own "Check for updates" button.** The existing Updates page's own button only ever checked meshpoint itself — there was no way to force an immediate plugin/theme check short of the shared background timer's next tick, or reloading the Plugins page (which only refreshes each source's *own* 5-minute catalog cache, not the aggregate sidebar pill). The new button force-bypasses that cache for every configured source (new `force` query param on `GET /api/plugin-sources/catalog` and the `_get_catalog_cached` helper behind it — explicitly scoped to this one manual action; the automatic background check still only ever runs on the configured interval, untouched), refreshes the per-row Update buttons on the page, then calls a new `POST /api/plugin-sources/check-now` (forces the same aggregate check the background loop does, mirrors `POST /api/update/check`'s role for the core badge) and immediately pulls the result into the sidebar's blue pill via the same `refreshNow()` used elsewhere, rather than waiting for the next shared-interval tick.

  **Follow-up, same day: the blue pill's destination (and now its text) depends on what actually has an update.** A first pass just always sent it to Settings → Plugins → Installed — wrong the moment the update is theme-only, since themes live on an entirely different page (Settings → Themes → Installed themes), not the Plugins page at all. The backend check now tracks plugin and theme updates as two separate flags instead of one blended boolean (new `plugin_update_available` / `theme_update_available`, alongside the existing overall `update_available`); the pill's href, label, and which page's sticky tab-preference gets set are all recomputed on every refresh: plugin-only → "Plugin update available", Plugins/Installed; theme-only → "Theme update available", Themes/Installed themes; both at once (one source offering an updated plugin *and* an updated theme) → the shorter "Updates available" (not "Plugin & theme updates available" — too big for the pill), Plugins/Sources, since that tab's own catalog view already lists both kinds together rather than guessing which single page to prioritize.

- **Fix: Reticulum Settings' "Restart rnsd" button could silently leave old RNode/backbone settings running.** `LxmfService` (meshpoint's own backend) also opens an `RNS.Reticulum()` instance on rnsd's exact config dir, with `share_instance = Yes` — only one of the two processes ends up "master" (the one that actually reads the config file and opens the live interfaces); the other just rides along as an RPC client on whatever the master already has open. Since meshpoint runs continuously while rnsd gets bounced far more often (every RNode firmware flash stops/starts it), meshpoint is very often already master by the time someone changes RNode/backbone settings — restarting rnsd alone then just makes it rejoin as a client of meshpoint's stale master, so the freshly-written interfaces are never actually applied, with nothing in rnsd's own log showing a failure. Confirmed live: a user who disabled the TCP backbone and enabled the RNode kept receiving over TCP and nothing over the radio after clicking the button; rnsd's journal showed it writing the correct config but logged zero interface bring-up at all. The button (now "Restart rnsd + meshpoint") restarts meshpoint right after rnsd, reusing the same detached-restart helper Settings → System's own restart button uses, so meshpoint comes back up clean and joins rnsd's freshly-opened instance instead of staying stuck on its old one. As a side effect this button now also applies `audio_calls_enabled` and other meshpoint-restart-only Reticulum settings in one click.

- **LocalMesh plugin: Settings gains a "Channel names" card.** A receiver very often never reports a name for a channel slot at all, so every message on it just showed as the bare "channel N". The new card lets you name any channel 0-39 (LocalMesh's full range) — pre-filled with whatever each receiver has actually reported, editable, with "+ Add channel" for one it hasn't heard yet. The override applies immediately (no restart) and takes priority over whatever name the receiver itself reports; it shows up everywhere a channel name is displayed — the Messages tab and the live-mirrored message on the core Messages page alike. Saving device/receiver changes from the other card on the same page no longer silently wipes out the channel names (both cards PUT the full settings object together), and only a receiver change — not a channel-name change — now actually asks for a service restart.

- **LocalMesh plugin: a position shared as plain chat text now shows up as a location, same as an ADVERT_SET position.** Some companion apps share a GPS fix as an ordinary channel/direct message ("📍 52.10000,5.10000") rather than (or in addition to) the binary position advert — those messages rendered as inscrutable pin-emoji text with no map link, while a real advert's position already got a clickable OpenStreetMap link in the Members table and member drawer. Text-shared positions are now parsed the same way and merged into the same per-member position, picking whichever of the two (advert or text pin) is actually newer rather than one unconditionally overriding the other.

### v0.8.0 (August 2026)

- **Changes since v0.7.9.** See the v0.7.9 section of this changelog for the full pager buildout (firmware, dashboard, ACKs) and LoRaWAN/DAPNET work.
- **`scripts/install.sh` now asks before installing the arduino-cli/ESP32 toolchain** (a genuinely large, multi-minute download) instead of always installing it — it's only needed for the Configuration → Firmware page's POCSAG/Pager/RF Environment Compile+Flash cards; MeshCore/Meshtastic flashing uses prebuilt releases + `esptool` and is unaffected. Prompts `[y/N]` upfront (defaults to skipping), before the long unattended stretch of steps that follows; `--skip-arduino` skips it non-interactively. Re-running the installer later without the flag adds it at any time, same idempotent skip-if-already-installed behavior as every other step.
- **`scripts/install.sh` also now asks before installing RTL-SDR support**, the same way — one `[y/N]` prompt (`--skip-rtlsdr` non-interactively) covering all six RTL-SDR-dependent sections at once (the rtl-sdr userspace library + kernel DVB blacklist, then redsea/multimon-ng/rtl_433/dump1090/welle.io built or installed on top of it), since none of it does anything useful without a physical dongle plugged in and several are from-source builds. Re-running later without the flag adds it at any time.
- **Fixed: `scripts/install.sh` rebuilt rtl-sdr from source every run even when already installed.** Every other idempotency check in this script tests for the actual installed binary (`command -v <bin>`); this one alone tested `ldconfig -p | grep librtlsdr` — the shared-library cache, which can go stale (e.g. after an SD card image restore/clone taken before the last build, even though the files themselves are still on disk) independently of whether the library is actually present. Now checks `command -v rtl_sdr`, matching every other section.
- **`scripts/install.sh` opens with a welcome banner** explaining what's about to happen (system packages, SPI/UART/GPS, the SX1302 HAL, venv, systemd service, ~15-30 minutes) and reports free space on `/` upfront, warning if it's under 4 GB — worth knowing before a multi-GB run starts on what might be a small SD card. The arduino-cli prompt right after it now explains in plain terms, not just a source comment, why POCSAG/Pager/RF Environment need it and MeshCore/Meshtastic don't — and calls out specifically that a RAK2287 (RAK V2) board has no SX1261, so the RF Environment page stays empty unless a separate Heltec V3 companion gets flashed, which needs this toolchain.
- **Configuration → Firmware now warns upfront when arduino-cli isn't installed**, on the three cards that actually need it (POCSAG, Pager, RF Environment companion) — a direct consequence of the previous bullet making it optional at install time. Compile is disabled and Flash is disabled once a device is picked, rather than letting either run and fail deep inside the compile/flash output stream with an opaque "command not found". The RF Environment card's Live Device Commands section is explicitly unaffected — it talks over a direct serial connection, not arduino-cli.
- **Topbar protocol pills cleaned up.** Fixed an uneven gap between the Meshtastic and MeshCore pills — a hidden-but-still-laid-out group (the Meshtastic serial companion slot, empty on most setups) was eating an extra flex gap next to it. The DAPNET pill no longer shows its board/hardware name (e.g. "Heltec V3"). The Pager pill now shows this unit's own capcode, matching how the DAPNET pill shows its callsign. The Pager page's own status line no longer restates the frequency/capcode this pill already shows — it's now blank when everything's healthy, and only speaks up for a real problem (concentrator unavailable, channel disabled, capcode not yet set).
- **Pager page gained stat tiles and CSV export**, matching DAPNET's page. New tiles: Messages (In / Out), Unique Capcodes, Acked, and Pending — the last two use the real ACK status already tracked per Outbox row, so delivery health is visible at a glance instead of only from individual row badges. Export CSV downloads whichever tab (Inbox/Outbox) is currently active, same pattern as the DAPNET page's own export button.
- **Fixed: the "What's New" preview showed the oldest change in a version first.** Bullets are written to CHANGELOG.md in the order they land (newest appended at the bottom), but an operator checking what's new cares about the most recent change first. The dashboard's preview and "Read full release notes" modal now both show bullets newest-first; the raw CHANGELOG.md file itself is unchanged (still chronological, for anyone reading it directly).
- **Fixed: `install.sh` failed on a fresh Pi** with `chown: invalid user: 'meshpoint:meshpoint'`. The arduino-cli/companion-firmware step (13) chowns files to the `meshpoint` system user, but that user wasn't created until step 20 — eleven steps later. Any brand-new install hit this every time. The user is now also ensured to exist (same idempotent guard as step 20) right before the step 13 chown that needs it.
- **Fixed: a node's Hardware field showed a raw numeric code** (e.g. "70") instead of its model name in the node detail drawer and the node-list cards, even though the Meshtastic page's own Nodes table already translated it correctly (e.g. "SENSECAP INDICATOR"). The Meshtastic-model-name lookup table was duplicated in `stats_tab.js` only, so anything else reading `hardware_model` had no way to use it. Moved it into its own shared file (`meshtastic_hw_names.js`, loaded early) and wired the node drawer and node cards to it, matching the Meshtastic page's existing behavior.
- **Fixed: the Messages page's "TX not configured" / "Node ID not set" banners linked nowhere.** Both used a leftover `onclick` handler from a pre-router tabbed UI (`document.querySelector('[data-tab=radio]').click()`) that no longer matches anything, silently failing and falling through to the banner's bare `#` href — which landed on the dashboard instead of the intended settings page. Both now link straight to `#/configuration/transmit`, the same plain-href pattern every other in-app settings link already uses.
- **Clarified the real risk of `radio.sx1261_spi_path`, caught live on a RAK V2.** Setting it to an unreachable path doesn't just disable spectral scan gracefully — the real Semtech HAL aborts `lgw_start()` entirely when an enabled-but-unreachable SX1261 fails its patch step, taking RX/TX/relay down with it and crashing the whole service on startup. `docs/CONFIGURATION.md` now says this plainly (with a copy-pasteable recovery command) instead of the softer "may refuse to bring up the concentrator" wording. The crash itself is also easier to diagnose now: `SX1302Wrapper.start()` points straight at `sx1261_spi_path` as the likely cause instead of a bare `lgw_start() failed`, since the real HAL error line is easy to miss above a long FastAPI lifespan traceback.
- **Fixed: unchecking "Include meshcore_usb capture source" didn't actually disable it.** `_build_pipeline()` had a leftover fallback (from before that checkbox existed) that started the MeshCore USB source anyway whenever any configured companion had auto-detect on — which is the default for every companion, so this fired almost always. The topbar's MeshCore pill was the visible symptom: it kept showing a "No companion" badge for a source that was supposedly turned off. `capture.sources` (what the checkbox actually controls) is now the only thing that decides whether MeshCore USB capture starts, matching every other capture source type. Takes effect on the next service restart, same as any other `capture.sources` change.
- **Documented a partial SPI-latch variant on RAK V2**, where only RF1 (Meshtastic ch8, Pager ch9) goes deaf while RF0/LoRaWAN keeps working — the dashboard still shows every channel correctly configured since that's just the software-side plan, not a live RF confirmation. Seen live: pager showed "sent" with nothing received either direction. A full power cycle resolved it, same fix as the existing "concentrator starts but receives no packets" entry, just without needing a module replacement. `docs/TROUBLESHOOTING.md` now calls out this milder single-chain variant explicitly instead of only describing the total-silence case.
- **The RTL-SDR ("Listener") sidebar page can now be hidden for a "bare minimum" dashboard.** New `capture.rtl_sdr_page_enabled` (default `true` — this page has always been shown regardless of hardware, so the default stays opt-out rather than opt-in like every other feature flag here) gates the sidebar link the same way the pager/MeshCore/DAPNET links already are. New checkbox on Configuration → Peripherals (`PUT /api/config/hardware/rtl-sdr-page`) — grouped there since that's the existing "hardware you might not have" page, even though the underlying field lives in `capture:`, not a hardware section. No restart needed: nothing server-side reads this, only the sidebar's own gating check does on its next page load.
- **Confirmed RAK2287 has no SX1261 at all — not just "often unreachable."** RAK's own datasheet lists the module as one SX1302 plus two SX1250 chips, with a single `HOST_CSN` pin and zero mention of SX1261/LBT anywhere; `/dev/spidev0.1` existing on the Pi is just the SoC's normal CE0/CE1 pair, not evidence the module wired anything to it. `docs/CONFIGURATION.md`'s hardware capability matrix now states this plainly for RAK2287 specifically (with a source link), splits it out from the more uncertain "RAK5146 / some off-the-shelf concentrators" row, and says outright not to set `sx1261_spi_path` on this board.
- **RF Environment's "hardware histogram not available" message no longer implies it should just work on any RAK V2.** Caught live on a RAK V2 unit where enabling `radio.sx1261_spi_path` had already crashed the whole concentrator earlier the same day (see the `sx1261_spi_path` entry above) — the old copy ("Expected on RAK V2 and SenseCap M1; packet fallback is normal") read as a promise it works on that hardware, when the real situation (documented in `CONFIGURATION.md`) is that some RAK2287/RAK V2 revisions don't expose the SX1261 on a Pi-visible SPI bus at all, and forcing it is what crashed the box. Both the API's `_FLEET_SPECTRAL_SCAN_NOTE` (`rf_routes.py`) and the RF tab's matching empty-state text (`rf_tab.js`) now say plainly that this is confirmed on SenseCap M1 but not guaranteed on RAK V2, and point at `CONFIGURATION.md` (not `TROUBLESHOOTING.md`, where this isn't actually documented) before anyone sets that path on a RAK unit.
- **The MeshCore sidebar link is now hidden when no MeshCore USB companion is configured**, matching how the DAPNET link already behaves. MeshCore has no concentrator-native RX path and its TX client only ever binds to the `meshcore_usb` capture source (`server.py`'s `_build_tx_service`) — unlike Meshtastic/LoRaWAN/Pager, there was nothing this page could ever show without that source enabled, so it stayed a dead link. Reused the existing `data-requires-source` gating `sidebar_controller.js` already applies to DAPNET's link — one attribute added to the MeshCore `<li>`, no new gating mechanism.
- **Fixed: the login/setup page showed a stale version number** (e.g. "v0.7.7") even on units already updated to the real current version, while the post-login dashboard sidebar correctly showed "v0.8.0" on the same box. Root cause: `device.firmware_version` was a config-file value (`config/default.yaml`/`local.yaml`, documented as "wizard-managed") rather than always reflecting the code that's actually running — the shipped `default.yaml` template itself had a hardcoded snapshot ("0.7.7") baked in, and it silently overrode the correct live value on every startup, on every install, forever, since nothing ever rewrites it on `git pull`/upgrade. `GET /api/identity` (the login page's source) and the MQTT map-report's advertised firmware version both read this stale config value; `GET /api/device/status` (the dashboard sidebar's source) already read the real running version directly and was never affected. Both now read the real version directly too — `device.firmware_version` is no longer a config field at all, since a device's own running version was never meaningfully "configuration" in the first place.
- **New: RF Environment companion (`extra/rfenv_companion`) for boards with no SX1261 at all — LIVE-VERIFIED on the real deployed RAK V2.** RAK2287 is datasheet-confirmed (see above) to have no SX1261, so real hardware spectral scan is permanently unavailable there — no config can fix it. This adds a Heltec V3 firmware with its own independent SX1262 radio + antenna that samples real ambient RSSI and reports a histogram back over USB serial, polled by a new `RfEnvCompanionScanService` on the same cadence/interface the real HAL-backed spectral scan already uses — so the RF Environment page's histogram and noise-floor card show real hardware-measured data again, with zero frontend changes (`rf_routes.py` only adds a "via companion" note so the operator isn't misled into thinking the RAK grew a working SX1261). **Also powers the Band Spectrum sweep card** the same fallback way, sweeping the exact frequency list Meshpoint's own real-HAL sweep already computes, on the same interval/"Sweep now" button, with a firmware-side 128-point safety cap (EU868's ~71 points fit fine; wide-band regions like US915 get a truncated sweep). Only ever activates as a fallback when the real spectral scan service is unavailable, never competing with genuine hardware support (e.g. SenseCap M1). The board's own OLED works fully standalone too, independent of any USB/Meshpoint connection: a status screen, a continuous live band-scan view, and a button-hold-triggered local scan showing the exact same histogram Meshpoint itself would request. Opt in via `capture.sources: [rfenv_companion]` + `capture.rfenv_companion` in `local.yaml` (config-editor UI not yet built, see `docs/CONFIGURATION.md`). Flashed and confirmed live end-to-end on the real RAK V2 box: real histogram + "via companion" message on the RF Environment page, Noise Floor card correctly showing a `LIVE SCAN` badge instead of packet fallback.
- **RF Environment companion OLED gained a fourth screen, consistent headers, and burn-in protection.** New **BAND SPECTRUM** screen: short-press runs a fresh discrete sweep across the same frequency plan the live-scan view already uses and draws median (solid line) + p95/peak (sparse dots) right on-device — the local, standalone equivalent of the dashboard's Band Spectrum card, same math as the `{"cmd":"sweep"}` handler just synchronous. Every screen (STATUS/LIVE SCAN/BAND SPECTRUM/CHANNEL HISTOGRAM) now opens with a one-line header naming itself after the matching dashboard card, so it's unambiguous which screen/data is on-screen at a glance. Short-press now cycles all three browsable screens (STATUS → LIVE SCAN → BAND SPECTRUM → STATUS); the long-press channel-histogram scan works from any of them. Panel auto-blanks after 5s of no button activity and wakes on the next press — same pattern already proven in `extra/pager_client`/`extra/pocsag_companion`, deliberately not reset by LIVE SCAN's own continuous background redraw (that would keep the panel on forever regardless of whether anyone's actually watching it). Boot screen also gained pager_client's own three-line centered layout (title / subtitle / anchor frequency), just centered via `getTextBounds()` instead of pager's manual glyph-width math.
- **New: Configuration → Firmware card for the RF Environment companion, plus a 70cm band option for a second, standalone handheld scanner board.** Build and flash `extra/rfenv_companion` straight from the dashboard, same `arduino-cli` streaming mechanism as the Pager/POCSAG cards — Band picker, device-to-flash picker, Compile/Flash buttons, live streamed output. Single board (Heltec V3, no board picker needed). The sketch gained a `BAND SELECT` compile-time toggle (`BAND_EU868`/`BAND_70CM`, same source-rewrite mechanism as the POCSAG card's own board picker) — `BAND_70CM` builds a **second, physically distinct** board (own 430-440 MHz-tuned antenna) as a standalone amateur 70cm handheld RF scanner; it can't feed a Meshpoint box's own RF Environment page, which always reflects the concentrator's own band. If the selected port is the currently-configured companion, the live `RfEnvCompanionScanService` is released before flashing and reconnected afterward, same release/reconnect pattern the POCSAG card already uses for its own companion.
- **New: RF Environment companion gained an optional WiFi/mDNS/OTA/web dashboard — LIVE-CONFIRMED on a real 70cm-band board.** Ported from `extra/pocsag_companion`'s own WiFi/OTA/web-dashboard mechanism (not its paging-specific content). Entirely opt-in — a board used purely as a Meshpoint companion needs nothing filled in and behaves exactly as before; fill in `extra/rfenv_companion/secrets.h` (WiFi/OTA/web credentials, gitignored) and it also becomes reachable at `http://rfenv-companion.local` with a password-gated single-page dashboard (Status, Channel Histogram, Band Spectrum, WiFi Credentials cards, styled with the same dark palette the real Meshpoint dashboard and other companion firmwares already share) and "Scan now"/"Sweep now" buttons — useful for carrying this board as a standalone portable scanner and checking it from a phone/laptop browser instead of the 128x64 OLED. The Band Spectrum chart shows a frequency axis (gridlines + MHz labels), same idea as the real dashboard's own Band Spectrum card. Fixed: "Scan now"/"Sweep now" left "Scanning…"/"Sweeping…" stuck on screen forever, even long after the real result had landed — the old code only ever re-polled once on a fire-and-forget timer and never actually checked whether a fresh result had arrived; now polls until the result's own age genuinely indicates it just completed (or gives up after 12s and says so), same idea as the real dashboard's own "Sweep now" button already uses for its `/api/device/spectrum/sweep`. Both charts also gained a short description under their title (matching the real dashboard's own Channel Histogram card caption) — the histogram in particular reads a lot like the sweep chart at a glance (two bar/line charts) but its x-axis is signal level in dBm at one fixed frequency, not frequency across a band, which wasn't obvious without an explanation. ArduinoOTA lets firmware updates go out over WiFi afterward. Web-triggered scans/sweeps never touch the radio directly from the web server's own FreeRTOS task — they stage a request that `loop()` picks up and runs itself, same `stateMutex`-guarded cross-thread-safety discipline the POCSAG/Pager companions already established for their own web dashboards.
- **RF Environment companion: the web dashboard's Channel Histogram "Scan now" gained a frequency input**, so it's no longer locked to whatever frequency Meshpoint last requested (or the compiled default) — pre-filled with a sensible per-band default (the shared Meshtastic/MeshCore-area anchor for EU868, DAPNET's real 439.9875 MHz for 70cm) but freely editable, letting a standalone scanner check any frequency, not just one fixed anchor. Also added `{"cmd":"set_wifi"}`/`{"cmd":"set_web_password"}`/`{"cmd":"reboot"}` serial commands, mirroring `pocsag_companion.ino`'s own identical commands exactly — a board flashed with an all-placeholder `secrets.h` can now get real WiFi/web-password credentials over the same USB-serial connection Meshpoint already polls, no recompile or file editing needed, since serial keeps working regardless of WiFi state while the web UI's own WiFi Credentials card obviously can't reach a board that isn't on WiFi yet. **These commands are now also reachable from Meshpoint's own dashboard** — a new "Live Device Commands" section on the RF Environment companion's Configuration → Firmware card (WiFi SSID/password, web-dashboard password, save-then-optionally-reboot flow).
- **Fixed "Save failed" on the RF Environment companion's new Live Device Commands panel.** It previously only worked by relaying over the one already-configured, already-connected `capture.rfenv_companion` service — so a freshly-flashed board (not yet registered as a companion, or connected on a different port than the one configured) had nothing to relay to and every Save/Reboot deterministically timed out. `src/api/routes/rfenv_companion_config_routes.py` now sends each command as a one-off serial connection straight to whatever port is selected in the "Device to flash" picker above it (briefly releasing the live companion service first if that port happens to be its own, same release/reconnect pattern the Flash button already uses) — matching how the panel is actually meant to be used: provisioning a brand-new board's WiFi right after flashing it.
- **Fixed: the Hardware page's Thermals chart (CPU temp) was entirely hidden on boards with no fan (RAK V2/Chameleon/DIY).** Temperature history was only ever sampled by the fan controller's own poll loop, so `fan.enabled: false` silently hid CPU temp too, even though reading the SoC's thermal zone has nothing to do with whether a PWM fan is wired up. A new `CpuTempSampler` (`src/hardware/fan_control.py`) now always samples+charts temperature regardless of `fan.enabled`; the fan-duty panel independently shows only when a real fan is configured (`GET /api/device/thermals` gained a `fan_available` field for this).
- **RF Environment companion: mDNS hostname is now band-suffixed** (`rfenv-companion-eu868.local` / `rfenv-companion-70cm.local`, was a single fixed `rfenv-companion.local` for both) — two boards on the same LAN (one feeding a Meshpoint box, one a standalone 70cm handheld scanner) no longer collide under the same `.local` name.

- **Fixed: real bug found while testing the RF Environment companion — the OLED's own boot logo, screen headers, and every other bit of on-device text never actually rendered, from the very first build.** Root-caused against the real `Adafruit_SSD1306`/`Adafruit_GFX` library source rather than guessed: `drawPixel()` is a plain `switch(color)` recognizing only `SSD1306_WHITE`/`BLACK`/`INVERSE` (0/1/2) with no default case, and `Adafruit_GFX`'s own constructor defaults `textcolor` to `0xFFFF` unless `setTextColor()` is explicitly called — a value that matches none of those three cases, so every glyph pixel silently no-op'd. `drawFastHLine()`/`fillRect()` calls were unaffected (they always pass their color explicitly), which is exactly why lines/bars rendered fine while all text stayed invisible. One-line fix: `display.setTextColor(SSD1306_WHITE)` once in `setup()` (`extra/rfenv_companion/rfenv_companion.ino`) — `extra/pager_client.ino` already made this same call, which is why that device's text always worked.
- **Fixed: the Band Spectrum card's legend always listed all six series (Median/Peak/LoRaWAN/Meshtastic/MeshCore/Pager) even when a protocol had no marker actually on the chart** — e.g. MeshCore's swatch showed up even with no MeshCore radio configured. The channel markers themselves (`_buildMarkers()`) were already correctly conditional; the legend (`frontend/js/radio_spectrum_card.js`) was static HTML that never matched. Legend now renders dynamically from what's actually present in the current marker set — a protocol's entry only shows when its marker does.
- RF Environment companion's LIVE SCAN screen now redraws on every hop instead of every 4th — 32 steps is few enough that the extra OLED redraws are imperceptible, and it reads noticeably smoother.
- **New (backend only, opt-in): native Reticulum/LXMF messaging.** `config.reticulum.enabled` (default `false`) turns on `src/reticulum/lxmf_service.py`, meshpoint's own LXMF delivery destination — a persisted Identity, an `LXMRouter`, announce discovery (`lxmf.delivery`/`lxmf.propagation`/`nomadnetwork.node`), and send/receive, exposed at `GET /api/reticulum/{status,peers,messages/<hash>}` and `POST /api/reticulum/send`. Inbound messages reuse the existing `messages` table (`protocol='reticulum'`); a new `reticulum_peers` table holds the announce-built roster. Deliberately disabled by default: `RNS.Reticulum()` attaches to a locally-running `rnsd` shared instance as a client when one exists, but falls back to opening the RNode/TCP interfaces itself when none is found — until `rnsd` runs as an ordered systemd unit (not yet done), enabling this on every meshpoint boot risked fighting `rnsd` for the radio. Client-attach mechanism live-verified on the deployment Pi (a throwaway script attached to a running `rnsd` instance and exchanged a real LXMF message with `reticulum-meshchat`) before this was built. No frontend panel or Configuration settings card yet — API and persistence only.
- **Fixed: enabling the new Reticulum service crashed startup with `PermissionError: /home/meshpoint`.** `RNS.Reticulum()` was called with no `configdir`, so it fell back to its own default (`~/.reticulum`) — resolved against `$HOME` for the `meshpoint` systemd user, which is `--no-create-home` and has no real home directory to create there. New `config.reticulum.reticulum_config_dir` (default `data/reticulum/rns_config`, under meshpoint's own already-writable `data/` tree) is now passed explicitly. This doesn't need to match `rnsd`'s own configdir (e.g. the `pi` user's `~/.reticulum`) — shared-instance discovery happens over a fixed local port regardless of the attaching client's configdir, which is purely local client-side cache. Live-caught and live-fixed on the deployment Pi.
- **Fixed: enabling the new Reticulum service then crashed startup a second way, `ValueError: signal only works in main thread of the main interpreter`.** `RNS.Reticulum()` was dispatched via `run_in_executor` to keep it off the event loop, but its own `__init__` calls `signal.signal(SIGINT, ...)`, which Python only permits from the main thread — a worker thread can't do it. Now called directly (synchronously) in `start()` instead, same as the rest of this codebase's own one-time blocking hardware/library init at startup (e.g. the SX1302 HAL). Live-caught and live-fixed on the deployment Pi, same session as the permission fix above.
- **Fixed: CI's `ruff check` failed on `src/reticulum/lxmf_service.py`** (`E402 Module level import not at top of file`, x3). The `RNS`/`LXMF` optional-import `try`/`except ImportError` block sat between `logger = logging.getLogger(__name__)` and the module's other `from src....` imports — ruff tolerates a conditional-import `try`/`except` itself, but not plain imports that come after one. Reordered so all real imports are contiguous at the top and the conditional block comes last, matching the pattern ruff expects; verified against the exact CI-pinned `ruff==0.15.1` (a newer local ruff surfaced unrelated findings — `UP045`, `I001`, `BLE001` — that don't apply, since CI deliberately pins to a version from before ruff broadened its default ruleset, per this repo's own CI comment on that line).
- **Fixed: `scripts/install.sh` reinstalled MeshCore CLI on every run even when already present.** Unlike the Meshtastic CLI/esptool checks right above it (`pip3 --break-system-packages`, immediately on PATH), MeshCore CLI installs via `pipx`, which symlinks into `~/.local/bin` — not on this script's own PATH right after installing it, and not guaranteed on PATH on the next run either unless the invoking shell happened to source the rc file `pipx ensurepath` touched. `command -v meshcore-cli` therefore always failed, silently re-running `pipx install` every time (harmlessly caught by pipx's own "already seems to be installed" message, but still wasted work, same idempotency-checks-the-wrong-thing shape as the earlier rtl-sdr fix). Now also checks pipx's own install record directly (`~/.local/share/pipx/venvs/meshcore-cli`).
- **New (opt-in): `rnsd` as a proper systemd service, fixing a real live-reproduced bug — Reticulum messages sent to meshpoint never arrived, with `rnsd` logging repeated `digest received was wrong` RPC errors.** Root cause, confirmed against a documented upstream Reticulum issue: the shared-instance RPC channel authenticates per-configdir, and meshpoint's own `LxmfService` was using a different configdir (`data/reticulum/rns_config`) than `rnsd`'s (a user's own `~/.reticulum`) — outbound sends worked, but the two never shared a valid RPC channel for inbound delivery. Fix: `scripts/rnsd.service` (new, `User=meshpoint`, **not** a dependency of `meshpoint.service` — deliberately just `After=` ordering with no `Wants=`/`Requires=`, since Reticulum stays fully opt-in and meshpoint's core function must never require it) runs `rnsd` from meshpoint's own venv (`rns`/`lxmf` were already dependencies) pointed at that same shared configdir. `scripts/write_rnsd_config.py` (new, runs as the service's own `ExecStartPre`) generates `rnsd`'s interfaces config from `local.yaml`'s `reticulum:` section every start — `ReticulumConfig` gained `rnode_serial_port` (a stable by-id/by-path device, not a raw `/dev/ttyUSB0`) plus radio params defaulting to the already-reserved ch7 frequency (869.463 MHz) from the original concentrator investigation, and `backbone_host`/`backbone_port` (defaulting to the same `node.reticulumnet.nl:4242` community backbone the Heltec V4 companion firmware already uses). `install.sh` gained a new opt-in section (`--skip-rnsd`, same prompted pattern as PlatformIO/RTL-SDR) to install and enable it. Blank `rnode_serial_port` still produces a valid config (TCP backbone only, no RNode interface) rather than erroring.
- **Fixed: a Reticulum peer's known display name could get blanked out by a later, nameless announce.** `record_announce()` unconditionally overwrote `display_name` on every announce from a peer already in the roster, including with an empty string whenever that particular announce had no decodable name — losing a name learned from an earlier announce. Now only overwrites `display_name` when the new announce actually carries a non-empty one; a nameless re-announce still bumps `last_seen`/`aspect` without touching the name.
- **Fixed: `POST /api/reticulum/send` failed with "Unknown destination" for a peer that had genuinely just been messaged.** `send_message()` only ever checked its own local `RNS.Identity.recall()` cache and gave up immediately if empty — but that cache is populated by announces specifically, not by having recently exchanged a message over a Link, so a peer whose most recent announce predates this process's own attach could be truly reachable yet still "unknown" locally (confirmed live: meshpoint received a message from a peer, then couldn't recall that same peer's identity seconds later to reply). Now actively calls `RNS.Transport.request_path()` and retries `recall()` for up to 5 seconds before giving up, same as `reticulum-meshchat` and other real Reticulum apps do — this is correct behavior generally, not just a fix for cold local caches during testing. New admin-only `POST /api/reticulum/announce` + an "Announce now" button on the dashboard's Reticulum page let a stale announce be refreshed on demand rather than only relying on the automatic one at service startup. Live-confirmed end to end on the deployment Pi: script-to-meshpoint delivery, previously stuck at "Unknown destination" on every attempt all session, worked immediately after clicking Announce. The Messages tab's conversation rows are now also clickable to mark them read (`POST /api/messages/conversation/{node_id}/read` — reused as-is from the main Messages page, no backend change needed). The Peers tab's Aspect column now renders as a colored pill (`lxmf.delivery`/`lxmf.propagation`/`nomadnetwork.node`) instead of plain text, reusing MeshCore/Meshtastic's own `mt-badge` color set rather than adding new CSS. "Known Peers" also split into two new stat cards, **People** (`lxmf.delivery` — actual message recipients) and **Infrastructure** (`lxmf.propagation`/`nomadnetwork.node` combined) — the single combined total wasn't distinguishing real contacts from network plumbing. The Peers table now shows only the most recent 100 by default (client-side, since the underlying API has no limit param to match) with a "Show all"/"Show last 100" toggle — the real public-network peer count climbs past 1000+ within a few hours and rendering every row was getting visibly heavy.
- **New: Configuration → Firmware card for flashing real RNode firmware** (`github.com/markqvist/RNode_Firmware`) onto a "dumb modem" board rnsd/meshpoint can drive directly over USB serial — the same role your existing plugged-in RNode plays, not the standalone Heltec V4 companion (a different card, above). Deliberately **not** a port of the browser-side Web Serial flasher `reticulum-meshchat` itself vendors (`liamcottle/rnode-flasher`) — that only reaches devices on the same machine as the browser, which isn't true here (dashboard viewed remotely, RNode physically on the Pi). Instead wraps `rnodeconf` (a CLI bundled with `rns`, already a meshpoint dependency) server-side, same subprocess-streaming pattern every other firmware card here uses. `rnodeconf --autoinstall` is a purely interactive wizard with no CLI flags for board/band selection, so `src/api/routes/rnode_firmware_routes.py`'s `_BOARDS` table encodes the exact numbered-menu answer sequence for each of 13 supported boards (matching the real rnode-flasher web tool's own product list) — extracted directly from the installed `rnodeconf.py` source, not guessed, since a wrong sequence could flash firmware built for the wrong radio chip. One confirmed simplification: `rnodeconf -a` alone flashes firmware **and** bootstraps the EEPROM **and** sets the firmware hash in one run (no separate steps needed) — traced directly from source, not assumed. Two boards (LilyGO T3S3, LilyGO T-Beam) have a genuine SX1276-vs-SX1262 chip ambiguity at their "868/915/923 MHz" option, exposed as two distinct choices rather than guessed. Firmware itself is fetched live by `rnodeconf` (needs internet on the Pi at flash time) — chose not to vendor a pinned copy for simplicity. **Fixed live on the deployment Pi**: the card initially reported "rnodeconf not found" even though `rns` (and its bundled `rnodeconf` console-script) is a real meshpoint venv dependency — `meshpoint.service` doesn't add `/opt/meshpoint/venv/bin` to its own `$PATH` the way an interactively activated venv would, so `shutil.which("rnodeconf")` came back empty. Now resolves `rnodeconf` relative to `sys.executable`'s own directory first (where pip actually installs it, as a sibling of the interpreter) before falling back to a bare PATH lookup. **A second, related fix, also live-caught right after**: `rnodeconf` itself then failed with `PermissionError: /home/meshpoint` — its own config/firmware-cache directory (`~/.config/rnodeconf`) is hardcoded with no override flag, and resolves via `$HOME`, same no-home-directory problem `RNS.Reticulum()` and PlatformIO/arduino-cli already hit for this same `meshpoint` service user. Fixed by overriding just `$HOME` for the `rnodeconf` subprocess (`data/rnodeconf_home`, under meshpoint's own writable `data/` tree) — same fix shape as `meshpoint.service`'s own `XDG_CACHE_HOME`/`PLATFORMIO_CORE_DIR` `Environment=` lines solve for those other tools. **A third issue, live-caught flashing the same physical RNode `rnsd` was already using as its own live interface**: `rnodeconf` couldn't open the port at all, since `rnsd` holds it open continuously and flashing needs exclusive access. The flash route now detects when the target port matches the configured `reticulum.rnode_serial_port` and automatically stops `rnsd` before flashing, restarts it after (with an `is-active` check to confirm it actually came back up) — same release/reconnect pattern the RF Environment companion card already uses for its own live serial connection, just via `systemctl` instead of an in-process service object, since `rnsd` is a separate systemd unit. New sudoers grants (`systemctl stop/start/is-active rnsd`), scoped narrowly like every other line in `config/sudoers-meshpoint`. **Fixed live immediately after**: the release still didn't trigger — `_rnsd_owns_port()` compared the submitted port against `reticulum.rnode_serial_port` as a literal string, but the two are rarely the same alias for the same physical device (e.g. a `by-id` path in `local.yaml` vs. a `by-path` alias the port picker happened to submit). Now compares against every known alias (`device`/`stable_path`/`by_id`/`by_path`) of the actually-matched device instead of one literal string. **Fourth issue, confirmed independent of `rnsd` entirely** (reproduced with `rnsd` manually stopped first — identical failure): `rnodeconf` itself matches its `port` argument against `pyserial`'s own `list_ports.comports()` by exact equality (confirmed from source), which only ever returns canonical `/dev/ttyUSBx`-style paths — never a `by-id`/`by-path` symlink, even though those are equally valid for actually opening the device. Every other flash route in this codebase correctly prefers a stable alias (right for a *persisted* config value), but `rnodeconf` specifically needs the live canonical path instead — the flash route now resolves and passes that. **Fixed: re-flashing an already-provisioned board reported "Failed" even though nothing was actually wrong.** `rnodeconf` correctly refuses to redo an already-flashed-and-provisioned board and exits cleanly — confirmed live — but that exit path prints no success marker, so it was indistinguishable from a real failure. Now recognized as its own outcome (`already_provisioned` in the response) with an accurate status message instead of "Failed." Also added the fix `rnodeconf` itself points at for this case: an **"Erase EEPROM first"** checkbox (`rnodeconf --eeprom-wipe`, non-interactive, confirmed from source) that wipes the EEPROM before flashing, letting an already-provisioned board actually be reinstalled from the dashboard instead of just refusing every time. **Fifth issue, live-caught on a real Heltec V3 that got all the way to actually flashing** (confirming the previous four fixes all worked — rnsd released, canonical path accepted, `$HOME` override held, rnsd reconnected cleanly after): esptool's write failed partway through (`StopIteration` in its own serial reader — a dropped/desynced byte stream) at rnodeconf's default 921600 baud flash rate, a known reliability issue on some boards/adapters at that speed — `rnodeconf`'s own error output recommends exactly the fix applied: `--baud-flash 115200`, now the default for every flash from this card (a few extra seconds for a real reliability win, not exposed as a UI option).
- **New: Reticulum sidebar page** (`GET /api/reticulum/status` shows `Your address`), gated behind `config.reticulum.enabled` — invisible in the sidebar entirely when the companion is off, matching how the Pager/RTL-SDR pages already gate on a plain config flag (`data-requires-config`). Two tabs to start: **Peers** (the announce-built roster — display name, destination hash, aspect, first/last seen) and **Messages** (a flat conversation summary reusing the existing cross-protocol `GET /api/messages/conversations`, filtered to `protocol==='reticulum'` — no new backend endpoint needed). Read-only for now — no compose/send UI or per-conversation thread view yet; that's the "chat" step, deliberately deferred. Live-updates via the existing `reticulum_peer`/`reticulum_message` WebSocket events on top of the usual 15s poll, same hybrid pattern DAPNET's page already uses. Also gained an admin-only **Send** tab (peer picker limited to `lxmf.delivery` destinations + message text, posting to the already-existing `POST /api/reticulum/send`) — a plain compose form to prove the send/receive round trip end-to-end, same shape as DAPNET's own Send tab; still not a full per-conversation chat thread. Live-confirmed end to end on the deployment Pi: a message sent from this tab was received by an independent LXMF client process. The peer picker also gained a search box + clear (✕) button, matching name **or** destination hash — useful since the same display name can legitimately appear more than once (e.g. a repeatedly-restarted test client re-announcing under a new address each time still shows the same name), so searching by the exact hash is the reliable way to pick the right one.
- **New: Reticulum topbar chip**, next to the existing Meshtastic/DAPNET/Pager chips, shown only when `reticulum.enabled` is on. Unlike every other chip (all purely driven by the shared 10s `GET /api/config` poll), this one's live data — a short own-address and a peer count — is runtime service state, not config, so it runs its own separate 15s poll of `GET /api/reticulum/status` (which gained a new `peer_count` field) once actually enabled, started/stopped as the config flag flips rather than left running while hidden. New magenta accent color (`.topbar-reticulum` in `topbar.css`) — every other named accent was already spoken for as either a brand color (Meshtastic/Serial cyan, DAPNET/Pager blue, MeshCore purple) or a status color (green/red/amber), so a sixth simultaneous chip needed a genuinely new hue to stay distinguishable at a glance.
- **New: Configuration → Firmware card for the standalone Reticulum companion (`extra/heltec_v4_reticulum_bron`, Heltec V4).** Unlike the Pager/POCSAG/RF Environment cards, this firmware needs PlatformIO rather than arduino-cli — its `platformio.ini` uses per-environment `custom_variant`/littlefs/symlinked `lib_deps` config arduino-cli's `boards.txt` system can't express — so `scripts/install.sh` gained a second, separate opt-in toolchain prompt/flag (`--skip-platformio`), installed self-contained under `/opt/platformio` (its own venv, `PLATFORMIO_CORE_DIR` set in `meshpoint.service`) for the same `--no-create-home` `meshpoint` service-user reasoning as arduino-cli's own `/opt/arduino-cli`. Single fixed board/environment (`heltec_wifi_lora_32_V4-local-udp`) — no board picker, even though the firmware's own `platformio.ini` defines 32 boards across ESP32 and nRF52 targets this deployment doesn't own. Unlike the other cards, WiFi SSID/password and the Reticulum backbone host/port are this firmware's only run-time settings and they're compile-time `#define`s (`node_config.h`, gitignored — mirrors the other companions' `secrets.h` pattern) with no serial/NVS provisioning path, so "Compile" here also provisions: a form writes `node_config.h` before every build. Both SSID and password are capped at 32 characters (this firmware's own EEPROM-era buffer, `Remote.h`) and validated against C-string-literal injection before being written into the generated header.
- **New: Configuration → Reticulum settings card**, under the sidebar's Companions group alongside MeshCore — until now, `config.reticulum`'s RNode/backbone fields (frequency, bandwidth, TX power, SF, CR, serial port, TCP backbone host/port) were only ever editable by hand-editing `local.yaml`. Enabled toggle, display name, and a serial-port dropdown drawing from the same shared USB-port enumeration every other companion card's picker uses (including a fallback entry when the configured port's board is currently unplugged, so the field doesn't silently blank out from underneath the user). Bandwidth is a dropdown of just the ten values an RNode's SX127x/SX126x radio actually accepts (`PUT /api/config/reticulum` rejects anything else server-side too), rather than a free-form field a typo could quietly break. Saving here only writes `local.yaml`, though — RNode/backbone fields are read exclusively by `write_rnsd_config.py`, which only ever runs as `rnsd`'s own `ExecStartPre`, so a normal "restart meshpoint" does nothing for them. New **"Restart rnsd"** button (`POST /api/config/reticulum/restart-rnsd`, new narrowly-scoped `systemctl restart rnsd` sudoers grant reusing the existing RNode-flasher release/reconnect helper) applies them directly without a full meshpoint restart; enabled/display name changes still need the usual meshpoint restart, called out explicitly in the save confirmation.
- **Fixed: Configuration → MeshCore's "Check for updates" button could report the wrong latest firmware version.** MeshCore tags three separate GitHub releases per version bump (`companion-vX.Y.Z`, `repeater-vX.Y.Z`, `room-server-vX.Y.Z`), each with its own asset list — this button trusted `/releases/latest` directly, which returns whichever of the three GitHub considers most recently published, not necessarily the companion one. The Configuration → Firmware page's own MeshCore flasher card already got this right (`meshcore_firmware_routes.py`, fetches the releases list and picks the newest `companion-`-tagged entry), but that fix never got ported back to this older, separate endpoint (`meshcore_config_routes.py`) — now it uses the same list-and-filter approach.
- **"Check for updates" on Configuration → MeshCore now also links straight to Configuration → Firmware** when an update is available, alongside the existing release-notes link — previously told you a newer version exists with no pointer to where you'd actually go to flash it. **Same fix on Configuration → Serial's own "Check for updates"** (the Meshtastic USB stick equivalent) — identical pattern, same missing link.
- **Fixed: a repeater's GPS sensor reading showed the literal text "NaN" on the Repeaters page.** Cayenne LPP's `gps` type is a composite latitude/longitude/altitude reading, not a single number like every other LPP sensor type this page handles — `_sensorRows()` blindly did `Number(value)` assuming a scalar, which produces `NaN` for an object. Now formats a recognizable `{lat, lon, alt}` (or `latitude`/`longitude`) reading as coordinates, and falls back to an explicit "(unsupported format)" placeholder — for `gps` or any other type — instead of ever leaking a raw `NaN` into the UI.
- **Faster MeshCore USB recovery on a slow-to-boot companion (confirmed live on a TTGO LoRa32).** Two plain reconnect retries in a row (each eating a full 12s handshake timeout) failed with "No response from meshcore node" before recovery finally happened on the reconnect loop's own DTR-triggered hardware reset — evidence that some boards' USB-CDC stack comes up wedged and needs an actual reset, not just more patience. The reset now fires starting on the 1st retry instead of the 2nd, skipping one whole wasted 12s timeout (roughly 41s total recovery down to ~21s in this case). Still never on the very first attempt, so a board that simply answers fine on its own doesn't pay for an unnecessary reset. Note: the reset is a real hardware reboot of the companion board, not just the serial link — its own onboard contact roster needs a moment to repopulate afterward, which is the (benign, self-healing) explanation for a `repeater_poller` "contact not in companion roster" warning landing right after a reconnect.
- **`repeater_poller`'s startup grace period now actually waits for the MeshCore companion to connect, instead of a blind fixed delay from poller-start.** The old flat `sleep(45)` counted from when the poller task itself started, not from whenever the companion actually finished connecting/reconnecting — a companion that took longer than 45s to come up (see the USB recovery fix above) still raced straight into its first poll and failed with "contact not in companion roster." Now waits for the TX client's own `connected` state first (bounded to 180s so a companion that never connects doesn't stall the poller), then an additional 90s (bumped from 45s) before the first poll round, giving the companion's own roster more time to actually repopulate. Confirmed live this doesn't fully eliminate the warning on every single reconnect — a companion that reconnects in ~7s can still have an empty roster 38+ seconds later, since roster population ultimately depends on the target repeater's own advertisement cadence over RF, not anything this process controls — but it meaningfully narrows the window; the existing 3-attempt per-poll retry and the regular recurring poll interval remain the real safety net for whatever's left.
- **`POST /api/auth/login` can now hand back a raw bearer token for non-browser clients**, gated behind a new `X-Meshpoint-Client` request header — sent only by a caller that explicitly identifies as one (e.g. the new companion app, see `flutter/meshpoint_app/`). An ordinary browser login is completely unaffected: no header, no token in the body, cookie set exactly as before. The dual-mode auth contract already documented `Authorization: Bearer <jwt>` as the intended path for non-browser clients (`src/api/auth/dependencies.py`), but until now the only way to actually obtain that token was parsing a `Set-Cookie` header — there was no clean way to get it directly.
- **Fixed: the Messages tab's "new conversation" contact picker hit the live MeshCore USB bus on every single open**, no caching at all. A short 10s in-memory cache now bounds it to ~1 round trip per open instead of one per render.
- **Fixed: MeshCore message-name resolution hit the live USB bus on every lookup instead of SQLite**, holding the companion's serial command channel and able to race an actual outgoing send into a timeout/reconnect loop. Names now resolve from the already-enriched `nodes` table instead.
- **Fixed: setting the MeshCore companion's radio params could silently fail to stick on a cross-band change** (e.g. EU868 to US915) — the companion would sometimes reboot before acking, leaving it on the old band while the UI reported success. Applying a radio change now runs over a dedicated, exclusive connection (detach → set → reboot → reconnect → verify → reattach) instead of the live shared one, matching what real-hardware testing confirmed actually works reliably for a cross-band change. Every radio change now takes a bit longer (typically 15-20 seconds, previously near-instant on the common case) since there's no way to know ahead of time which changes need the recovery path — the save button already shows a pending state for the duration, so this doesn't need a UI change.
- **Fixed: one capture source failing to start (a busy/unplugged port, a misconfigured companion) used to abort every other capture source too** — the concentrator and every unrelated companion went down with it. A single source's startup failure is now logged and skipped; the rest still start normally.
- **Fixed: the Meshtastic USB serial capture source had no reconnect logic at all** — a busy or temporarily-wrong port at startup left it dead permanently, recoverable only with a manual service restart. It now retries in the background with backoff until the port becomes available, without blocking the rest of the server while it waits.
- **Fixed: flashing new firmware no longer falsely reported success when `esptool` actually failed.** The "board finished rebooting and reconnected" messaging used to run unconditionally after a flash attempt, regardless of whether `esptool` actually exited cleanly — a failed flash left the board silently still on its old firmware while the dashboard said otherwise.
- **Fixed: flashing firmware could fight a capture source that was mid-reconnect for the same serial port.** A source that was actively background-retrying a broken connection (not yet showing as "connected") used to skip the stop-before-flash step entirely, since the check only looked at live connection state, not whether a source was matched to that port at all.
- **Fixed: the Configuration → Firmware port picker could silently fail to match a companion configured under a different (but equivalent) port alias** — e.g. `local.yaml` pinned to `/dev/ttyUSB0` while the picker now shows a `by-path` symlink for the same physical device. Matching now checks every known alias of a port instead of one exact string.
- **Configuration → Firmware now shows the currently-installed version before you flash.** Both the Meshtastic and MeshCore cards gained an "Installed" callout in their header — the connected stick/companion's own reported firmware version (and hardware model / build date where available), read on page load and refreshed again right after a successful flash. Previously there was no way to see what a board was already running without leaving the page.
- **Configuration → Serial's port picker now warns before you pin a GPS receiver as a Meshtastic radio.** A u-blox USB GPS can show up in the same port list as a real Meshtastic stick — picking one by mistake fails silently (`gpsd` usually holds the port) and just keeps retrying forever in the background. Ports recognized as GPS receivers now show a **GPS** tag in the dropdown and an amber warning under the field; saving with one selected asks for confirmation first.
- **Fixed: an incoming MeshCore direct message could trigger a live companion contact-list fetch with no cooldown at all.** Several DMs arriving close together (or one contact sending a quick back-to-back burst) could fire this repeated live ~10s USB round trip over and over, holding the companion's serial command channel each time. A 60-second minimum interval between refreshes now bounds it to at most one live fetch per minute, regardless of how many DMs arrive.
- **Fixed: a node's Role showed a raw "ROLE_12" instead of a real name in the node card and node drawer.** Meshtastic added two new roles (`ROUTER_LATE`, `CLIENT_BASE`) since the dashboard's role-name lookup table was last written; both are now recognized like every other role.

### v0.7.9 (July 2026)

First tagged release of the javastraat/meshpoint fork. Adds LoRaWAN sniffing, multi-radio capture, an RTL-SDR web listener, and a dashboard self-update fix, on top of everything merged from upstream's v0.7.7 (backup/restore, RF Environment tab, mesh broadcast cadence, operator tools). Run `install.sh` when upgrading. **Boxes still on v0.7.6:** the dashboard's own updater can't fetch this release — run this once over SSH, then updates from the dashboard work again: `cd /opt/meshpoint && sudo git fetch origin main && sudo git reset --hard origin/main && sudo systemctl restart meshpoint`.

#### LoRaWAN sniffing (SX1302)

- **Passive LoRaWAN capture on EU868.** Listens on five LoRaWAN channels alongside Meshtastic, without interfering with it.
- **LoRaWAN MAC decoder.** Shows join and data-uplink frames (device IDs, frame counts); payloads stay encrypted since we don't have the session keys — this is listen-only.
- **LoRaWAN dashboard page.** New page for devices, recent packets, and stats.
- **Strict isolation.** LoRaWAN traffic is never relayed and never mixed into the mesh node list or telemetry.
- **CSV export on every protocol page.** Export buttons on LoRaWAN, Meshtastic, and MeshCore download the full packet or device history, not just what's on screen.
- **FPort/FCnt show up in the packets log.** These two LoRaWAN columns were always blank; fixed.
- **LoRaWAN packet-detail decrypt state now matches the live feed.** The packet detail popup and the live dashboard used to disagree about whether a packet was decrypted.
- **LoRaWAN packet detail keeps metadata visible when payload keys are missing.** Encrypted LoRaWAN packets without the right keys now still show their header info instead of hiding everything.
- **LoRaWAN Devices and Meshtastic Nodes tabs show a "(N of M)" count** next to the search box, matching MeshCore's Contacts tab. The count updates automatically as you narrow the list down with the search box.
- **Search added to the MeshCore Contacts tab**, matching the search already on LoRaWAN and Meshtastic. It matches against a contact's ID or name, rounding out search being available on all three protocol pages.
- **Fixed: the packet search box sometimes stayed visible on the wrong tab.** Switching from the Devices/Nodes tab back to Recent Packets could leave the search box stuck on screen, still filtering out packets underneath it.
- **MeshCore Contacts no longer paginates.** All contacts show in one list, like the other protocol pages.
- **Search filter added to LoRaWAN Devices and Meshtastic Nodes**, with a clear button and results that persist across auto-refresh. It was piloted on LoRaWAN Devices first, then rolled onto Meshtastic Nodes using the same search widget.
- **Fixed a channel-selection bug on the LoRaWAN service channel.** The Meshtastic service channel now picks its radio chain based on its actual frequency instead of always defaulting to the same one.

#### DAPNET (POCSAG companion)

- **New Networks → DAPNET page.** Captures pages from a connected DAPNET/POCSAG companion board, separate from the older RTL-SDR-based POCSAG decoder on the Listener tab.
- **DAPNET capcode filters.** Two new filter tiers hide routine network-housekeeping pages so real traffic isn't buried in noise; configurable from Configuration → POCSAG.
- **DAPNET only shows in the sidebar once its capture source is enabled.** This keeps the sidebar uncluttered for anyone who hasn't set up a DAPNET companion, matching how other optional features stay hidden until turned on.
- **DAPNET sidebar icon fixed.** The old icon looked like a briefcase, not a pager. It's now a proper pager shape, matching what the feature actually is.
- **Long DAPNET messages no longer get cut off** in the Recent Pages/Capcodes tables. They were being silently truncated mid-sentence by a table layout designed for short LoRaWAN identifiers, not free-text pages.
- **Fixed: the DAPNET page wasn't scrollable.** It was missing from the list of pages allowed to scroll independently, so long tables had no way to be seen in full.
- **`meshpoint logs` no longer shows a fake "perfect signal" for DAPNET**, and now includes the decoded message text. DAPNET pages have no real signal reading at all, but a missing value was defaulting to a number that displayed as a perfect signal bar.
- **Companion firmware and status: new topbar badge** showing each DAPNET companion's callsign, frequency, and board — the same style as the Meshtastic/MeshCore badges. It's hidden entirely until a POCSAG companion is actually configured, the same way the sidebar link only appears once one is set up.
- **Configuration → POCSAG shows live readouts per device** (callsign, frequency, hardware), matching the Serial/MeshCore pages. It shows fewer tiles than those cards on purpose, since POCSAG is fixed-frequency and has no bandwidth or spreading-factor settings to display.
- **Fixed: capcodes newly added to a filter still showed old, already-stored pages.** Adding a capcode to a filter now also purges its already-stored history.
- **Operator callsign is now settable from Configuration → POCSAG**, not only the companion's own web page. Nothing is stored on the Meshpoint side — the callsign lives entirely on the companion itself, the same as saving it directly there.
- **Readout tiles gained a "Web UI" link** straight to the companion's own dashboard. It links to the companion's IP address rather than its network name, since name-based lookup isn't always reliable from a browser.
- **DAPNET status now polls periodically**, showing TX count, last TX result, and uptime, not just a one-time snapshot. Previously this info was only fetched once when the companion first connected and never updated again.
- **The POCSAG companion's web dashboard password is now settable from Configuration → POCSAG.** The password is never shown or logged anywhere in Meshpoint itself, only relayed straight through to the companion.
- **New "Reset Callsign & Password" button** on Configuration → POCSAG for quickly clearing just those two settings. It leaves other companion settings, like screen timeout, untouched.
- **WiFi SSID/password and a reboot button** are now settable from Configuration → POCSAG too — lets a brand-new companion be fully set up without ever opening its own web page. Changing WiFi takes the companion off its current network until it reboots, so it's a separate, more deliberate action from the other quick settings.
- **The companion's own web dashboard gained Hardware and Connection info cards**, plus a callsign/hostname shown before login. These make it possible to confirm a serial-set WiFi change actually worked without ever leaving the companion's own page.
- **POCSAG readout tiles now also show the companion's WiFi network name.** This makes it easy to confirm a serial-set WiFi change actually took effect, right from the Meshpoint dashboard.
- **Fixed: the Web UI link turned an unreadable purple once clicked.** The link had its own default browser link color instead of matching the rest of the readout tile.
- **Fixed: DAPNET pages showed garbled sender/recipient info and had them backwards** in the Dashboard packet feed. Existing pages aren't fixed automatically — a cleanup script is available if needed.
- **Companion firmware can now be built and flashed straight from the dashboard.** A new "Companion firmware" card on Configuration → POCSAG compiles and flashes the DAPNET companion sketch with live progress output, no separate toolchain setup required.
- **`install.sh` now also installs a plain `esptool` command**, needed for flashing spare boards with official Meshtastic firmware. It's a separate, plain command on the system path, distinct from the copy already bundled privately inside the other toolchain install.
- **Configuration → Serial gained a "Meshtastic firmware" card** for turning a spare board into a Meshtastic USB stick straight from the dashboard, with live flash progress. No compiling is needed, since official Meshtastic firmware is already prebuilt upstream.
- **Configuration → Serial can set a connected Meshtastic USB stick's LoRa region**, most useful right after flashing a board fresh (it won't transmit until a region is set). Meshtastic ships with no region set by default, so a freshly flashed board stays silent until one is chosen.
- **Configuration → Serial can also set a stick's Bluetooth settings** (on/off, pairing mode, PIN). This leaves the choice up to whoever's setting up the stick, rather than forcing Bluetooth on or off automatically.
- **Configuration → Serial can also set a stick's modem preset and its own NodeInfo/telemetry broadcast intervals.** None of these are strictly required to get a stick working, but they give full control over a freshly flashed device without needing a separate app.
- **Fixed: the new Region/Bluetooth/Preset controls looked visually inconsistent** with the rest of the app; restyled to match. They'd each been wrapped in their own separate bordered box, unlike every other page in Configuration.
- **Configuration → Serial's per-device settings now sit in two clean sub-cards** ("Modem settings" and "Other settings") matching the rest of Configuration's look. This replaces the earlier flat-field layout with the same card structure used elsewhere in Configuration.
- **Configuration → MeshCore gained a "MeshCore firmware" card**, the same flash-from-dashboard feature as Serial's, for turning a spare board into a MeshCore USB companion. Like the Serial card, no compiling is needed since official MeshCore releases are prebuilt.
- **The MeshCore firmware card can now pick a specific version and flavor to flash, and flash any connected USB device, not just an already-configured companion.** Previously it always grabbed the newest official release, only offered the USB-connectable build, and only let you flash a board already added as one of this box's own companions. Now there's a version dropdown (defaulting to latest, useful for deliberately matching two companions to the same version) and a flavor dropdown (USB, for boards that connect to this dashboard; BLE, for a spare board headed to someone who wants to pair it with the official MeshCore phone app instead). The device picker now lists every currently-connected USB-serial device, so flashing a one-off or a friend's board no longer means adding it as a permanent companion first just to remove it again afterward.
- **The MeshCore firmware card moved to its own Configuration → Firmware page.** Flashing a spare board is a different kind of action than configuring an already-assigned companion's channels and radio settings, so it no longer sits buried inside Configuration → MeshCore's own settings -- it's now a standalone page under the Companions section, alongside the "spare board" workflow generally. Serial (Meshtastic) and POCSAG firmware flashing are expected to join it here later; for now it's just MeshCore's card, moved as-is. **Same-day fix**: the new page briefly showed "Admin access required" even when logged in as admin -- the frontend router's own allowed-routes list was updated for the new page, but a separate server-side list (`identity_routes.py`, what actually decides which sections a role can reach) still didn't know `configuration.firmware` existed. Added it there too. **Same-day expansion**: the Board field only offered this project's own 2 boards (Heltec V3, TTGO LoRa32). Now that flashing lives on its own page, it offers MeshCore's real board catalog instead -- searchable (type to filter, ~30 boards), refreshed live from whichever release+flavor is actually selected rather than a hardcoded list (only ESP32-family boards that ship a self-contained, esptool-flashable file even show up; the ~44 nRF52-family boards that need drag-and-drop UF2 flashing instead are correctly absent, since this route has no way to flash those at all). Also switched from a hardcoded per-board chip type to esptool's own `--chip auto` detection, removing a class of bug this project could never have fully caught anyway (verifying ~30 boards' real chip families would need owning all of them). **Same-day polish**: the Version/Flavor/Board/Device fields were still using the old card's narrow 140px width, clipping real values like board names and release tags; widened to 340px (scoped to this page, not the shared narrow-field style ~30 other fields elsewhere still use), and fixed the gap above the action buttons, which had stayed attached to the Board field after the field order changed instead of the actual last field (Device to flash). **Same-day addition**: both the release list and the USB device list are one-time fetches at page load, not kept live by a periodic poll -- added "↻ Refresh" (Version) and "↻ Rescan USB" (Device to flash) buttons so a MeshCore release published, or a board plugged in, while already on the page shows up without needing to reload it.
- **The Meshtastic firmware card also moved to Configuration → Firmware, under MeshCore's, and picked up the same version/board-search/rescan treatment** -- fulfilling the "expected to join it here later" note above, same day. One real difference from MeshCore, worth knowing: Meshtastic has no Flavor field. MeshCore ships separate BLE-only and USB-only builds per board; Meshtastic's per-board firmware already covers BLE+USB+WiFi together in one image, so there's nothing to pick there -- copying MeshCore's picker shape verbatim would have offered a choice that doesn't exist. The Board field is the same searchable-datalist idea, but pulls from Meshtastic's own real per-release manifest (confirmed live: 129 real board targets) rather than filename-pattern-matching release assets the way MeshCore's does, since Meshtastic ships one manifest file per release listing every board directly. Chip type was never a problem here in the first place -- the manifest's own per-board metadata already names the real MCU, so (unlike MeshCore, which needed `--chip auto` because no such manifest exists) this route always could and still does pass the real chip directly to esptool. Device-to-flash now accepts any connected USB-serial device instead of only an already-configured Serial device, matching MeshCore's card exactly.
- **The POCSAG companion firmware card also moved to Configuration → Firmware, under Meshtastic's** -- completing the plan noted above. Unlike the other two, this one still compiles from source (`extra/pocsag_companion` via arduino-cli) rather than downloading a release, so there's no Version/Flavor field and Compile stays its own step, separate from Flash. **Same-day fix**: the "Device to flash" picker only ever listed already-configured POCSAG companions, and silently defaulted straight to the sole one whenever there was only one — meaning Flash always targeted whatever board was already deployed unless you noticed the (usually hidden) picker and switched it. It's now the same any-connected-USB-device picker as the MeshCore/Meshtastic cards, with a "↻ Rescan USB" button, and always requires an explicit pick.
- **The Meshtastic and MeshCore firmware cards can now upgrade a board in place without erasing its settings.** Flash always ran esptool's `--erase-all`, so re-flashing your own already-configured node to pick up a new version wiped it back to factory defaults every time -- Meshtastic's littlefs partition (channels, module config, node database) and MeshCore's spiffs partition (identity, contacts, channels) both got erased right along with the app itself. A new "Erase everything" checkbox on each card, on by default (unchanged behavior for a spare/foreign board), can be turned off to skip `--erase-all` and leave that partition untouched -- matching the "keep settings" option in Meshtastic's own official web flasher. MeshCore never wrote its filesystem partition as a separate step to begin with (`*-merged.bin` only covers bootloader+partition-table+app, ending well under where its spiffs partition actually sits), so there was nothing extra to skip there beyond the one flag.
- **Configuration cards use more of the screen on phones.** The page and card padding, plus the Firmware page's 340px field cap, were sized for desktop and left a wide unused gutter on both sides of every card on a phone -- narrower now below 480px.
- **Fixed: a failed Configuration data fetch (e.g. the Firmware page's Version/Board lists) used to fail completely silently.** Found live when GitHub's unauthenticated rate limit (60 requests/hour/IP) got exhausted after a heavy firmware-testing session -- the Version/Board dropdowns just stayed empty with no visible error anywhere, since the shared request helper only ever toasted a failure for saves (PUT/POST/DELETE), never for a plain read. Reads now toast the real server error too (e.g. "Error: Could not fetch Meshtastic releases: HTTP Error 403: rate limit exceeded"), across every Configuration card, not just Firmware.
- **DAPNET's Recent Pages/Capcodes tables got two mobile fixes.** Message text no longer wraps awkwardly on narrow screens. Rows are now clickable for a full detail popup, like the other protocol pages already have.
- **Clicking a capcode now shows its full message history.** The Capcodes tab previously only showed the single most recent page per capcode; clicking a row now opens a popup listing every page that capcode has ever received. Clicking any page in that list opens the same full detail popup used everywhere else.
- **New Send tab on the DAPNET page** — sends a POCSAG alpha page through a connected companion straight from the dashboard, with a real success/failure result instead of a fire-and-forget guess. The companion firmware now replies with a definitive result for every serial-triggered send (previously only logged as a plain-text line the dashboard couldn't see), so the Send tab can show "Sent." or the real error (e.g. no callsign configured) rather than assuming it worked. Device picker only appears when more than one POCSAG companion is configured. **Fixed same day**: the Send tab always showed "POCSAG companion not connected" even on a live companion — it was reading the configured-device list from the wrong place (`config.pocsag_serial` instead of the real `config.capture.pocsag_serial`), so it could never actually find a match. **Also same day**: the Send tab is now hidden entirely for the viewer role (matches every other write action in the app — the send endpoint already required admin server-side, this just keeps a viewer from seeing a control they were never able to use).

#### Setup wizard

- **Setup wizard lets you skip upstreaming entirely.** You can now say no to sending data to meshradar.io without needing to enter an API key.
- **Setup wizard can set the device's network hostname to match its device name**, so it's reachable as `<name>.local`. Only offered on a fresh install, not on upgrades.

#### Multi-radio capture (5 networks at once)

- **Multiple MeshCore USB companions** can now be configured at once (up to 4), each labeled and tracked separately, editable from Configuration. Each companion's packets are tagged with its own label so you can tell which physical device captured what.
- **Fixed: labeling a MeshCore companion could silently disable its transmit/status.** The dashboard's lookup for "which companion is connected" only matched an exact name, which broke the moment a companion got a custom label.
- **MeshCore signal metadata** (frequency, bandwidth, spreading factor, hop count) now reported correctly per companion. Each companion now reports its own real connect-time radio settings instead of a shared or guessed value.
- **Simultaneous LoRaWAN + Meshtastic 868 + MeshCore 868/433 + Meshtastic 433** all run side by side on one box. Only Meshtastic traffic is ever relayed onward; every other network stays listen-only.
- **Chat header shows which physical radio a conversation is on** (e.g. "433", "868", "Concentrator"), including several follow-on fixes for missing styling, slow loading, and channel/broadcast conversations. This matters once a box has more than one radio on the same protocol and the usual protocol badge alone can't tell them apart.
- **Fixed: the Messages page headers were invisible** on real deployments — the whole panel was sized one topbar too tall. Opening a conversation would push both the chat header and sidebar header up out of view with no way to scroll back to them.
- **Channel pills are now per-channel, not shared across a whole protocol.** With two same-band companions, every channel used to show the same (sometimes wrong) badge.
- **Fixed: the topbar chip row didn't wrap on narrow/mobile screens**, so extra chips could run off-screen. A second MeshCore companion or Meshtastic stick's chip could end up completely unreachable on a small screen.
- **Fixed: concentrator Meshtastic transmissions were invisible to real Meshtastic radios** — a wrong radio setting meant sent messages, replies, and adverts never actually reached the mesh, even though everything looked fine locally. The dashboard showed messages as sent successfully the whole time, masking the problem until it was checked against a real radio.
- **Fixed a real regression caught by the test suite** after refactoring how companion names are stored and applied. The automated tests caught it before it ever reached a live deployment.
- **Fixed: a blank second serial-device row could crash startup.** Saving the Meshtastic USB serial list with an empty "Device 2" row persisted `serial_port: null`, which auto-detects on start — colliding with whatever port Device 1 already had exclusively locked and crashing the pipeline. Blank rows among 2+ configured devices are now dropped on save instead of persisted as an ambiguous auto-detect entry (a single device with no port is still valid auto-detect).

#### RTL-SDR web listener (Radio tab)

- **Browser radio via RTL-SDR dongle.** Stream live FM/AM/etc audio in the browser with tuning, squelch, gain, and level controls.
- **RDS on broadcast FM.** Shows station name, RadioText, and signal quality while tuned to FM.
- **Two radio faces.** A digital and an analogue skin, your choice persists per browser.
- **Preset stations.** Favorites, categories, and search across FM, PMR446, marine, airband, and ham presets.
- **Real-time VU meter.** It reads live audio levels straight in the browser, instead of polling a slower loudness estimate from the server.
- **Clean retunes.** Fixed a "device busy" error on fast channel switches.
- **P2000 and Pagers tabs.** Decode live Dutch emergency dispatch (P2000) and general pager (POCSAG) traffic. Since the dongle can only tune one frequency at a time, only one Listener tab can be active — the others clearly show which one is busy.
- **POCSAG tab.** A dedicated tab for POCSAG paging traffic on its own frequency.
- **Cleaned up the skin toggle and status indicators** so they only show on tabs where they're relevant, and busy/idle states read clearly. These controls previously kept showing on tabs like P2000 or POCSAG even though those tabs have no skin or on-air concept of their own.
- **Sidebar shows when the RTL-SDR dongle is in use**, from anywhere in the dashboard. A badge on the RTL-SDR sidebar item names which tab currently holds the dongle, so there's no need to open the Listener page just to check.
- **RTL433 tab.** Decodes weather stations, tire-pressure sensors, and hundreds of other short-range devices.
- **Fixed: frequency display was rounding away real precision** on some tabs; now consistently shows 4 decimal places everywhere. The POCSAG tab in particular was rounding its frequency down to 3 decimal places, silently losing a real digit.
- **Mini radio player in the sidebar.** While FM radio is playing, a compact player (station name, mute, stop) stays visible on every page, not just the Radio tab.
- **DAB+ tab.** Browser playback of Dutch DAB+ digital radio, with a channel/station picker, favorites, and live signal quality. Went through several rounds of live tuning to confirm the right channel presets for this location.
- **ADS-B tab.** Live aircraft tracking from 1090ES transponder signals, shown as a table and on a live map with flight trails, aircraft type/registration/route lookups, and photos where available.
- **Start-listening buttons now grey out once already running**, across P2000/Pagers/POCSAG/RTL433/ADS-B. Previously the button only disabled when a different tab held the dongle, so it stayed clickable while your own tab's listener was already active.
- **ADS-B flight detail popup**, showing registration, aircraft type, operator, route, and photo when available, plus flight trails on the map and aircraft dropping off the map once they go stale. The registration, type, and route lookups come from two free public aircraft databases, not from the radio signal itself.
- **`dab_channel_scan.py` now records each station's unique ID, not just its name**, fixing occasional failures to auto-play a favorited station. A station's broadcast name can carry small formatting differences between scans, but its ID stays stable, so matching by ID is far more reliable.
- **DAB+ Config page can now run a channel scan itself, with live output** — previously this required SSH access. A Full scan button covers every channel, or specific channels can be picked for a faster targeted rescan.
- **Clear button added to P2000, Pagers, POCSAG, and RTL433**, to clear the on-screen message history without stopping the listener. Previously the only way to get rid of old messages was to stop the listener entirely or reload the page.
- **"Hide idle frames" checkbox added to P2000, Pagers, POCSAG, and RTL433**, to filter out structural noise frames that aren't real messages. POCSAG in particular can flood the log with routine filler frames that carry no real message text.
- **DAB+ Config tab.** Shows every channel a scan has found content on, with an editable display name per channel; later extended to also list known stations per channel and support playing/favoriting them directly from this list.

#### Roles and access

- **Login page no longer prefills the username.** Both fields now start empty on every visit to the login page.
- **Role permissions now correctly cover LoRaWAN, Meshtastic, MeshCore, and RTL-SDR pages.** These sections were missing from the permission lists behind each role, which could affect how future access gating on those pages behaves.
- **SDR start/stop/tune actions are now properly admin-gated too** — previously any logged-in viewer could retune the dongle or stop a running decoder. This closes the gap across the RTL-SDR, DAB+, and pager listener tabs; the read-only status views stay open to viewers as before.

#### Hardware page and band spectrum

- **Band spectrum card on the RF Environment page.** Sweeps the whole radio band every 5 minutes and shows a spectrum chart with LoRaWAN/Meshtastic/MeshCore channel markers overlaid.
- **Fixed: spectrum scan sometimes reported peak signal below the median** on this hardware, throwing off the noise-floor reading. The scan data came back in the opposite order this code expected, which flipped which readings counted as the floor versus the peak.
- **Concentrator channel plan visible on the Hardware page.** A new card lists every radio channel's frequency, bandwidth, and settings.
- **Concentrator FSK support, now wired to real capture and reachable end-to-end from the dashboard (still experimental — not yet deployed/tested as a real production pager network).** The SX1302's dedicated FSK IF chain (ch9) — genuinely independent hardware from the LoRa channels — can be enabled via a new `radio.pager_enabled` config flag (off by default). When on, the concentrator also listens on 869.4625 MHz with its own sync word. No effect on any existing deployment unless this flag is explicitly turned on. **Fixed: the flag had no effect at all under the real dashboard service, for two separate reasons found one after the other.** First, `src/api/server.py` keeps its own separate copy of the concentrator-source wiring (used by the actual FastAPI app) distinct from the one in `src/main.py` (CLI-only standalone mode) — only the latter got the new flag threaded through initially. Second, and the real reason it still didn't work on any TX-enabled deployment (this one included) even after that fix: `server.py` also monkey-patches the concentrator source's `start()` method entirely (`_inject_tx_gain_into_source`, needed to slot TX gain LUT configuration into the right place in the startup sequence) — a *third* copy of the startup logic that bypassed the real `start()` method (and its FSK wiring) completely. Both copies now configure the pager channel when the flag is on. **The pager channel is now also visible as a 10th row on the Hardware page's Concentrator Channels card** (`ch: 9`, protocol "Pager", its own frequency/sync word/datarate), shown as On/Off following `radio.pager_enabled` — always listed, same as the disabled ch5-7 rows, so it's visible before as well as after the flag is turned on. **The pager's frequency and sync word are now editable from Configuration → Radio (Pager)**, a new `PUT /api/config/radio/pager` route, instead of being fixed constants — bounded to the ETSI EU868 "sub-band P" window and validated against RF1's real anchor frequency (rejects a value the hardware couldn't actually tune to, e.g. on a non-EU868 region) before saving. RF chain assignment stays fixed (`local.yaml`-only), since the validated frequency range only makes sense on the chain it's already anchored to. **TX support added to the HAL wrapper (internal, not yet reachable from anywhere real).** New `SX1302Wrapper.send_fsk_packet()` mirrors the existing RX-side `configure_fsk_channel()` — builds and sends one FSK frame, reusing the sync word already set for RX (the HAL bakes it into the TX frame automatically, no separate TX sync word call needed, unlike LoRa's `set_tx_syncword()`). Always transmits on RF chain 0 regardless of which chain ch9 receives on, since TX is only physically enabled on RF0 on this hardware (confirmed against both `_configure_rf_chains()`'s own `tx_enable` flag and the existing Meshtastic TX path, which does the same thing for the same reason). Nothing calls this yet — no dashboard "send a test page" button, no Heltec firmware to receive it. **A real Pager page now exists** under Networks (sidebar + topbar chip, both hidden unless `pager_enabled`), mirroring the DAPNET page's shape: Inbox and Outbox tabs backed by a new `GET /api/pager/messages` route, and an admin-only New Message tab wired to a new `POST /api/pager/send` (uses the TX support above). Since there's still no real over-the-air protocol, every message shown or sent is treated as plain UTF-8 text with no envelope — the concentrator's FSK receive adapter now decodes raw bytes as text instead of storing them undecoded, so Inbox actually shows something readable. Outbox is a genuinely separate history from Inbox (not an echo, unlike DAPNET's serial companion) since there's no over-the-air loopback to reflect a sent message back into the receive path — the send route stores its own row. "Sent" only ever confirms the concentrator hardware accepted the transmission; it's stored with a `status` field (see the real ACK scheme added later in this entry, which extends this exact field rather than requiring a schema change). **First cut of the actual pager device firmware** (`extra/pager_client/pager_client.ino`, Heltec WiFi LoRa32 V3 + RadioLib) — a standalone two-way pager talking directly over the air to the concentrator's ch9, not a USB companion. Radio parameters (frequency, sync word, bit rate, deviation, bandwidth) are hardcoded to match the concentrator's own settings exactly; whitening encoding and CRC settings were checked against the real SX1302 HAL source rather than guessed, since a mismatch there would silently break the link. One PRG button drives idle/menu/send states with a small set of canned messages (no keyboard on this hardware). Compile-verified clean (arduino-cli, zero warnings) — not yet flashed or tested on real hardware. **Configuration → Firmware gained a fourth card** to build and flash `pager_client.ino` straight from the dashboard, same arduino-cli mechanism as the POCSAG companion card — simplified since this sketch has only one board (no board picker) and no USB link to Meshpoint to pause/resume around a flash (it's a standalone over-the-air device, not a companion). **Fixed: the pager's "SF" column showed a nonsensical "SF4800"** (a raw FSK bitrate, not a spreading factor) on the main Packets table and the packet detail popup — both now show `4800bps` for pager rows instead, matching the same fix already made to the concentrator's own TX log line. **The Pager page's Inbox/Outbox rows now open the same packet detail popup** every other protocol's tables already use. Also moved the **Pager** sidebar entry above **DAPNET**. **Fixed: pager packets showed "Source: pager"/"pager_tx" in the dashboard instead of "concentrator"** — a real inconsistency (caught live) with how LoRaWAN/Meshtastic packets from the exact same hardware show their source. `capture_source` is now `"concentrator"` for every pager packet, sent or received, matching the rest of the concentrator's traffic; the coordinator now routes pager packets by `protocol_hint` instead of the old `capture_source` string match, and Inbox/Outbox are now split by `source_id` (this device's own vs. anything else) rather than the old made-up "pager"/"pager_tx" tags. **New `scripts/clear_pager_packets.py`** (mirrors the existing `clear_dapnet_packets.py`) to wipe all pager Inbox/Outbox rows from the database in one go, dry-run by default. **Real addressing added: every pager message now carries a real `from`/`to` capcode**, POCSAG-style (plain integers, e.g. a real DAPNET capcode as "from", or a shared address like 911 multiple pagers listen on for broadcasts). Frames are JSON envelopes (`{"from":...,"to":...,"text":...}`, same convention DAPNET's own serial protocol already uses) instead of bare text. A new `radio.pager_capcode` config field (Configuration → Radio → Pager) is this device's own address — required before it will transmit at all (mirrors `pocsag_companion.ino` refusing to transmit without a callsign), and pure software (no restart needed, unlike the channel's other settings). This also properly solves the self-echo problem noticed live earlier (the concentrator briefly hearing its own transmission) — a received message whose `from` matches our own capcode is now dropped before it's ever stored or shown, instead of a fragile timing/RSSI heuristic. `pager_client.ino` listens on one or more capcodes (its own number plus any group/team addresses) and the fixed 911/112 emergency broadcasts, and only surfaces messages addressed to one of them. **Fixed: the packet detail popup's Payload section was missing `from`/`to`** for pager messages (only showing `text`) — display-only, the real over-the-air JSON and the popup's own Mesh section already had them correctly; the popup's own reshaping step just wasn't updated when `from`/`to` were added to the API response. **Per-unit capcodes can now be programmed straight from the dashboard instead of hand-editing the sketch.** The pager firmware card gained a "Capcodes to program" field (comma-separated, so one physical unit can answer to a personal number plus one or more group/team addresses at once) — Compile now rewrites `pager_client.ino`'s `MY_CAPCODES[]` on disk with these values, and `SEND_TO_CAPCODE` with this box's own already-configured `radio.pager_capcode`, before invoking `arduino-cli` (same "rewrite a source placeholder before compiling" approach the POCSAG card's board picker already uses). The 911/112 emergency addresses stay hardcoded in the sketch since they're not per-unit. Compile now also refuses (400) if this box's own `radio.pager_capcode` isn't set yet, matching the send-message route's existing guard — otherwise a pager could get flashed with `SEND_TO_CAPCODE` silently baked in as 0, a base-station address nothing listens on. **Configuration → Radio (Pager)'s own "My pager capcode" field is now guarded client-side too** (whole number, 0-4294967295), matching the sync-word field's existing hex validation right below it, instead of relying entirely on the backend's range check for feedback. **Fixed: the Hardware page's Band Spectrum chart drew the pager channel's marker line in a dull fallback gray with no legend entry**, and labeled it `L9` (implying LoRaWAN channel 9, which it isn't — ch9 is independent FSK hardware, not part of the LoRaWAN plan). Gave it its own color and a "Pager" legend swatch alongside LoRaWAN ch/Meshtastic/MeshCore, and relabeled its marker `PG` to match the existing `MT`/`MC` short-label convention instead of the misleading `L`-prefixed one. **Fixed: the Pager page's Inbox/Outbox tables truncated the Time column** ("Aug 3, 1…" instead of "Aug 3, 18:51") — the tables reuse DAPNET's own table CSS class for consistent styling, but their new From/To capcode columns use a `col-id` width class that was never given an explicit width scoped to that shared class (only a differently-named DAPNET table had one), which threw off `table-layout: fixed`'s column math for the whole row and squeezed Time down. Both tables now render full timestamps like every other protocol's tables already do. **`pager_client.ino` gained WiFi/mDNS/OTA and a small web dashboard**, ported from `pocsag_companion.ino`'s own (minus NTP and the callsign/licensing gate, which don't apply here — ch9 is ISM-band FSK, not amateur radio spectrum). Entirely best-effort and optional: with no real WiFi credentials configured the pager still works exactly as a standalone RX/TX device, no network required. Once connected, it's reachable at a per-unit `pager-<capcode>.local` hostname (so more than one pager on the same network doesn't collide), reflashable over WiFi via ArduinoOTA (password-gated), and serves a password-gated single-page dashboard at `http://pager-<capcode>.local/` — live status (its own capcode(s), who it reports to, WiFi/heap/uptime), the last received message, an in/outgoing log, a free-text send form (lets a browser trigger a send, not just the physical button — the same cross-thread handoff discipline `pocsag_companion.ino`'s own `/api/send` already established, so the radio is still only ever touched from `loop()`), and a WiFi-credentials card (applied on next reboot). Compile-verified clean (arduino-cli, zero warnings, flash usage 408KB → 1.17MB from linking in WiFi/AsyncWebServer/OTA). **First real hardware flash and live confirmation**: a physical Heltec V3 unit was flashed and successfully sent/received real over-the-air pages against the deployed concentrator — capcode addressing, self-echo filtering, and RSSI reporting all confirmed working correctly in the Pager page's live Inbox. **The OLED now auto-blanks after an idle timeout** (real `DISPLAYOFF` command, not just cleared pixels, so it genuinely saves power on this battery-powered device), ported from `pocsag_companion.ino`'s own display-power handling — runtime-settable from the web dashboard's new "Screen Timeout" card (0 = never blank), persisted across reboots. A short button press from idle (previously a no-op) now wakes the screen back up in addition to its existing role in the canned-message menu, since this device's single button has no room for a dedicated manual on/off toggle the way `pocsag_companion.ino`'s separate BOOT button provides. **Idle/menu screens redesigned with a status bar and real word-wrap.** A shared top bar shows the unit's own capcode plus small vector WiFi and new-message icons (hand-drawn from `Adafruit_GFX` primitives, no bitmap asset) — the envelope only lights up for a message that arrived while the send-menu was open (which deliberately doesn't interrupt it), since the idle screen itself already shows a message the instant it arrives. **Fixed: message text was wrapping mid-word** ("emergency" splitting into "emergenc"/"y" on a real device, per a live photo) — `Adafruit_GFX`'s own auto-wrap breaks at the screen edge character-by-character; a real word-aware wrap now breaks at spaces instead. The idle screen also shows a relative "Xm ago" timestamp for the last message rather than a wall clock (a real clock would need NTP, deliberately not run on this device otherwise). **A boot screen** ("LoRaPager" branding plus this unit's own capcode and frequency) now shows during startup instead of a bare "Pager starting..." line. All of this UI work is compile-verified only — not yet confirmed on the real OLED. **Real ACK delivery confirmation added, replacing the long-deferred placeholder.** Every message the dashboard sends now carries a 16-hex-char `id` in its JSON envelope (same format as every other packet's `packet_id` in this app, chosen over a shorter id after weighing it — the airtime cost of the extra bytes is negligible at 4.8kbps, and a special shorter format just for pager would look inconsistent next to every other protocol's packet_id in the same packet detail popup); `pager_client.ino` echoes that same id back the moment it accepts a message addressed to it, as a small ACK envelope (`{"from":...,"to":...,"ack_id":"..."}`, no `"text"`) — coordinator.py matches an incoming ACK straight back to the original Outbox row via a plain `packet_id` lookup (`PacketRepository.update_pager_status()`) and flips its `status` from `"sent"` to `"acked"`, without ever creating a new Inbox row for the ACK itself (same "protocol control frame, not a message" treatment the self-echo filter already gets). The Send tab's Outbox now shows a distinct green "Acked" badge once that lands, versus the neutral "Sent" badge beforehand. Verified with real logic tests, not just syntax checks: the adapter's id/ack-frame handling (extracted and run directly, both directions plus the old-firmware/no-id fallback), the status-update SQL against a real temporary SQLite DB built from the actual schema, and the coordinator's ack-matching branch (extracted from the real method source and exercised standalone) confirming it correctly leaves the pre-existing self-echo filter and normal message storage untouched. **Live-confirmed on real hardware the same day**: a message sent to the pager's own real capcode and one sent to the 911 emergency broadcast both correctly flipped to the green "Acked" badge, while deliberately-wrong test addresses nothing was listening on correctly stayed at "Sent" with no false ack — the full round trip (dashboard embeds an id, pager receives and replies, coordinator matches it back, Outbox updates) confirmed working end to end, not just compile-verified. **`pager_client.ino` gained a real multi-screen menu (Inbox / Outbox / Send / Settings)**, replacing the old design where long-hold from idle jumped straight into the canned-message picker as the only destination. Same two gestures as always — short press to cycle, long-hold to select — just dispatched across more screens: long-hold from idle now opens the top-level menu, Send is one of four items instead of the only one, Inbox/Outbox are scrollable lists of received/sent messages pulled from the same ring buffer the web dashboard's own `/api/log` endpoint already reads (no separate on-device history needed), and Settings is a read-only status readout (capcode, who it reports to, WiFi state, RX count). Any non-idle screen now times out back to idle uniformly, doubling as the only "back" gesture since there's no dedicated back button. The scrollable-list visual (previous/current/next rows + a right-edge scrollbar) is modeled on a linked example project's design — its actual button-handling code wasn't reusable (built for 3 physical buttons and a different OLED library), so only the visual idea carried over, reimplemented natively for this device's single-button gestures. Compile-verified clean (arduino-cli, zero warnings) — not yet confirmed on the real screen.
- **Hardware page: Meshtastic settings unified into one card.** The separate Channels card is gone, and its channel list now lives inside the same Meshtastic Configuration card.
- **MeshCore Companion card shows firmware version**, with a hover for model and build date. Older companion firmware only reports a bare version number, while newer firmware also includes the model and build date.
- **"Check for updates" button next to the firmware readout** compares against the latest official MeshCore release. It's a manual, on-demand check rather than automatic background polling, since companion firmware only changes when the device is physically reflashed.
- **Serial (Meshtastic USB) card gains live readouts per device** — node ID, name, region, settings, firmware, hardware model. This mirrors the same live readouts the MeshCore Companion card already showed.
- **Serial and MeshCore Companion cards brought to near-parity**, so both show the same set of live readouts (frequency, bandwidth, TX power, firmware, hardware, etc). Region stays Serial-only, since MeshCore configures raw radio settings directly rather than using Meshtastic's named-region system.
- **Serial card gets a "Check for updates" button too**, matching MeshCore's. It checks each connected stick's firmware against the latest official Meshtastic release.
- **MeshCore's USB sources card now shows live readouts per companion**, not just the primary one — previously a second or third companion showed nothing. Each companion now reports its own connection state and radio info independently.
- **Every MeshCore companion can now be renamed and adverted independently**, not just the primary one. Previously only the first configured companion could be renamed at all.
- **Topbar now shows one MeshCore chip per companion**, matching how Meshtastic USB sticks already work, with several follow-on styling and ordering fixes. Meshtastic and MeshCore chips are now also grouped together by protocol instead of interleaved.
- **Meshtastic USB serial devices can now be renamed from the dashboard** — useful since these sticks have no Bluetooth app path for renaming. This is the only practical way to rename them, since the official Meshtastic app's usual Bluetooth path doesn't apply to a USB-only stick.
- **Meshtastic and MeshCore tabs' packet tables gain a Frequency column**, useful now that both protocols can run on two bands at once. This makes it possible to tell which physical radio a packet came from directly from the packet table, not just the Dashboard feed.
- **Serial port fields now suggest connected USB devices** and prefer stable, reconnect-proof device paths over ones that can shift around. Went through several rounds of refinement: filtering out unrelated onboard ports, clearer labels, and warnings when a port is already used by another device.
- **`install.sh` skips reinstalling tools that are already present**, speeding up repeat installer runs. This covers rtl_433, the DAB+ decoder, and the Meshtastic/MeshCore command-line tools, which previously reinstalled on every single run.
- **Fixed: MeshCore packets could be stored under the wrong companion's label**, masking which physical companion actually captured them. A hardcoded label meant every packet looked like it came from an unlabeled companion, even on boxes running two or more.
- **New Stray Frames card on the RF Environment page**, showing radio frames that don't decode as any known protocol, for diagnostics. Previously these frames simply vanished with no trace; now up to 500 recent ones are kept in memory for inspection.
- **Fixed: the "no scan yet" placeholder message on the channel histogram sometimes stayed visible after a real scan loaded.** It could overflow past its own box and spill into whatever card sat below it on the page.

#### Stats and node insights

- **Fixed: charts and node history could silently stop updating once a device's history grew large enough.** Long-running charts now always show the full history, evenly sampled, instead of quietly truncating.
- **Mesh topology graph.** A new Topology page draws the mesh as a live, interactive graph — nodes colored by protocol, edges from real traceroutes/receptions/neighbour reports — with a map view, filters, and click-through to node details. Updates live as new data comes in.
- **Recent packets shown in the node drawer**, for both Meshtastic and MeshCore nodes. Opening a node now shows its last several packets alongside its existing metrics history.
- **Near-field packets no longer skew signal stats.** Readings from a node sitting right next to the antenna no longer distort the "best signal" figures.
- **Network totals no longer capped at 500 nodes.** The Stats page and CLI report were both silently under-counting nodes, positions, and packets on larger installs.
- **Total Packets tile now shows 24h / total**, matching the Nodes Discovered tile's style. This pairs the last day's activity with the all-time count in one glance.
- **Fixed: "Farthest Direct Signal" could show an imported repeater** instead of a genuinely direct reception. Historical data imported from a repeater's own neighbour list was being counted as if this box had heard it directly itself.
- **Range card subtitles now say more precisely what they measure.** One subtitle in particular was easy to misread as protocol-specific when it actually combines every network this box listens to.
- **Fixed: "Farthest Direct Signal" could miss genuinely direct Meshtastic contacts**, and in one case showed an implausible 743 km "direct" reading. It's now based purely on live session data, which is more conservative but honest — it can read "--" right after a restart until a real direct reception comes in.
- **Fixed: a node with no GPS fix could win "Farthest via Meshtastic".** A node that hasn't gotten a GPS lock yet reports position (0, 0) instead of no position at all, which looks exactly like a real reading at "Null Island" off the coast of Africa — thousands of km from any real deployment, so it was winning the farthest-node record by default. All three "farthest" stats (Direct Signal, via Meshtastic, MeshCore Contact) now reject that (0, 0) sentinel and share the same distance sanity cap, instead of each one having its own inconsistent checks.
- **Fixed: the "Avg Signal Quality" donut on the Stats page never showed its actual number**, just an empty ring. The dBm reading was being computed correctly the whole time; the chart code just never had the piece that draws text in the middle of the ring, unlike the two other donuts on the same page, which already did.
- **Fixed: mains/USB-powered Meshtastic nodes (like this concentrator itself) could show a nonsensical "101%" battery reading.** Meshtastic firmware uses `battery_level: 101` as a documented sentinel meaning "externally powered, no battery attached," not a real percentage — now shown as "🔌 Powered" on node cards, the node drawer, the packet feed, and the packet detail modal, and excluded from the battery history chart so a powered node doesn't draw a spike above the 100% axis.
- **Fixed: node cards showed a magnifying-glass icon for low battery, and reused the plug icon for "medium" charge.** Both were bugs: the low tier's emoji codepoint was an off-by-one typo unrelated to batteries, and the medium tier's plug icon collided with the new "Powered" chip above once both existed in the same file. Battery now uses the same green/amber/red severity-color chips signal strength already does (>50% / 26-50% / ≤25%), with a proper low-battery icon at the bottom tier — 🔌 is now used only for "Powered."

#### Configuration and server

- **Named, revocable API keys for read-only status endpoints**, so tools like Home Assistant or Prometheus can authenticate without a full dashboard login. Each key is scoped to just metrics/status data, never configuration changes.
- **Fixed: fresh installs could crash on the config page** due to a blank config value being treated as invalid. A brand-new install's config file could have an empty value that the settings page didn't know how to handle.
- **Installer now installs all the build dependencies needed for fan/LED/button support**, so a fresh install no longer fails partway through. These packages were previously documented in the troubleshooting guide but missing from the installer itself.
- **Installer sets up RTL-SDR support end to end** — driver conflicts, permissions, and the RTL-SDR library are now all handled automatically. Previously this all had to be done manually on every box, including working around a kernel driver that would otherwise claim the dongle before Meshpoint could use it.
- **Installer builds redsea**, giving the FM listener RDS station/radio-text decoding. This is what lets the Radio tab show station names and scrolling text while tuned to FM.
- **Installer sets up mDNS**, so a fresh box is reachable as `meshpoint.local` without knowing its IP. Previously an IP address was the only way to reach a brand-new box before it had a fixed address.
- **Fixed a rare channel-hash mismatch** that could route messages to the wrong channel when config was reloaded in a different order. The inbound and outbound hash calculations could disagree about which hash belonged to which channel, depending on load order.
- **Installer builds multimon-ng**, the decoder behind the POCSAG/pager tabs. It's built from source rather than an outdated package, since the project's older build system is no longer available in current Raspberry Pi OS repositories.
- **Installer installs rtl_433**, a generic short-range sensor decoder (dashboard integration not yet built). It covers weather stations, tire-pressure sensors, and hundreds of other short-range devices, though there's no dedicated dashboard tab for it yet.
- **Installer installs the Meshtastic and MeshCore CLI tools**, handy for admin debugging from the Pi's own shell. Meshpoint itself doesn't use these tools directly; they're just there for manual troubleshooting.
- **Installer adds a system-info banner on login.** Every SSH or console login now shows a quick splash of OS, uptime, CPU temperature, and memory info instead of a plain prompt.
- **Quieter boot log.** MeshCore contact sync no longer floods the log with the full roster on every boot.
- **Startup banner now shows one line per capture source**, with each radio's real frequency plan. Previously the banner only showed a single frequency, even when several radios were actually running.
- **Web server port is now set in config**, rather than hardcoded, with a safe fallback if the configured address can't be used. If the configured address can't be bound for any reason, the dashboard falls back to a default address instead of failing to start.
- **Relay burst size and RSSI filters are now editable from Configuration → Transmit.** These settings previously required hand-editing the config file even though the underlying feature already existed.
- **MeshCore channel limit raised from 7 to 40.** This matches the number of channel slots a MeshCore companion can actually hold.
- **Removed a handful of unused API endpoints** that nothing in the dashboard or CLI actually used. These were left over from earlier versions of features that have since been replaced by other endpoints.
- **Prometheus metrics gets its own Configuration page**, no more hand-editing config files to turn it on. This was the last major settings section without its own page in the dashboard.
- **Configuration sidebar reorganized into labeled groups**, and a new POCSAG companion config page was added. The previously flat list of config pages is now split into Companions, Network, Hardware, and System groups.
- **Configuration → MeshCore can now change a companion's radio frequency/bandwidth/settings directly from the dashboard.** It offers the same list of official MeshCore region presets as the command-line tool, without needing to stop the whole service to apply a change.
- **Fixed: a MeshCore companion whose command channel silently died could get stuck "connected" forever**, blocking every dashboard action against it until a manual unplug. Ongoing reception could mask the problem, since the health check skipped its own recovery step whenever there'd been recent activity.
- **Fixed: MeshCore reconnect attempts could sometimes run twice at once**, causing extra radio resets. Two separate triggers could each start their own reconnect at the same time, both resetting the same physical connection.

#### CLI

- **`meshpoint report` works again.** It had been broken since login was added to the API.
- **`meshpoint report` now covers all networks**, not just the primary radio. It now shows packet counts, node counts, and frequency/status for every configured protocol and capture source, not just one.
- **`meshpoint report` now also lists Meshtastic USB serial sticks.** Previously a connected serial radio produced no line at all in the report, even though the dashboard already knew about it.
- **`meshpoint report` no longer merges two physically separate Meshtastic networks into one stat line** (e.g. a concentrator and a USB stick on different frequencies). Each radio now gets its own line, since two sticks on different frequencies are really separate meshes that can't talk to each other.
- **`meshpoint meshcore-radio` now offers the full official list of MeshCore region presets** (20 regions), instead of just three. The list is transcribed directly from the official MeshCore app's own picker, so the presets match what a real MeshCore user would choose.
- **`meshpoint report` now lists the DAPNET/POCSAG companion too**, matching the treatment MeshCore and Meshtastic serial sticks already got — packet count and unique capcodes in PROTOCOLS, and USB port/connection state/callsign/board in CAPTURE SOURCES. Previously a connected pager companion produced no line at all, even though its packets already counted toward the RX Traffic totals.

#### Dashboard and UI

- **Node names now show in the Meshtastic packets feed**, instead of bare IDs; matched the page layout and packet-type colors across all three protocol pages. The MeshCore and LoRaWAN pages already showed names this way; this brings the Meshtastic feed in line with them.
- **Fixed: the "Add to Home Screen" app icon looked smaller than every other icon next to it.** Also added proper Android/Chrome home-screen support, not just iOS.
- **Fixed: reloading on any page other than Dashboard briefly flashed the Dashboard page before jumping to the real one.** This happened because the Dashboard page was the only one that started visible by default, while every other page waited for the rest of the app to finish loading before showing itself.
- **Tab switch added to all protocol pages** — one panel with Recent Packets / Contacts / Nodes / Devices tabs instead of two stacked tables. Both views keep refreshing in the background, so switching between them is instant.
- **Messages tab now shows overheard DMs by default**, so a repeater-only box's Messages tab doesn't look empty. A box mostly used as a repeater or observer sees almost entirely overheard traffic, which previously stayed hidden until manually toggled on.
- **Favorite channels in the Messages tab.** Star a channel to pin it to the top of your own view.
- **MeshCore channel order is now editable from Configuration → MeshCore.** Up/down arrows next to each channel let you reorder them, with Public always staying first.
- **Packet detail popup everywhere.** Clicking any packet row, on any page, opens a full breakdown (radio info, routing, decoded payload) — with cleaner formatting for MeshCore, LoRaWAN IDs, and MeshCore advertisement node types, and an expandable details view for less-common fields.
- **Consistent signal-strength colors** across the dashboard feed and all protocol pages — the same signal used to show a different color depending on which page you were looking at. The Dashboard feed used a stricter color scale than the protocol pages, so identical signal readings could show green on one page and amber on another.
- **Topbar chips unified** to a consistent style, and all three now clearly show "Reconnecting…" when the dashboard connection drops, instead of quietly showing stale data. Previously one of the three chips kept displaying old values with only a small lamp-color change when the connection actually dropped.
- **Sidebar regrouped** into Networks / Radio / Ops sections; the old "Radio" page is now called Hardware. The new grouping makes it clearer which pages relate to network protocols versus physical radio hardware versus operational tools.
- **Sidebar submenu items (Configuration/Settings) got a small dot marker** standing in for an icon — the wide indent before each sub-item's text read as empty on a narrow screen. Real per-item icons weren't worth it: there are ~17 sub-items and most (Transmit, Metrics, Identity...) are too abstract to have a meaningful icon the way a protocol page does.
- **Inline modals instead of browser popups** for confirmations throughout the app. This replaces plain browser confirm dialogs with modals styled to match the rest of the dashboard.
- **Dates now shown on packet feeds** for packets from previous days. Today's packets still keep the shorter time-only display.
- **Home button on the node map**, to quickly recenter on your own location. It sits next to the existing expand button and doesn't disturb the map's own remembered zoom and pan position.
- **Theme toggle in the topbar**, cycling between the three dark themes. It stays in sync with the same theme option already available from the command palette.
- **Incoming-message notifications.** A toast (with an optional sound) pops up when a message arrives, with separate on/off switches per browser.
- **24-hour clock everywhere.** Packet feeds, panels, the node drawer, charts, and messaging all switched from 12-hour AM/PM display to a 24-hour format.
- **24-hour clock, three more stragglers** — the packet detail popup and MQTT config timestamps were missed on the first pass; also fixed a repeater date that was locked to US formatting. These three spots had quietly slipped through the original sweep.
- **Metric units by default** for new browsers (Celsius, kilometers); existing imperial choices are kept. This only affects browsers that haven't already chosen a unit preference.
- **Meshtastic and MeshCore sidebar icons are now their real marks**, not generic placeholders — Meshtastic's official "M-Powered" badge (greyed out until you're on the Meshtastic page, then shows full color) and MeshCore's own "M" glyph. Topology picked up MeshCore's old icon, freed up by the swap.
- **DAPNET moved up in the sidebar**, right under MeshCore instead of after Topology — groups the four protocol pages (LoRaWAN, Meshtastic, MeshCore, DAPNET) together ahead of the cross-protocol views (Messages, Stats, Topology). Still only shows once a POCSAG companion is configured, unchanged.
- **Hardware sidebar icon changed to a proper router glyph** (svgrepo.com), replacing the generic wifi-wave icon it used to share with Meshtastic (which now has its own real badge, see above).
- **RTL-SDR sidebar icon changed to a USB dongle glyph**, replacing an abstract antenna icon — RTL-SDR is literally a USB stick, so this reads clearer.
- **Repeaters sidebar icon changed to a base-station/tower glyph**, replacing the old broadcast-arcs icon.
- **Configuration → System subgroup dissolved.** Metrics moved under Configuration → Network (next to MQTT/Repeater Poll, since it's a network-exposed endpoint too); Advanced moved under Settings as an interim home. Removes the confusing "System" showing up as both a Configuration subgroup and a separate Settings page.
- **"Radio (advanced)" (spectral scan interval, SX1261 SPI path) split out of Settings → Advanced and moved onto Configuration → Radio**, between the main Radio card and NodeInfo — it's a radio-hardware setting, not a host-management one, so it belongs with the rest of the radio config. Settings → Advanced now holds only Storage retention.
- **Configuration → Radio card order fixed**: NodeInfo and Telemetry Broadcast edit forms now sit together, followed by both their status cards — previously edit/status pairs were interleaved per-feature instead of grouped by input-then-output.
- **Settings → Advanced renamed to Settings → Storage**, matching what it actually holds now that Radio (advanced) moved out. In-app hints pointing at the old spectral-scan location were also fixed to say Configuration → Radio instead. The rename is complete end to end — URL route (`settings/storage`) and permission key (`settings.storage`, its own key rather than the generic Settings bucket, same pattern as `settings/dangerous`) now match the sidebar position, not just the visible label.
- **Fixed malformed SVG path data on the Meshtastic sidebar badge, the Repeaters icon, and the Settings gear icon** — a missing separator between adjacent decimal numbers (e.g. `.57.81` instead of `.57,.81`) that some browsers logged as a console error while rendering.
- **Fixed: Settings → Storage never actually loaded**, staying stuck on "Loading…" forever. A leftover route-prefix check in `app.js` (added before Storage moved under Settings) silently blocked the page's mount call before it ever ran.


#### Import and maintenance scripts

- **Contacts + neighbours import.** Imports MeshCore contacts and neighbour data from an existing companion export.
- **Repair and backfill tools** for fixing bad timestamps and old rows missing frequency/SF data. These are one-off scripts meant to be run manually against a database that has old or incomplete data.
- **`scripts/edit_contact.py`.** Interactive tool to correct a node's stored name or location.
- **`scripts/dab_channel_scan.py`.** Standalone tool that scans all DAB+ channels to find which ones carry real content at your location, used to build the dashboard's DAB+ channel presets. Went through several rounds of refinement: merging results across multiple scan runs instead of overwriting, cleaner ensemble labels, and a more reliable retest for channels that came back empty.

#### SenseCap M1 hardware

- **SenseCap M1 onboard LED/button/fan GPIO probe tool**, used to identify which pins drive the board's onboard peripherals (no public schematic exists for them). It was used to confirm exactly which GPIO pin drives each of the LED, button, and fan on this specific board.
- **Configuration → Peripherals page**, for editing the fan/LED/button settings from the dashboard instead of hand-editing config files. Each peripheral gets its own form, including its specific tuning options like the fan's temperature curve.
- **Temperature-driven fan control.** The onboard fan now ramps speed with CPU temperature instead of running flat-out or not at all; off by default since not every board has this fan.
- **User button support.** Short press sends an advert on every connected radio; holding it for 3 seconds restarts the service — useful when the dashboard itself is unreachable.
- **Status LED support.** Steady on = healthy, blinking = a capture source is down, off = service not running, with a brief flicker per captured packet.

#### MeshCore repeaters

- **Fixed: the Sensors card could blank out after a restart** even though the last real reading was still valid. A poll that succeeded but returned no telemetry yet (the companion still settling after a restart) was overwriting the previously stored readings instead of keeping them.
- **MeshCore repeater monitoring.** Periodically polls repeaters you operate for battery, uptime, airtime, packet counts, and sensor telemetry, shown on a new Repeaters page with health, sensor, history, and trend cards. Off by default since it's active two-way radio traffic.
- **Repeater neighbours list is now clickable**, opening a popup with each neighbour's signal and resolved name where known. Clicking a neighbour with a known name opens its regular node details, the same as anywhere else in the dashboard.
- **Removed a redundant "polled Xm ago" footer** from the repeater card. The same information was already shown once at the top of the Repeaters page, so the per-card copy was pure duplication.
- **Live repeater neighbour polls now feed the main node list**, and each repeater card shows its own farthest-neighbour reading. Previously this data only ever showed on the Repeaters page itself and never reached the node roster.
- **Repeater polling gets its own Configuration page**, instead of requiring hand-edited config files (including passwords). Passwords are handled the same way as other secrets in the dashboard — the page only ever shows whether one is set, never the value itself.
- **MeshCore packet feed no longer buried under old bulk-imported telemetry history.** A historical import could write dozens of near-identical telemetry rows per timestamp, which drowned out genuinely recent activity in the feed.
- **Fixed: repeater login could get permanently stuck after a mesh topology change**, even after a full reboot. Took a few rounds to track down and fully resolve, with added diagnostic logging along the way.

#### Self-update system

- **Fixed: dashboard "Check for updates" failed with a permissions error** after a prior fix changed how git commands were run. A new safety flag added to every git command no longer matched the exact rule the system had been granted permission to run without a password.
- **Fixed a related git ownership issue on upgraded boxes.** Boxes that had been upgraded rather than freshly installed were missing a setting that fresh installs already had.
- **Release channel picker trimmed to this fork's actual branches.** Branches that only exist upstream and never existed on this fork have been removed from the picker.
- **Update source now points at this fork** instead of upstream. This is what made update checks fail to find this fork's own releases in the first place.
- **"Check for updates" now shows what's coming** — the incoming commit messages, so you can see what an update would bring before applying it. Up to ten recent commit messages are listed, with a count of anything beyond that.
- **Updates page now lists the last five commits** on the current branch. This replaces an earlier list that only showed past dashboard button presses rather than what had actually changed upstream.
- **Automatic background update checks, plus a sidebar pill** when an update is available — no need to remember to check manually. The pill sits right under the device name at the very top of the sidebar, and clicking it jumps straight to the Updates page.
- **Release notes are now grouped by category** in the "What's new" preview. Previously every bullet ran together in one flat list with no section headings.
- **"Read full release notes" link**, opening the complete changelog for the installed version. The preview only shows a short teaser of each bullet; this link opens the full text in a modal without leaving the page.
- **Fixed: update checks failed on developer checkouts** with a confusing sudo password prompt. A checkout owned by the current user now runs plain git commands instead of always trying to use sudo.
- **Fixed: applying an update could leave your browser running old cached code** until a hard refresh. Assets now refresh automatically after every update.
- **Fixed a file-ownership issue that could break "Check for updates"** after certain other fixes ran. The dashboard's own files could end up owned by the wrong system user, which then blocked the git commands used to check for updates.
- **Self-update now points at whatever fork you actually cloned**, not a hardcoded repo — so forks update themselves correctly with zero configuration. It reads the repository straight from the local git configuration, falling back to the main project if that can't be determined.

#### Backup and restore

- **Settings → System backup and restore.** Download a full backup, or restore from one — useful for recovering after a mistake or moving to new hardware. Not encrypted, so keep the file private.
- **Disaster recovery docs**, covering fresh-install recovery, off-box backup storage, and SSH-based recovery fallbacks. They cover recovering onto a completely fresh install, storing backups somewhere other than the box itself, and a manual SSH-based fallback if the dashboard itself is unreachable.

#### Mesh broadcast cadence

- **Position and telemetry broadcast interval controls**, editable from Configuration → Radio and Configuration → GPS, with live countdowns and no restart needed. Each interval can be set independently, or set to zero to pause that broadcast entirely.

#### Dashboard and operator tools

- **RF Environment tab.** Spectral scan and noise-floor telemetry, supported on this fork's hardware.
- **Fixed: the RF tab's histogram chart could grow the page without bound.** The chart's container had no fixed height, so real scan data could make it grow taller and taller instead of staying contained.
- **Chart.js is now bundled locally** instead of loaded from the internet, so charts still work on offline/air-gapped boxes. Previously a box with no outbound internet access silently lost these charts entirely.
- **Thermals card on the Hardware page**, showing 6 hours of CPU temperature and fan speed history. It only appears when fan control is actually enabled, matching the existing Fan stat tile's own visibility rule.
- **Operator status strips** on Dashboard, RF, and MQTT configuration pages. These give an at-a-glance summary of key numbers without needing to dig into a full page of detail.
- **Quick Deploy QR code**, for exporting channel settings as a scannable code. This makes it easy to hand channel settings to a field device without typing them in by hand.
- **Prometheus `/metrics` endpoint**, with packet, node, relay, and system counters. It can be turned on and secured from the Configuration → Metrics page rather than needing a config file edit.
- **Fixed: Meshtastic channel hashes could drift out of sync after saving channel changes.** This could leave MQTT topics and packet decoders looking at the wrong channel after an edit.
- **Terminal quick-command for running the full installer**, added and then later removed after it was found to sometimes kill its own terminal session — running the installer from a real SSH session still works fine. The installer's own final step restarts the dashboard service, which also happens to be what runs the web Terminal, so triggering it from there cut off the very session running it.
- **Terminal quick-commands: 3 new DAB+ scan shortcuts**, for common scan scenarios. They cover a full scan, a full scan with a longer timeout for weak signal areas, and a fast targeted rescan of just the channels already confirmed to work at this location.

#### Docs

- **Home Assistant cookbook**, for MQTT discovery and sensor wiring. It walks through setting up MQTT discovery so Meshpoint's sensors show up automatically in Home Assistant.
- **Complete API endpoint reference.** A full route audit found the README's table only covered about half of the app's real routes; a new dedicated doc lists every route and what access level it needs.

### v0.7.8 (July 2026)

Our own `src/version.py` jumped straight from 0.7.7 to 0.7.9 and never cut a v0.7.8 tag, so this section didn't exist until now. It's added retroactively to keep the written history accurate: KMX415's fork ([`docs/CHANGELOG.md`](https://github.com/KMX415/meshpoint/blob/main/docs/CHANGELOG.md)) bundled this same functional scope under its own "v0.7.8 (July 2026)" release, and the section below is organized to match his grouping for easy cross-reference. Full audit trail in `memory/merge-todo.md`. This section is not shown by the dashboard's live release-notes preview, which matches the installed version exactly.

#### MQTT and community map

- **Opt-in publishing to the official Meshtastic map.** A new "Official map" toggle in Configuration → MQTT publishes this Meshpoint's own identity (name, approximate location, firmware, region, modem preset) as a public, unencrypted MQTT MapReport — separate from the existing packet-relay gateway, MQTT-only, no LoRa airtime used. Off by default; requires MQTT itself to be enabled. Interval (minimum 3600s, matching the Meshtastic minimum) and position precision (12–15 bits, default 14) are both configurable.

#### Settings and Updates

- **Release-notes preview grouped by CHANGELOG category.** The Updates page's release-notes preview groups bullets under their CHANGELOG "#### Category" headings instead of one flat list, so operators can scan a sprint by area before applying.
- **Full release-notes modal on the Updates page.** A "Read full release notes" link opens the complete, untruncated CHANGELOG section for the selected channel, instead of just the trimmed preview.
- **Unified Updates-page commit timeline.** The two separate "incoming commits" and "latest commits" lists on Settings → Updates are now one timeline: a connector rail marks each commit, unseen ones get a glowing "NEW" pill, and the header badge reads "N commits waiting" or "Up to date" at a glance. The Apply button now pulses gently whenever there's something ready to apply.

#### Dashboard and storage

- **Dashboard JS/CSS cache-busting after restart.** Static asset URLs now carry a per-restart cache-busting token, so applying an update no longer leaves open browser tabs on stale cached JS/CSS until a hard reload.
- **Telemetry history is now auto-pruned**, closing the one database table that could grow without bound. A real deployment was found to grow its database by over 20 MB in just three days before this was fixed.
- **Server-side telemetry chart downsampling.** Repeater Trends and node-drawer telemetry charts downsample into time buckets, bounded regardless of how much history exists — the newest buckets win once history exceeds the chart's limit.
- **Fixed: the Messages page could take upwards of 17 seconds to load.** A join used to work out which capture source last heard each contact had no index on `packets.packet_id`, forcing a full table scan for every message — confirmed via query plan, now fixed with a proper index. Also switched the database to WAL journaling, so a Messages-page read no longer has to queue behind live packet-capture writes or the hourly retention cleanup on the app's single shared connection. Database size itself (a few tens of MB) was never the bottleneck — no engine change needed.

#### Auth and viewers

- **Viewer role fully locked down server-side.** Every settings-changing action now requires admin; viewers get a clean "not allowed" message instead of it silently going through (or, previously, sometimes being silently accepted with no real effect).
- **Channel secrets hidden from viewers.** Encryption keys are no longer sent to viewer sessions.
- **Admin links stay in place for viewers.** Clicking an admin-only link no longer navigates away; a message explains admin access is needed.
- **Blocked message sends now show a toast** instead of leaving a failed message in the chat. A viewer trying to send now sees a clear notice that admin access is required, rather than a message that silently fails to appear.
- **Upstream's new broadcast-interval settings are now properly admin-gated.** These settings had no role check at all when they were first merged in, so a viewer could technically change them.

#### Serial Meshtastic and messaging

- **Multiple Meshtastic USB sticks** can now be configured at once too (e.g. one on 433 MHz, one on 868 MHz), also editable from Configuration. Also fixes a bug where packets from different sticks could get mixed up.
- **Fixed: a serial Meshtastic USB stick would crash the whole capture pipeline**, and was silently dropping packets it couldn't decrypt. The stick's library always hands back a raw packet object rather than plain bytes, and packets it couldn't decrypt itself were being discarded instead of being handed to Meshpoint's own decoder.
- **Fixed: serial Meshtastic packets the stick decrypted itself always showed as "Unknown" type.** They now decode and show their real content.
- **Band tag on node cards.** Nodes now show a "433 MHz" / "868 MHz" chip so a multi-stick setup is easy to read at a glance.
- **Serial Meshtastic sticks now report their real region/frequency/settings.** Previously every packet was stamped with a fake placeholder frequency and settings regardless of the stick's actual configuration. Also added a topbar badge showing each connected stick's status.
- **Serial Meshtastic sticks no longer capture their own self-reports as noisy, confusing packets.** A cleanup script is available for old rows already affected.
- **Chat replies now go out over whichever radio can actually reach the contact**, instead of always the "primary" one — fixes replies silently failing to arrive on a multi-radio box. A contact heard only on one companion's frequency physically can't receive a reply sent out on a different one.
- **Fixed: a 433 MHz Meshtastic USB stick could misroute channels**, both receiving and sending, due to confusing its own internal channel numbering with the real on-air channel identity. This meant a reply could go out on the wrong channel, or an incoming message could get filed under the wrong conversation entirely.
- **Meshpoint can now reply correctly on a channel whose key it has under a different local name**, instead of refusing to send. Live-verified.
- **Fixed: messages on a channel this box doesn't recognize used to silently blend into the main channel's history**, and briefly became invisible entirely partway through the fix. They now show up in their own "Unmapped" section, and replying to them was disabled until it could be done safely.
- **Clicking a node name in Messages now opens its node details**, for both direct messages and channel/broadcast messages. Direct-message sender names already worked this way; channel and broadcast messages needed a small backend fix first, since the server was resolving a sender's display name without keeping track of their actual node ID.
- **Fixed a real data-integrity bug where MeshCore node names could cross-contaminate between different physical nodes.** A one-time cleanup script fixes already-affected data; new devices are unaffected going forward.

### v0.7.6 (June 2026)

Meshtastic mesh participant release on `main` (merge `feat/v0.7.6`). Edge-only, pure Python, no concentrator recompile. **Upgrade:** Settings → Updates → **Stable**, or the full SSH block in `docs/COMMON-ERRORS.md` (`git fetch`, `checkout main`, `pull`, `scripts/install.sh`, `restart`). Required this release: new `cryptography` dependency for PKI and an updated `meshpoint.service` unit (RAK V2 reset fix). Pull-only upgrades can miss both. Witness-tested on RAK V2. Settings → Updates RC picker now points at **v0.7.7** on `feat/v0.7.7`.

#### Meshtastic mesh participant

- **PKI (2.5+ clients).** X25519 keypair in `data/keys.yaml`, `public_key` in NodeInfo, AES-CCM encrypt/decrypt for DMs when peers advertise keys. Meshtastic apps show a closed lock instead of Shared Key-only mode.
- **DM routing ACKs.** Inbound `want_ack` TEXT to our node_id triggers a routing ACK on the same channel.
- **Periodic telemetry and position TX.** `device_metrics` and POSITION broadcasts when configured; position source and privacy are separate from the Meshradar registration pin (see GPS below).
- **Traceroute replies.** Answer unicast traceroute requests with preserved inbound route/SNR, populated `route_back`/`snr_back`, and `request_id` so the app does not show `? dB` on direct hops.
- **Telemetry request response.** Answer unicast `TELEMETRY` probes (Signal quality / `local_stats`) with matching variant, `request_id`, `Telemetry.time`, and `LocalStats.noise_floor`.
- **PKI + channel reply encryption.** Unicast replies (routing ACK, traceroute, telemetry) use PKI only when the inbound packet has `channel_hash == 0`. Channel-based requests stay on channel AES even when the peer pubkey is known.
- **Relay vs inbound replies.** Skip relay for unicast packets addressed to our node; run inbound auto-responders before relay evaluation so replies are not delayed behind relay airtime on the SX1302.

#### Dashboard and updates

- **Public channel sender names.** Channel TEXT from other nodes shows the resolved node name in Messages and the packet feed, not the literal "Broadcast" label ([#38](https://github.com/KMX415/meshpoint/pull/38) sender-name regression).
- **Map Direct/Relayed filters.** Node map markers stay in sync with the Direct and Relayed filter pills.
- **Apply finish reliability.** Dashboard Apply uses a detached `apply_finish.sh` so `pip install` and `post_update.sh` complete before restart; fixes crash loops when new dependencies land on RC branches.
- **Messages startup fix.** Resolves `MessageNameResolver` crash on boot when the message store initializes before the node roster is ready.
- **MeshCore offline copy.** When Native TX is disabled, Configuration and Radio explain that USB capture can still work while the companion card shows `transmit_disabled` instead of a generic disconnect.

#### Configuration, GPS, and config hygiene

- **Location split: Meshradar pin vs mesh POSITION.** Registered coordinates in `device.latitude/longitude` are always sent to Meshradar upstream and are not overwritten by live gpsd fixes. Meshtastic POSITION on the LoRa mesh is configured under **Configuration → GPS → Mesh position broadcasts** (registered pin vs live GPS, with approximate/precise/hidden privacy). MQTT `location_precision` remains independent.
- **Message display names.** Outbound and inbound chat bubbles resolve sender names from the live node roster instead of stale or cross-protocol fallbacks.
- **Unknown `local.yaml` keys.** Config loader logs a single `WARNING` listing keys it could not apply (typos, mistyped sections) instead of failing silently ([#63](https://github.com/KMX415/meshpoint/pull/63)).

#### Hardware and experimental tracks

- **RAK Hotspot V2 reset robustness.** Systemd `ExecStartPre`/`ExecStopPost` concentrator reset uses `+` prefix so root-owned reset runs reliably on sensitive RAK7248 carriers ([#62](https://github.com/KMX415/meshpoint/pull/62)).
- **WisMesh Node experimental channel.** Settings → Updates adds an optional **WisMesh Node (RAK6421 HAT)** track on `feat/wismesh-hat` (not for standard SX1302 gateways). See `docs/WISMESH-NODE.md`.

### v0.7.5.1 (May 2026)

Patch release on `main`. Edge-only. **Upgrade:** Settings → Updates → **Stable**, or `git pull` on `main` plus `systemctl restart meshpoint`. No concentrator or HAL changes.

#### Dashboard apply

- **Lightweight apply finish.** Settings → Updates runs `git fetch` / checkout / reset, then a detached `scripts/apply_finish.sh` that stops the service, runs `pip install -r requirements.txt`, `post_update.sh`, and restarts. Avoids crash loops when the next release adds new Python dependencies before the service boots the new code.
- **Live update progress.** Apply and rollback streams show command output in a terminal panel; step labels match the backend (`upgrade` instead of stale `install.sh` / `restart service` keys).
- **SSH upgrade path.** `install.sh` on upgrade (`IS_UPGRADE=1`) refreshes the venv before apt/HAL work so manual upgrades get the same pip-first safety net.

### v0.7.5 (May 2026)

Companion polish, live GPS, and local dashboard UX. Edge-only, pure Python, no concentrator recompile. **Upgrade:** `git pull` on `main` (or Settings → Updates → **Stable**) plus `scripts/install.sh` when crossing from older releases so gpsd packages and sudoers stay in sync. Settings → Updates RC picker now points at **v0.7.6** on `feat/v0.7.6`.

#### GPS and location

- **Live GPS via `gpsd`.** Pluggable `location.source` (`static` | `gpsd` | `uart`). Configuration → GPS ships a skyplot (az/el/SNR, constellations, fix lamp, DOP, last fix). `install.sh` installs gpsd + USB hotplug config idempotently. Live fixes update device coordinates and the local map marker. UART path remains a placeholder for RAK onboard GPS.
- **MeshCore USB skips u-blox GPS.** `UsbPortClassifier` excludes VID `0x1546` from MeshCore serial probing so a GPS stick and Heltec companion can coexist.

#### MeshCore

- **Companion set-name from the dashboard.** `PUT /api/config/meshcore/companion-name`, editable name on Configuration → MeshCore, optional re-apply from `local.yaml` after USB reconnect.
- **Channel keys (extends v0.7.4 editors).** Slot 0 = Public (locked); user channels on slots 1–7; **hashtag** channels with empty key map to the 16-byte zero secret; Messages send/RX use the same slot index as Configuration.
- **Zero-key length fix.** Empty hashtag saves previously wrote 64 hex digits and blocked later **Save Channels**; legacy yaml normalizes on read/save.

#### Configuration and MQTT

- **Custom preset on Configuration → Radio.** Restore **Custom** chip with SF/BW/CR inputs when modem params do not match a named preset.
- **MQTT Home Assistant state topics.** Retained publishes on `meshpoint/{node_id}/telemetry` and `meshpoint/{node_id}/position` when HA discovery is enabled.

#### Dashboard map and nodes

- **Map:** remember zoom/view across reload; node popup **Last heard** line; MeshCore nodes render as **diamond** markers (Meshtastic stays circles).
- **Node grid:** sort (last heard / signal / hops / name) and filter (all / direct / relayed), persisted in localStorage.
- **Favorite nodes:** star on cards and drawer, amber map border, **Favorites only** filter.

#### System metrics and fixes

- **Load average on the system stats row.** `GET /api/device/metrics` returns `[1m, 5m, 15m]` from `/proc/loadavg`; new **Load Avg** dashboard card. [PR #61](https://github.com/KMX415/meshpoint/pull/61) merged to `main` after v0.7.4; ships in this release (no separate patch version).
- **Stats CPU temperature** honors Settings → Meshpoint °F/°C preference.
- **Terminal:** quick-command insert no longer steals focus from the shell.

### v0.7.4 (May 20, 2026)

Major dashboard release on `main` (merge `56d4f7c`). Builds on v0.7.3 auth: every page and API call stays behind the login cookie. Edge-only, pure Python, no concentrator recompile. **Upgrade:** use the idempotent block in `README.md` and `docs/COMMON-ERRORS.md` (`git fetch`, `checkout main`, `pull`, `scripts/install.sh`, `systemctl restart`) so jumps from v0.6.x or v0.7.2 pick up venv deps, stale `.so` cleanup, and sudoers. No new Python packages beyond v0.7.3 (`bcrypt`, `PyJWT`). After upgrade on `main`, Settings → Updates defaults the channel picker to **Release candidate (v0.7.5)** for early testers.

#### Dashboard shell and navigation

- **New sidebar IA.** Persistent nav for Dashboard, Messages, Stats, Radio (read-only RF telemetry), Terminal, Configuration (Identity / Radio / Channels / MeshCore / Transmit / MQTT / GPS), and Settings (Updates / Auth / Meshpoint). FLIP accent bar, `g`+letter shortcuts, tablet click-outside-to-collapse, and a larger framed Meshpoint logo with a websocket status pip.
- **Top bar chrome.** Connection lamp, device identity, live radio summary chip, build stamp, and sign-out control stay visible on every route.
- **Polish layer (Sprints A–D).** Sidebar noise-floor sparkline and reconnect storyboard; live browser-tab title; per-page init checklist and route fade-ins; Ctrl+K command palette and `?` keymap overlay; optional sound engine; high-contrast and sunlight themes; terminal ASCII splash and "since you last looked" delta line.
- **Responsive fixes.** Stats section scrolls on tablet; map keeps zero page-level horizontal scroll; KPI strip scrolls inside its card; packets feed height is bounded so live traffic no longer buries the map; phone landscape keeps map + node panel visible; mobile drawer scrolls end-to-end with `100dvh` and safe-area padding so Sign Out clears the iOS Safari toolbar.
- **Sidebar badges.** Radio shows a live NodeInfo TX countdown; Messages counts **unread DMs only** (not channel chatter), seeds from the server, and clears when you open a conversation.
- **Node list online dot.** Green/grey indicator now uses a **2-hour** "recently heard" window (Meshtastic-style) instead of 15 minutes, so nodes at "18m ago" are not mislabeled offline while the timestamp still looks fresh. UTC-safe parsing for SQLite timestamps without a `Z` suffix.

#### Auth (extends v0.7.3)

- **Settings > Auth.** Change admin password (rotates JWT secret and forces re-login), sign out everywhere (bumps session version), enable/configure viewer read-only login, tune failed-login lockout attempts and cooldown, and adjust session lifetime from the dashboard.
- **Audit trail.** Admin actions append JSON lines to `data/admin_audit.jsonl` (config saves, auth changes, dangerous invokes, terminal commands, update apply). Sensitive fields are redacted.

#### Configuration and MQTT

- **Configuration editors.** Identity (names + pinned node ID), Radio (region, preset, MHz/slot via Meshtastic firmware formula, hop limit), Channels (PSK table with per-channel delete ([#38](https://github.com/KMX415/meshpoint/pull/38))), MeshCore (USB source, channel keys, Send Advert, Refresh contacts), Transmit (TX power, duty, native TX enable, relay limits), MQTT (broker, topic root, region segment, encryption, publish allowlist, JSON mirror, HA discovery, location precision), **Advanced** (upstream Meshradar URL/key/reconnect, device placement, storage paths, radio-advanced, MeshCore USB tuning), and GPS (placement UI; `PUT /api/config/gps` still deferred). Top-level **Radio** tab is observational only; all edits live under Configuration.
- **MQTT API wired.** `PUT /api/config/mqtt` and enriched `GET /api/config` map dashboard fields to `local.yaml`. Service restart required for the publisher to reconnect.
- **Hierarchical MQTT topic paths** ([#35](https://github.com/KMX415/meshpoint/pull/35)): `topic_root` and `region` segment combine per the Meshtastic spec (`<topic_root>/<region>/2/e/<channel>/<gateway>`) with live preview in Configuration → MQTT. Avoids the double-region footgun (`msh/US/FL/US/...`).
- **Preset save hot-reload.** Saving a modem preset updates in-memory config immediately; observational Radio tab and top-bar preset readout refresh on the next poll without a hard browser refresh.

#### Web terminal, updates, and Meshpoint actions

- **Web terminal.** Browser-based shell (xterm.js) with Connect/Disconnect, command guide drawer (`?`), search overlay, and admin-only access. Commands are audited; dangerous invocations use a confirm modal (typed confirmation removed in favor of a simpler Confirm/Cancel flow).
- **In-dashboard updates.** Settings > Updates lists installed version, git branch, and last check; **Check for updates** reports commits behind the selected channel; **Apply** runs fetch/checkout/install/restart with streamed progress. Release channel picker: **Stable (main)**, **Release candidate (v0.7.5)** (`feat/v0.7.5`), and custom branch. Gateways on `main` at v0.7.4+ default to the v0.7.5 RC in the picker. Rollback restores a prior SHA after apply (watchdog auto-rollback is follow-up work).
- **Settings > Meshpoint** (formerly "Dangerous"). Confirm modal before restart service, clear local database, wipe phantom nodes, force NodeInfo broadcast, or in-process concentrator restart. Service restart uses a detached `systemctl` handoff so the API no longer reports failure while the process is exiting. `GET`/`PUT` transmit config correctly round-trips nested **relay** settings.

#### MeshCore

- **MeshCore channel configuration** ([#53](https://github.com/KMX415/meshpoint/pull/53)): dashboard editors for companion channel keys, synced from the USB path.
- **Faster peer discovery** via `NEW_CONTACT` events ([#55](https://github.com/KMX415/meshpoint/pull/55)).
- **Friendly repeater names** instead of pubkey placeholders ([#54](https://github.com/KMX415/meshpoint/pull/54)): wider advert name aliases, placeholder cleanup migration, and throttled contact-list enrichment from the USB companion.
- **MeshCore nodes on the local map** ([#51](https://github.com/KMX415/meshpoint/pull/51)): advertisement and position packets write lat/lon into the node table so MeshCore contacts appear on the dashboard map with RSSI/SNR on adverts, not only DMs.
- **Contact roster at startup.** Deferred ~20s retry after USB connect logs the full peer list and syncs friendly names into SQLite when the first fetch returns zero rows.
- **`get_contacts()` robustness.** Tolerates mixed-type companion payloads without crashing the sync path.

#### Relay and RF telemetry

- **Native onboard relay (experimental).** Meshtastic packets can be re-broadcast through the onboard SX1302 with identity preserved (`hop_limit` decrements, sender and ciphertext unchanged). Decoder now retains `raw_app_payload` so the relay path is not silently empty. See [docs/CONFIGURATION.md#smart-relay](docs/CONFIGURATION.md#smart-relay).
- **Noise floor.** Sidebar telemetry uses a rolling minimum of `rssi - snr` (fixes endless "calibrating" on rural single-neighbour links). Optional SX1302 spectral scan when `radio.sx1261_spi_path` is set (off by default on RAK/SenseCap: SX1261 is not on a Pi-visible SPI bus). UI tooltips describe whether the readout is packet-derived or spectral-scan sourced.

#### Sign-off polish and UX

- **Top bar protocol chips.** Meshtastic and MeshCore grouped chips with connection dots (no separate ONLINE/OFFLINE text). MeshCore shows companion name, frequency, and primary channel when configured.
- **Node drawer metrics charts.** `GET /api/nodes/{id}/metrics_history` for battery, voltage, channel/air util, temperature, and RSSI over 1H / 6H / 24H / All.
- **Display unit preferences.** Settings > Meshpoint: browser-local °F/°C and miles-feet vs km-m for node cards, drawer, and packet feed.
- **Node card temperature.** Telemetry stored in Celsius from Meshtastic; dashboard converts for display instead of mislabeling Celsius values as °F.
- **Messages empty-state copy.** Plain instructions (pick a conversation, use All/MT/MC filters) instead of internal jargon.
- **Sidebar scroll and accent bar.** Nav column scrolls when Configuration submenus expand; green route indicator tracks the active nav item, not the bottom of the sidebar column.
- **GPS configuration page crash.** Fixed template-literal typo in the GPS card that broke the page on load.
- **Top bar MeshCore offline state.** Companion chip shows amber when the API or WebSocket path is down, not only when USB is unplugged.
- **Terminal copy shortcut.** Ctrl+Shift+C uses `preventDefault` in the terminal pane so browser copy works reliably.
- **Updates rollback persistence.** Pre-update SHA captured with `sudo git` on the Pi and stored under `data/update_rollback.json`; rollback button stays usable after Apply + reload.
- **Check for updates commit counts.** `git rev-list` allowed in `config/sudoers-meshpoint` with `git log --oneline` fallback when `rev-list` is denied.
- **`data/` ownership on service start.** systemd `ExecStartPre` chowns `data/` for the `meshpoint` service user so rollback and audit files remain writable after upgrade.

#### Not in this release

- MQTT broker TLS (`mqtts`), gpsd save API, watchdog auto-rollback on failed Apply, MeshCore companion rename from the dashboard (planned for v0.7.5).

#### Internal

- New routes for auth config, terminal PTY, update apply, MQTT/upstream/device config, meshcore contact enrichment, spectral scan, and admin audit. Release channel registry advances RC to `feat/v0.7.5` on `main` at v0.7.4+. Test suite **700+** passing. Optional LAN smoke: `scripts/smoke_v074_api.py` when `MESHPOINT_PASSWORD` is set.

### v0.7.3.1 (May 13, 2026)

Hotfix on top of v0.7.3 the same day. Reported by Willard on Discord ~3h after release: dashboard stuck on "Reconnecting..." with no data after upgrading. Two compounding bugs in the new auth path; a stale browser tab against an auth-required server is enough to trigger both.

- **WS auth close frame now actually reaches the browser.** `src/api/server.py` was calling `await websocket.close(code=4401)` *before* `await websocket.accept()`, which causes Starlette to fail the WebSocket handshake with HTTP 403 instead of completing the handshake and sending a close frame. Browsers translate that to close code `1006` (Abnormal Closure) on the JS side, and our `frontend/js/websocket_client.js` only special-cases `4401` for the redirect-to-/login path -- so unauthenticated WS connections fell through to the generic reconnect loop and stuck forever. Fix: `accept()` first, then `close(code=WS_AUTH_CLOSE_CODE)`. Validated end-to-end on .141 (cookie cleared, dashboard refreshed → bounces to /login as intended).
- **Dashboard root (`/`) now redirects unauthenticated requests to `/login`.** The `StaticFiles(directory=..., html=True)` mount on `/` was serving `index.html` to everyone with no auth check, so a stale browser tab could load the new SPA JS and immediately fight the now-auth-required `/ws`. New explicit `@app.get("/")` route registered ahead of the static mount: 302s unauthenticated requests to `/login` (or `/setup` if no admin password is set yet), serves `index.html` for valid sessions. Static asset paths (`/css`, `/js`, `/assets`, etc.) still fall through to the existing mount.
- **Client defense in depth.** `frontend/js/websocket_client.js` now tracks whether the socket reached the `open` state. If `onclose` fires *without* a prior `onopen`, the handshake failed before the close frame could be delivered. The client probes an auth-gated endpoint (`/api/device/status`); the global 401 interceptor in `app.js` then handles the redirect if it's an auth-shaped failure, while real network blips fall through to the existing reconnect schedule. Belt-and-suspenders coverage so a future server-side regression in the close-code path can't strand users again.
- **Internal:** new `tests/test_dashboard_root_route.py` (unauthenticated GET `/` → 302 to `/login`; GET `/` with no admin password yet → 302 to `/setup`; GET `/` with valid cookie → 200 + index.html). New `tests/test_websocket_auth_close_code.py` asserts the WS handshake completes and the close frame's code is exactly `4401` for both no-cookie and bad-cookie cases (regression for the `accept()`-before-`close()` requirement). 403 tests passing, ruff clean.

### v0.7.3 (May 13, 2026)

Local-dashboard authentication, dashboard branding polish, and the second-leg phantom-node leak fix. Auth lands as a hard requirement on every Meshpoint: existing devices upgrading from v0.7.2 will be prompted to set an admin password the first time the dashboard is opened after the upgrade. Pure-Python where it counts; `install.sh` re-run picks up two new dependencies (`bcrypt`, `PyJWT`).

- **Local dashboard authentication.** First-visit redirects to `/setup`, where you set an admin password (bcrypt-hashed, never stored in plaintext, never logged). Subsequent visits land on `/login`. Sessions are stateless JWTs in an HttpOnly + SameSite=Lax cookie; the JWT secret is auto-generated on the device and persisted to `local.yaml` only when `/setup` completes (a fresh-SD install with no admin password yet leaves `local.yaml` untouched, so the existing setup wizard's "Existing config found" detection still works). All `/api/*` routes, the dashboard pages, and the `/ws` WebSocket are now behind `Depends(require_auth)`; unauthenticated calls return 401 (HTTP) or close code 4401 (WebSocket) and the dashboard JS auto-redirects to `/login?next=...`. Failed-login lockout (`web_auth.lockout_attempts`, default 5; `web_auth.lockout_cooldown_minutes`, default 5) is per-username, in-memory, and surfaces a live countdown on the login page via the `Retry-After` header. Optional viewer role for read-only access via `web_auth.viewer_password_hash` + `web_auth.allow_read_only: true`.
- **`meshpoint reset-password` recovery.** New CLI command for the "I forgot the dashboard password" path. Hashes the new password, rotates `web_auth.jwt_secret`, bumps `web_auth.session_version`, and writes everything to `local.yaml` in one operation: every existing browser session is invalidated and the new credentials work immediately. Run via SSH (`sudo /opt/meshpoint/venv/bin/python -m src.cli.main reset-password <new-password>`); requires no service restart.
- **Sign-out in the topbar.** Door-out icon at the far right of the dashboard header. Clicking it POSTs `/api/auth/logout`, the cookie is cleared, and the browser redirects to `/login`. Hover tints accent-cyan; safe under network failure (still redirects, the global 401 interceptor catches any lingering authenticated call).
- **Auth pages get the radar treatment.** `/setup` and `/login` ship a slowly rotating cyan sweep over a deep-navy radar disc with a live identity strip (device name, firmware version, online dot) so you can confirm you're talking to the right Meshpoint before entering credentials. Same `--bg-primary` / Inter / JetBrains Mono palette as the dashboard, single `auth-` BEM prefix, full reduced-motion support. The radar's blip layer is intentionally unwired in v0.7.3: blips are reserved for real concentrator RX events once a deliberately-public scrubbed feed lands in v0.7.4, rather than ship cosmetic randomness today.
- **Dashboard branding.** Topbar now carries the actual Meshpoint logo (40px, rounded-tile gradient mark) where the placeholder trigram glyph was, plus a 256x256 favicon used on `/`, `/setup`, and `/login`. iOS home-screen icon (`apple-touch-icon`) keeps the rounded-tile mark for nicer bookmark rendering. Establishes `frontend/assets/` as the canonical asset folder.
- **Phantom-node leak: drop `STAT_NO_CRC` and unknown-status packets at the HAL boundary.** v0.7.2 closed the `STAT_CRC_BAD` leg of the leak but `STAT_NO_CRC` packets still flowed into the decoder, where the random bytes after the LoRa header parsed as a "valid" Meshtastic packet and produced a phantom node row in the local SQLite (one packet, no name, no role, never heard again). Fleet diagnostics on a high-traffic Meshpoint (nopemesh, v0.7.2 baseline) measured 4 NO_CRC packets per 30 minutes alongside 108 CRC_BAD and 72 CRC_OK, with the resulting rows accumulating into a 92%-phantom local node table (~72k of ~78k total nodes). `SX1302Wrapper.receive()` now drops `STAT_NO_CRC` with a counted WARNING (`RX NO_CRC if=N sf? bw=? rssi=? snr=? size=? (total NO_CRC: N)`) and additionally drops any packet whose status is neither `CRC_OK`, `CRC_BAD`, nor `NO_CRC` so that future HAL revisions introducing a new status code cannot silently re-open the leak. New `no_crc_count` and `unknown_status_count` properties on the wrapper for observability.
- **Defense in depth: drop Meshtastic headers with `hop_limit > hop_start`.** A Meshtastic packet originates with `hop_limit == hop_start` and decrements `hop_limit` at each relay while `hop_start` stays fixed, so `hop_limit > hop_start` is mathematically impossible for an honestly-originated packet. `MeshtasticDecoder._parse_header()` now returns `None` for that combination so the corrupted bytes never reach the storage layer. Caught two of the five fresh phantoms on the kmax test Pi and four of four on nopemesh in fleet diagnostics, independent of the wrapper-level status filter. Zero false-positive risk by construction.
- **Hardware-validated three ways.** Fresh-SD install (Meshpoint-MNTD-RAKV2 .49) exercises the full `install.sh` path with `bcrypt` + `PyJWT` deps and the bootstrap → `/setup` → `local.yaml`-creation flow end to end. Upgrade from v0.7.2 (Sensecap M1) confirms the existing `local.yaml` is preserved untouched on service start, and the `web_auth` block is appended atomically when the user completes `/setup`. RAK V2 .141 confirms the upgrade-on-top-of-RC path. All three flows green; no phantom rows observed on the upgraded high-traffic device since the no-crc fix landed.
- **Internal:** new `requirements.txt` deps `bcrypt>=4.2.0` and `PyJWT>=2.10.0`. New `src/api/auth/` package: `password_hasher`, `jwt_session`, `lockout_tracker`, `auth_service`, `auth_bootstrap`, `dependencies`, `ws_guard`. New routes `src/api/routes/auth_routes.py` and `src/api/routes/identity_routes.py`. New CLI `src/cli/reset_password_command.py`. New frontend `frontend/auth/{setup,login}.html`, `frontend/css/auth.css`, `frontend/js/auth.js`, `frontend/js/signout_controller.js`. New tests: `test_password_hasher`, `test_jwt_session`, `test_lockout_tracker`, `test_auth_service`, `test_auth_dependencies`, `test_auth_routes`, `test_auth_page_serving`, `test_auth_bootstrap`, `test_identity_route`, `test_protected_router_wiring`, `test_reset_password_command`, plus the no-crc test additions in `test_sx1302_wrapper.py` and the new `test_meshtastic_decoder_header_validity.py`. `tests/test_relay_node_header.py` default `flags` byte moved from `0x03` (hop_limit=3, hop_start=0, structurally impossible) to `0x63` (hop_limit=3, hop_start=3, valid direct packet) so existing relay-node tests pass under the new validity check. 401 tests passing, ruff clean, bandit clean.

### v0.7.2 (May 5, 2026)

Two-fix bundle on top of v0.7.1. One small UX feature for hop-chain debugging, one quiet-but-important correctness fix that was inflating node counts on the cloud catalog and producing intermittent garbled-but-readable text on the local mesh. Both ride together because they touch the same RX path. Pure-Python, no recompile needed.

- **Drop `STAT_CRC_BAD` packets at the HAL boundary instead of forwarding them to the decoder.** `SX1302Wrapper.receive()` was logging the diagnostic WARNING for CRC-failed packets but still appending them to the returned packet list, with `crc_ok=False` set on the `ConcentratorPacket`. No downstream code (`concentrator_source`, `packet_router`, decoders) ever read the `crc_ok` field, so RF-corrupted bytes flowed into `MeshtasticDecoder.decode()` where the source-ID was extracted directly from the corrupted header. Three observable downstream symptoms produced by this: (1) **phantom node IDs** registered in the local SQLite node table and propagated up to the cloud DynamoDB node catalog, where a single bit-flip in the source-ID field creates a new "node" sharing all-but-one bit with a real source ID; (2) **false ENCRYPTED packet attribution** when the channel-hash byte was corrupted and stopped matching the LongFast hash; (3) **garbled-but-readable text** when AES-CTR XORed corrupted ciphertext with the keystream, producing mostly-correct plaintext with a few mangled characters. Hardware-validated on RAK V2: 14 historical phantoms in the local DB matched the bit-flip fingerprint of legitimate neighbors (`7d8b98a9`, `a0dd8936`, etc.), and zero new phantoms have entered the database since the fix. Cloud-side `active_nodes_24h` count is expected to drop sharply over the 24-48h after fleet rollout. Closes [#34](https://github.com/KMX415/meshpoint/issues/34).
- **Relay-node visibility on the dashboard.** Surfaces the Meshtastic header `relay_node` byte (the lowest byte of the last relay node's ID) through the decoder → `Packet` model → SQLite schema (with idempotent `ALTER TABLE` migration for existing installs) → WebSocket payload → dashboard packet feed. Source cells in the packet feed now read `!source ↝ !relay` whenever the packet was relayed, with full short-ID resolution when the relay byte matches a known node in the local registry. Clicking a relayed packet draws a line on the map between the source marker and the relay marker so you can trace the hop chain visually. Direct (non-relayed) packets render as before. Real-world utility: tracing a hop chain back to a rooftop node and confirming its ERP from the RSSI/SNR pattern.
- **`hop_limit` on outbound TX now honors `TransmitConfig` instead of being hardcoded to 3.** Two paths (`send_text_message` and the NodeInfo broadcaster) were ignoring the configured hop limit and using a hardcoded `3` regardless of what was set in `local.yaml`. Behavior is unchanged for installs running the default (still 3); fixes the silent "I set `hop_limit` in my yaml and it didn't take" gap. The dashboard's per-packet HOPS column (`hop_used / hop_limit`) now reflects the actual configured ceiling.
- **Internal:** new `tests/test_sx1302_wrapper.py` covers the CRC_BAD drop contract (synthetic `STAT_CRC_BAD` input is dropped, `crc_bad_count` increments, the WARNING fires, the decoder is not reached). New `tests/test_relay_node_header.py` covers `relay_node` header byte parsing and `Packet.relay_node` population. `tests/test_database_migration.py` extended for the `packets.relay_node` ALTER TABLE path. 297 tests passing, ruff clean.

### v0.7.1 (April 30, 2026)

Polish bundle on top of the v0.7.0 source-publication release. Edge-only, no cloud changes. Touches radio tab UX, branding, and a handful of small upgrade-path papercuts. Pure-Python, no recompile needed.

- **Radio tab redesign.** Reworked the Radio tab with an SDR-console aesthetic: status lamps, readout cards, an analog-style duty-cycle gauge, a new NodeInfo Broadcast card, and a sticky restart banner that floats at the top while you scroll instead of getting buried at the bottom of the page. Channels table behavior is unchanged.
- **NodeInfo broadcast is now configurable from the dashboard.** New card on the Radio tab shows live telemetry (next broadcast countdown, last-sent timestamp, current interval, status lamp), exposes preset chips (`Off / 5m / 30m / 1h / 3h / 6h / 12h / 24h`) plus a free-form 5-1440 minute input, and a `Send Now` button that fires an immediate NodeInfo packet without waiting for the next scheduled tick. `interval_minutes: 0` pauses periodic broadcasts; non-broadcast TX (DMs, replies) is unaffected. New telemetry keys (`last_sent_at`, `next_due_at`, `running`) on `GET /api/config/nodeinfo`. New `POST /api/config/nodeinfo/send` endpoint.
- **Interval changes hot-reload without a service restart.** Saving a new NodeInfo interval immediately wakes the broadcast loop and re-anchors the next-due time, including during the initial 60-second startup delay window. Pausing (`interval=0`) cleanly idles the loop; resuming fires the next broadcast right away if one was already overdue. Only `startup_delay_seconds` changes still require a restart, and the UI says so.
- **Pending-changes cue on Save buttons.** When the displayed NodeInfo interval differs from the saved value, an amber notification dot pulses at the top-right of the Save button so unsaved work is hard to miss. Clears automatically on save or page refresh.
- **Save NodeInfo card auto-refreshes after a broadcast fires.** Previously the countdown got stuck on "broadcasting..." until you reloaded the page.
- **Send Advert button on the MeshCore Companion card now actually works.** Previously it POSTed to the text-message endpoint with empty body, got rejected by the empty-text validation, and surfaced "Advert failed" with nothing in the logs. Added a dedicated `POST /api/messages/advert` endpoint that calls `MeshCoreTxClient.send_advert()` directly. Reported by iceice400.
- **Branding consistency pass.** All user-facing prose and log lines now read "Meshpoint" and "Meshradar" (one word, capital M) instead of "Mesh Point" and "Mesh Radar". Most importantly, the default Meshtastic NodeInfo `long_name` broadcast over RF now reads `Meshpoint`, so the device shows up correctly on `meshmap.net`, the Meshtastic phone app, and neighbor MQTT envelopes. Other surfaces touched: dashboard header, browser tab title, FastAPI auto-docs, CLI prose (`meshpoint setup`, `meshpoint status`, `wizard_meshcore`), installer prose, systemd unit descriptions, and module docstrings. Code identifiers (CLI command name, Python module names, YAML keys) are unchanged: branding rule applies to prose only.
- **Duty cycle default now auto-derives from your region.** Previously hardcoded to `1.0` (the EU 1% etiquette ceiling) regardless of where you were. New `resolve_max_duty_percent()` reads `radio.region` and applies a conservative regional default (US: 10%, EU 868: 1%, ANZ: 10%, IN: 1%, KR: 1%, SG 923: 10%) unless `relay.max_duty_percent` is explicitly set in `local.yaml`. Source surfaced in the Radio tab duty gauge as `region_default` vs `user_override`. See `docs/RADIO-CONFIG-EXPLAINED.md` for how to override.
- **Mobile responsive polish.** All four dashboard tabs (Dashboard, Stats, Messages, Radio) render cleanly on phone-width viewports. Validated with the official Playwright MCP at iPhone 14 Pro and Galaxy S24 viewports.
- **Header `Meshradar` brand link.** The "Meshradar" portion of the dashboard header is now a link to `meshradar.io` (opens in new tab). The "Meshpoint" portion stays plain text. Requested by Parker WEST.
- **Setup wizard preserves your existing coordinates.** Example coordinates in the location prompt now show neutral NYC values (`40.7128, -74.0060`) instead of a developer-specific location. Existing `device.latitude` / `device.longitude` in `local.yaml` are still preserved as the prompt default, so re-running `meshpoint setup` does not overwrite them.
- **`install.sh` upgrade-aware banner.** When run on a Meshpoint that already has an existing install (detected via `config/local.yaml` presence or `meshpoint.service` enabled), the closing banner now reads "Meshpoint upgrade to vX.Y.Z complete: restart the service" instead of the spurious "Reboot to apply SPI/UART changes" message that was misleading users on every v0.7.0+ upgrade. Fresh installs still see the full first-run flow.
- **MQTT topic clarification in `default.yaml`.** Added inline comments explaining that `mqtt.topic_root` and `mqtt.region` are concatenated to form the full Meshtastic spec topic (`<topic_root>/<region>/2/e/<channel>/<gateway>`), and that `mqtt.region` is independent of `radio.region`. Avoids the double-region footgun (`msh/US/FL/US/...`) where users assume `topic_root` is the complete prefix.
- **FastAPI app version follows `__version__`.** The auto-generated `/docs` Swagger header was hardcoded to `0.1.0` since v0.1.x. Now reads from `src.version.__version__` so it matches the running release.
- **Internal:** new `tests/test_messages_advert_route.py` (5 tests, FastAPI TestClient pattern), `tests/test_nodeinfo_broadcaster.py::TestNodeInfoBroadcasterHotReload` (10 tests covering hot-reload, pause, resume, startup-delay interruption), `tests/test_duty_cycle_resolver.py` (region resolution + override semantics). 254 tests passing, ruff clean.

### v0.7.0 (April 28, 2026)

Distribution architecture change: the eleven core SX1302/MeshCore modules are now shipped as Python source files in `src/{hal,capture,decode,transmit}/` instead of pre-compiled `.cpython-*.so` binaries. Behavior is identical to v0.6.8; the change is purely about distribution format. Closes issue #32.

- **Source published.** All eleven modules (HAL wrapper, channel-plan builder, GPS reader, concentrator capture source, SX1262 SPI source, AES-CTR crypto service, Meshtastic and Meshcore decoders, portnum handlers, packet router, Meshtastic packet builder) ship as plain `.py` files under the existing AGPL-3.0 license. Auditability and portability to non-aarch64 hardware become trivial.
- **Upgrade path uses `install.sh`.** `scripts/install.sh` now removes any `.cpython-*.so` left behind by previous installs before the venv is set up. After `git pull`, run `sudo /opt/meshpoint/scripts/install.sh` followed by `sudo systemctl restart meshpoint`. A `git pull` alone is not sufficient on existing v0.6.x devices: Python's import machinery would prefer the stale binary over the new source.
- **Boot-time stale-`.so` detection.** A startup WARN fires (and lists the offending files) if compiled binaries somehow re-appear in `src/`. Surfaces in `meshpoint logs` so you can fix the install before behavior freezes at v0.6.x.
- **RX diagnostic logging.** Every CRC_BAD packet on the SX1302 concentrator now logs a WARNING with the IF chain, SF, BW, RSSI, SNR, size, and a running CRC_BAD counter. Useful for diagnosing rapid-fire packet loss caused by overlapping LoRa transmissions on the same demodulator. Per-packet RX traces are also available via the new `MESHPOINT_DEBUG_RX=1` environment variable (off by default).
- **Internal:** retired the Cython build pipeline that produced the per-release `.cpython-*.so` artifacts since it's no longer needed.

### v0.6.8 (April 26, 2026)

Pure-Python follow-up to v0.6.7. No core module recompile required: just `git pull` + `systemctl restart`. Fixes two user-visible regressions surfaced after v0.6.7 shipped, plus the long-standing `PRIVATE_HW` labeling on community maps.

- **Auto-derived Node ID is now persisted to `local.yaml` on first boot.** v0.6.7 added stable Meshtastic identity but only displayed the derived value on the dashboard if you happened to also save the Radio settings page; until then the API kept returning `node_id_hex: ""` and the field rendered blank. Reported by Parker WEST. The Meshpoint now writes the derived value to `transmit.node_id` automatically the first time it falls back to the `device_id` derivation, then treats it as a normal pinned config value on every subsequent restart. Hint text on the Radio tab tracks the source ("Pinned in local.yaml. Edit to override." vs "Random fallback (no device ID configured).") so you can tell at a glance where the value came from. End-to-end validated on RAK V2 with a fresh derive → persist → reload cycle.
- **Hardware model now reports as `PORTDUINO` (37) instead of `PRIVATE_HW` (255).** Reported by holmebrian. Other Meshpoints, MQTT gateways, and `meshmap.net` were displaying every Meshpoint as the generic "private hardware" label even though Meshtastic has had a `PORTDUINO` enum value for Linux-based nodes since 2.4. New `HW_MODEL_PORTDUINO` constant alongside the existing `HW_MODEL_PRIVATE_HW`, threaded through `NodeInfoBroadcaster` as the default. Verified on a witness Meshtastic phone after the broadcast cycle (60 s after restart, then every 30 min). Existing nodes will pick this up automatically on their next NodeInfo decode.
- **Local Stats tab "Network" section now actually renders.** The Hardware Models donut on the local dashboard was hidden for everyone, even though the underlying SQLite query was returning data (143 of 458 nodes had a populated `hardware_model` column on the test RAK). Two bugs: (1) the section was section-level hidden until **roles** had data, but the deferred edge decoder bug filters role 0 (= `CLIENT`, the most common role) out at decode time, so roles is effectively always empty on v0.6.x; (2) the `HW_NAMES` lookup table on the frontend had drifted from the upstream Meshtastic `HardwareModel` enum, so any model that DID render was getting the wrong label. Fixed both: each chart now hides itself independently, the section appears as long as either has data, and `HW_NAMES` is regenerated from `mesh.proto` (covers 0..129 plus 255). The Device Roles chart will start populating once the v0.7.0 core module bundle ships the deferred decoder fix.
- **Internal:** new `node_id_source` property on `TxService` ("config" / "derived" / "random") for API + dashboard introspection. New `persist_derived_node_id` constructor flag for test isolation. Eight new tests covering source-tracking and the auto-persist path (success, no-op when pinned, no-op when random, swallowed PermissionError). Two new tests on `NodeInfoBroadcaster` for the PORTDUINO default + override.

### v0.6.7 (April 25, 2026)

Stable Meshtastic identity, NodeInfo broadcasts, and a clutch of small reliability fixes. **Core module recompile required.** Fixes Meshtastic DMs sent from a Meshpoint never arriving at recipients, even though the dashboard showed "Sent". Reported by Max_Plastix.

- **Stable `source_node_id` per Meshpoint.** Previously the Meshtastic node ID was randomly chosen on every service restart unless the user manually set `transmit.node_id` in `local.yaml` or via the dashboard radio tab. Recipients ended up seeing a brand new "ghost" Meshpoint each restart and never built a stable contact, so direct messages had nowhere to thread to. Resolution priority is now (1) `transmit.node_id` in config, (2) deterministic SHA-256 derivation from the provisioned `device.device_id` UUID (stable across reboots), (3) cryptographically random fallback with a startup WARN if neither is set. Reserved IDs (`0x00000000`, `0xFFFFFFFF`) are explicitly skipped. Existing manually-set node IDs are preserved.
- **Periodic NodeInfo broadcasts.** New `NodeInfoBroadcaster` advertises the Meshpoint's identity (long name, short name, node ID, hardware model `PRIVATE_HW`) on the mesh 60 seconds after startup and every 30 minutes after that. This is what makes recipient nodes (T-Beam, Heltec, etc.) form a contact for your Meshpoint so they can route DMs back to it. Same `source_node_id` is used for both NodeInfo and outbound DMs/text so recipients see one consistent identity.
- **Setup wizard surfaces the resolved identity.** The `meshpoint setup` Device step now prints the device ID, derived node ID, long name, and short name with their origin (`existing config` vs `auto-generated`) so you can see exactly what will be advertised on the mesh before saving.
- **Setup wizard preflight check.** `meshpoint setup` now verifies write permission to `config/local.yaml` and the existence of the `config/` directory **before** asking any of the eight questions, so it bails immediately with an actionable message instead of failing 60 seconds in after you've filled in the whole form. Hit by holmebrian during initial setup.
- **Wizard config preservation (carried over from disk).** Untouched sections of `local.yaml` (e.g. `meshcore_usb`, `mqtt`) are now preserved when re-running `meshpoint setup`, instead of getting wiped out by the wizard overlay. New `_deep_merge` helper handles nested merges. 13 unit tests cover the merge semantics.
- **Relay marked experimental, log noise tamed.** Relay TX has never worked end-to-end (see ROADMAP.md). When `relay.enabled: true` you now get a one-line WARN banner at startup making this explicit. The per-packet `Relay TX: no payload available` warning now fires only once per process and drops to DEBUG for every subsequent skip, so logs stay readable while the v0.7.0 relay completion is in flight.
- **Cross-protocol sender-name leak in DMs fixed.** Meshtastic inbound DMs were showing arbitrary MeshCore contact names ("Guzii_RedV4" leaking into a Meshtastic conversation, etc.) because the unscoped fallback in `_save_and_notify` grabbed the first available `mc:%` node row regardless of the inbound packet's protocol, then **persisted that wrong name back to the Meshtastic node row** so it stuck across reconnects. Each fallback is now scoped to its own protocol, and a parallel Meshtastic source-id lookup now runs for inbound MT direct messages (mirroring the existing broadcast path). Found mid-validation while testing the v0.6.7 NodeInfo fix.
- **Auto-cleanup of pre-v0.6.7 contamination.** New idempotent startup migration in `DatabaseManager` repairs Meshtastic node rows whose `long_name` was overwritten by a MeshCore contact name in earlier versions. Affected rows have their `long_name` reset to NULL on first restart of v0.6.7; the next NodeInfo broadcast from the real node repopulates the correct name automatically. Migration is a no-op on clean databases. (Previously-stored corrupted message rows in the `messages` table are not auto-repaired since they're an immutable per-message snapshot; delete the affected conversation if the historical naming bothers you.)
- **`docs/COMMON-ERRORS.md`** gains entries for "Meshtastic DM shows Sent but recipient never gets it" (now fixed in v0.6.7) and "Two Meshpoints with the same node ID breaking the mesh" (only happens if you `dd` clone an SD card without re-running `scripts/provision.py`).
- **`docs/RADIO-CONFIG-EXPLAINED.md`** documents the three identity sources (dashboard / wizard / yaml), their resolution priority, and the fact that identity changes require a service restart.
- **Internal:** new tests for `_resolve_node_id` (8 cases), `NodeInfoBroadcaster` (8 cases), `build_nodeinfo` round-trip through the decoder (8 cases, private repo), wizard preflight (4 cases), and the relay no-payload dedup (4 cases). 32 new tests total, all green.

### v0.6.6 (April 25, 2026)

MeshCore reliability patch. Small follow-up to v0.6.5 cleaning up rough edges around the MeshCore USB companion. No edge concentrator changes, no cloud changes.

- **Companion connects cleanly on `systemctl restart meshpoint`.** ESP32-S3 boards (Heltec V3/V4 etc.) need 6-10 seconds to be USB-ready after a reboot, but the underlying meshcore library was giving up after 5. Bumped the handshake window so cold connects work the first time instead of needing a manual USB unplug.
- **Background reconnect with DTR soft-reset.** When the initial handshake does miss anyway, the source now schedules a background reconnect with exponential backoff and pulses DTR low to soft-reset the chip on the second attempt onwards. Recovers in 30-50 seconds without user intervention. On boards where DTR is wired to RESET (the common case for ESP32 dev boards) this is a real hardware reset; on others it's a harmless no-op.
- **Health check tuning.** The MeshCore health check (in place since March) was sometimes treating slow but healthy responses as a dead connection and triggering a full reconnect cycle. We caught it on the RAK during this round of testing: every 2-3 minutes the source would tear down and rebuild, costing 15-20 seconds of MeshCore RX downtime each time. Whether this was happening on other Meshpoints in production is unknown; it was never surfaced as a user-visible symptom. The health check now passes a proper command timeout, skips the active probe when inbound events have arrived recently (proof of life), and tolerates a single transient miss before declaring the connection dead.
- **Dashboard radio tab now shows real values.** The MeshCore Companion card was stuck on `Name: Unknown / Frequency: ? MHz / SF: SF? / TX Power: ? dBm` for everyone. Dashboard was reading from the wrong source. It now reads from the same place the `meshpoint meshcore-radio` CLI does, which has always shown correct values.
- **Smarter `meshpoint meshcore-radio` CLI.** Now prompts for a full Pi reboot after applying new radio settings instead of doing a service restart that races the still-recovering USB CDC stack. Reboot is the reliable path; restarting the service mid-USB-enumeration leaves MeshCore in a half-connected state where messages don't flow.
- **Heltec V4 ACM-shift fix.** The companion would temporarily move from `/dev/ttyACM0` to `/dev/ttyACM1` during the post-config reboot, get pinned into your `local.yaml`, then become unreachable after the next Pi reboot when the kernel re-assigned it back to `/dev/ttyACM0`. The CLI now switches your config to `auto_detect: true` whenever it sees the port shift, so the companion is found wherever it lands across reboots.
- **`docs/COMMON-ERRORS.md`** gains entries for the MeshCore handshake-failed log message and spurious health-check reconnects.
- **Demoted `No MeshCore USB device found` from WARNING to INFO** with friendlier wording (it's an expected state if the source is enabled but no companion is currently plugged in, not an error).
- **Internal:** fixed deprecated `asyncio.get_event_loop()` pattern in `tests/test_message_repository.py` so the suite remains compatible with newer test files using `IsolatedAsyncioTestCase`.

### v0.6.5 (April 22, 2026)

- **Network watchdog reliability fix:** the watchdog no longer triggers an infinite reboot loop on networks where the gateway blocks ICMP. Gateway pings now fall back to `8.8.8.8` before a check is counted as a failure, and **auto-reboot is disabled by default** (`REBOOT_THRESHOLD = 0`). Stage 1 recovery (interface restart at 3 consecutive failures) is unchanged. To re-enable automatic reboots, edit `scripts/network_watchdog.py` and set `REBOOT_THRESHOLD` back to `6`. Startup banner now logs the active thresholds so you can confirm the policy at a glance. Thanks to first-time contributor [@dotchance](https://github.com/dotchance) for catching this and shipping the fix. ([#27](https://github.com/KMX415/meshpoint/pull/27))
- **Support documentation expansion:** new `docs/FAQ.md`, `docs/HARDWARE-MATRIX.md`, `docs/COMMON-ERRORS.md`, `docs/RADIO-CONFIG-EXPLAINED.md`, and `docs/MQTT-AND-MESHRADAR.md`. README "Support and documentation" section reorganized into Setup / When-something-goes-wrong / Project groups.
- **SX1302 minimum bandwidth documented:** `docs/HARDWARE-MATRIX.md` and `docs/RADIO-CONFIG-EXPLAINED.md` now explain that the SX1302 concentrator cannot tune below 125 kHz, which is why MeshCore (62.5 kHz) requires a USB companion radio for RX.

### v0.6.4 (April 16, 2026)

- **Meshtastic broadcast sender names:** received messages on public channels (LongFast, etc.) now show the sending node's long name, short name, or hex ID. Previously the UI showed the conversation key (`broadcast:meshtastic:0`) in place of the sender because the backend never resolved the source node for Meshtastic broadcast text packets. The v0.6.2 sender-name fix only covered MeshCore; this finishes the job for Meshtastic. ([#19](https://github.com/KMX415/meshpoint/issues/19))
- **Defensive frontend filter:** chat UI no longer renders strings starting with `broadcast:` as a sender label if they ever slip through.

### v0.6.3 (April 16, 2026)

- **TX channel hash fix:** messages sent from the dashboard were going out with hash 0x02 (invisible to the mesh) instead of the correct 0x08. The primary channel name defaulted to blank, producing the wrong hash. Now defaults to "LongFast" matching Meshtastic firmware. ([#21](https://github.com/KMX415/meshpoint/issues/21))
- **Primary channel editable:** channel 0 can now be renamed and saved from the Radio settings page. Previously edits reverted on refresh. ([#13](https://github.com/KMX415/meshpoint/issues/13))
- **Channel display cleanup:** Radio settings shows the actual channel name (e.g. "LongFast") instead of "Primary (LongFast)".

### v0.6.2 (April 16, 2026)

- **MQTT channel name fix:** MQTT topics now use the actual channel name (LongFast, MediumFast, ShortFast, etc.) instead of `chXX` hashes. New `ChannelResolver` maps all 8 standard Meshtastic presets and supports user-configured channel keys. ([#20](https://github.com/KMX415/meshpoint/issues/20))
- **Chat sender names:** received messages now show the sender's node name or hex ID. Previously there was no way to tell who sent what. ([#19](https://github.com/KMX415/meshpoint/issues/19))
- **Chat day dividers:** messages from different days are separated by date labels (Today, Yesterday, or the date) in the chat window.
- **Espressif USB udev rule:** installer adds a udev rule so Heltec V3/V4 and T-Beam ESP32-S3 USB serial devices are accessible to the meshpoint service user without manual group changes. ([#12](https://github.com/KMX415/meshpoint/issues/12))

### v0.6.1 (April 11, 2026)

- **Local stats dashboard:** new Stats tab on the local dashboard with 12 live Chart.js charts: protocol split, packet types, RSSI distribution, signal quality, direct vs relayed, active nodes, device roles, hardware models, relay decisions, rejection reasons, and traffic timeline. All generated locally, no cloud needed.
- **Enriched heartbeat:** edge accumulates per-packet stats in memory and sends a batched summary to Meshradar in each heartbeat instead of the cloud processing every individual packet. Same data, significantly fewer backend operations. Savings scale with fleet size.
- **Local topology layer:** map tab gains a "Topology Links" toggle showing lines between nodes with RSSI/SNR tooltips.
- **Farthest direct tracking:** tracks the farthest direct (0-hop) node heard, with distance and signal strength, visible on the stats page.
- **Relay rejection tracking:** relay engine now records why packets are rejected (duplicate, rate limited, type filtered, signal bounds), visible in local stats.

### v0.6.0 (April 8, 2026)

- **Native mesh messaging:** send and receive Meshtastic messages from the browser. Broadcast to LongFast, talk on custom channels, DM individual nodes. MeshCore messaging via USB companion. SX1302 transmits with correct sync word and encryption.
- **Chat UI:** conversations organized by channel and contact. Signal info on every received bubble. Duplicate badge for relayed messages. History persisted locally.
- **Radio config from dashboard:** region, modem preset, frequency override, TX power, duty cycle, custom channels with PSKs, and TX toggle. All configurable from the Radio tab without SSH.
- **Node discovery:** live node cards with name, ID, protocol, hardware model, signal, battery, last seen. Detail drawer with signal history. DM from node card.
- **Dashboard overhaul:** messaging tab, node cards grid, radio settings page, frequency and SF columns in packet feed.
- **CLI operational report:** `meshpoint report` command with full-screen terminal dashboard: RX stats, traffic breakdown, signal averages, system metrics, health status.
- **Setup wizard improvements:** unique random Meshtastic node ID per device (no collisions), MeshCore companion as its own wizard step.

### v0.5.5 (April 2, 2026)

- **MQTT hotfix:** shipped missing MQTT runtime files (publisher, formatter, pipeline wiring) that were absent from v0.5.4. MQTT config and docs were present but the code was not, so `mqtt.enabled: true` had no effect. Update and restart to activate MQTT publishing.

### v0.5.4 (March 30, 2026)

- **MQTT gateway:** dual-protocol MQTT publishing for Meshtastic (protobuf ServiceEnvelope) and MeshCore (JSON). Publishes to community maps (meshmap.net, NHmesh.live) and Home Assistant. Two-gate privacy model: MQTT is off by default, and only public channel traffic is published unless you explicitly allowlist a private channel. Each Meshpoint gets a unique node-format gateway ID that integrates natively with the Meshtastic ecosystem, appearing on meshmap.net, Liam Cottle's map, and other community tools. Optional JSON mirror for HA/Node-RED, auto-discovery sensor configs, and configurable location precision.
- **Packet type filter (cloud):** filter the Meshradar cloud packet feed by type (traceroute, position, text, etc.) and protocol (Meshtastic/MeshCore). Dropdown filters in the packets tab header.
- **Setup wizard MQTT step:** `meshpoint setup` now includes an MQTT opt-in prompt with broker selection and HA integration toggle.

### v0.5.3 (March 31, 2026)

- **Multi-key decryption:** packets on private Meshtastic channels now decrypt when channel keys are configured in `local.yaml`. Previously only the default key was tried. ([#5](https://github.com/KMX415/meshpoint/issues/5))
- **Heartbeat optimization:** reduced upstream heartbeat interval for lower cloud costs.

### v0.5.2 (March 31, 2026)

- **Core module binary fix:** v0.5.1 shipped updated source but stale compiled `.so` files. This release includes the correctly compiled binaries.

### v0.5.1 (March 30, 2026)

- **Non-LongFast preset fix:** `ConcentratorChannelPlan.from_radio_config()` no longer ignores spreading factor and bandwidth when using the region's default frequency. EU_868 MediumFast (SF9/BW250), ShortFast, and other presets now work correctly. Previously, any preset at the default frequency was silently overridden to LongFast (SF11/BW250). ([#4](https://github.com/KMX415/meshpoint/issues/4))

### v0.5.0 (March 29, 2026)

- **Multi-region frequency support:** 6 Meshtastic regions (US, EU_868, ANZ, IN, KR, SG_923) with auto-tuning concentrator and setup wizard region selector.
- **Preset tuning:** service channel SF and BW are configurable via `local.yaml`. Supports MediumFast, ShortFast, ShortTurbo: not just LongFast.
- **Frequency override:** set `frequency_mhz` in `local.yaml` to tune to a non-default slot within your region.
- **Full portnum decoding:** position speed/heading/altitude, power metrics, routing errors, NEIGHBORINFO, TRACEROUTE payloads.
- **`meshpoint meshcore-radio` CLI:** switch MeshCore companion frequency without re-running the full wizard. Presets (US/EU/ANZ) or custom entry.
- **Startup banner accuracy:** boot log shows the actual radio config, not just the region default.
- **Config stability:** empty YAML sections no longer crash the service on startup.

### Earlier (March 2026)

#### Early March
- **Real-time packet streaming:** cloud dashboard receives packets instantly via WebSocket. Live animated lines trace packets from source nodes to your Meshpoint on the map.
- **Cloud map overhaul:** marker clustering, signal heatmap layer, topology lines from neighborinfo data, and a live Recent Packets ticker panel.
- **SenseCap M1 support:** auto-detects SenseCap M1 carrier board via I2C probe during setup. Flash an SD card and go.
- **14 Meshtastic portnums decoded:** TEXT, POSITION, NODEINFO, TELEMETRY, ROUTING, ADMIN, WAYPOINT, DETECTION_SENSOR, PAXCOUNTER, STORE_FORWARD, RANGE_TEST, TRACEROUTE, NEIGHBORINFO, MAP_REPORT, plus encrypted packet tracking.
- **Device role extraction:** node table shows CLIENT, ROUTER, REPEATER, TRACKER, SENSOR, and other roles from NodeInfo packets.
- **Smart relay engine:** deduplication, token-bucket rate limiting, hop/type/signal filtering, independent SX1262 TX path.

#### Mid March
- **Live dashboard UX:** color-coded packet feed, decoded payload contents, 24h active node counts, version-based update indicator, and enlarged map view.
- **Cloud dashboard tabs:** tabbed layout with fleet view, interactive map controls, device-scoped filters, unified packet cards with signal strength bars, and public activity stream for visitors.
- **MeshCore USB capture:** new capture source for USB-connected MeshCore companion nodes. Auto-detects the device, configures radio frequency via the setup wizard (US/EU/ANZ presets or custom), with auto-reconnect and health monitoring. Startup banner shows all active sources.
- **Custom frequency tuning:** configurable SX1302 channel plan via `local.yaml`. Validated on live hardware with LongFast (SF11/BW250). Dual-protocol HAL patch for simultaneous Meshtastic and MeshCore sync words.
