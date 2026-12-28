(() => {
  const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

  const $ = (id) => document.getElementById(id);
  const state = {
    mode: 'ws',
    ws: null,
    bc: null,
    connected: false,
    handle: `user-${Math.floor(100 + Math.random() * 900)}`,
    activeRoom: null,
    joinedRooms: new Set(),
    subscriptions: new Set(),
    onlineUsers: new Set(),
  };

  $('handleInput').value = state.handle;
  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    $('wsUrl').value = `${wsProto}//${window.location.host}/ws`;
  }

  // --- Tabs ---
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  // --- Logging Helpers ---
  function timeNow() {
    return new Date().toISOString().slice(11, 23);
  }

  function logWire(dir, summary) {
    const row = document.createElement('div');
    row.className = 'wire-row';
    const cls = dir.toLowerCase();
    row.innerHTML = `[${timeNow()}] <span class="${cls}">${dir}</span> ${escapeHtml(summary)}`;
    const box = $('wireLog');
    box.prepend(row);
    while (box.children.length > 80) box.lastChild.remove();
  }

  function appendFeed(feedId, meta, text, extraClass = '') {
    const el = document.createElement('div');
    el.className = `msg ${extraClass}`.trim();
    el.innerHTML = `<div class="meta">${escapeHtml(meta)}</div><div>${escapeHtml(text)}</div>`;
    const feed = $(feedId);
    feed.appendChild(el);
    feed.scrollTop = feed.scrollHeight;
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  function setStatus(status) {
    const dot = $('statusDot');
    dot.className = 'dot' + (status === 'open' ? ' open' : status === 'connecting' ? ' connecting' : '');
    const label = $('statusText');
    if (label) label.textContent = status === 'open' ? 'connected' : status === 'connecting' ? 'connecting' : 'offline';
    state.connected = status === 'open';
    $('connectBtn').disabled = status !== 'closed';
    $('disconnectBtn').disabled = status === 'closed';
    $('leaveRoomBtn').disabled = !state.activeRoom;
  }

  // --- Wildcard Matcher (matches BloodWS topic_matches) ---
  function topicMatches(pattern, topic) {
    const ps = pattern.split('.');
    const ts = topic.split('.');
    let pi = 0;
    let ti = 0;
    while (pi < ps.length && ti < ts.length) {
      if (ps[pi] === '>') return pi + 1 === ps.length;
      if (ps[pi] !== '*' && ps[pi] !== ts[ti]) return false;
      pi++;
      ti++;
    }
    return pi === ps.length && ti === ts.length;
  }

  // --- Send Protocol Command ---
  function sendCommand(obj) {
    if (!state.connected) {
      logWire('SYS', 'Not connected — click Connect first.');
      return;
    }
    const wire = JSON.stringify(obj);
    logWire('TX', wire);

    if (state.mode === 'ws' && state.ws) {
      state.ws.send(wire);
    } else if (state.mode === 'local' && state.bc) {
      handleLocalCommand(obj);
    }
  }

  // --- Incoming Message Handler ---
  function handleIncoming(msg) {
    if (msg.type === 'identity') {
      state.handle = msg.subject;
      $('handleInput').value = msg.subject;
      appendFeed('chatLog', `SYS · ${timeNow()}`, `Identified as ${msg.subject}`, 'sys');
    } else if (msg.type === 'joined') {
      state.joinedRooms.add(msg.room);
      state.activeRoom = msg.room;
      renderRooms();
      if (Array.isArray(msg.members)) {
        renderPresence(msg.members.map((m) => m.subject));
      }
    } else if (msg.type === 'left') {
      state.joinedRooms.delete(msg.room);
      if (state.activeRoom === msg.room) {
        state.activeRoom = [...state.joinedRooms][0] || null;
        if (!state.activeRoom) renderPresence([]);
      }
      renderRooms();
    } else if (msg.type === 'presence') {
      appendFeed(
        'chatLog',
        `PRESENCE · #${msg.room} · ${timeNow()}`,
        `${msg.member?.subject || msg.subject} ${msg.event === 'join' ? 'joined' : 'left'} (${msg.count ?? '?'} online)`,
        'sys',
      );
      if (Array.isArray(msg.members)) {
        renderPresence(msg.members.map((m) => m.subject));
      }
    } else if (msg.type === 'message') {
      const payload = typeof msg.data === 'string' ? msg.data : JSON.stringify(msg.data);
      if (state.joinedRooms.has(msg.channel)) {
        appendFeed('chatLog', `#${msg.channel} · ${msg.from} · ${timeNow()}`, payload);
      }
      for (const pat of state.subscriptions) {
        if (topicMatches(pat, msg.channel)) {
          appendFeed('pubsubLog', `TOPIC ${msg.channel} (matched ${pat}) · from ${msg.from} · ${timeNow()}`, payload);
          break;
        }
      }
    } else if (msg.type === 'dm') {
      const payload = typeof msg.data === 'string' ? msg.data : JSON.stringify(msg.data);
      appendFeed('dmLog', `DM from ${msg.from} -> you · ${timeNow()}`, payload, 'dm');
    } else if (msg.type === 'dm_sent') {
      appendFeed('dmLog', `Sent to ${msg.to} · ${timeNow()}`, 'Private 1-to-1 message dispatched to peer.', 'sys');
    } else if (msg.type === 'users' && Array.isArray(msg.users)) {
      state.onlineUsers = new Set(msg.users.map((u) => u.subject));
      renderUsers();
    } else if (msg.type === 'subscribed') {
      state.subscriptions.add(msg.pattern);
      renderSubs();
    } else if (msg.type === 'unsubscribed') {
      state.subscriptions.delete(msg.pattern);
      renderSubs();
    } else if (msg.type === 'error') {
      const detail = `${msg.code}${msg.to ? ` (${msg.to})` : ''}`;
      appendFeed('chatLog', `ERROR · ${timeNow()}`, detail, 'sys');
      if (msg.to || msg.code === 'DeliveryFailed' || msg.code === 'UserNotFound') {
        appendFeed('dmLog', `ERROR · ${timeNow()}`, detail, 'sys');
      }
    }
  }

  // --- Local Multi-Tab Demo Mode (BroadcastChannel) ---
  function handleLocalCommand(cmd) {
    if (cmd.op === 'identify') {
      state.handle = cmd.name;
      state.onlineUsers.add(state.handle);
      state.bc.postMessage({ kind: 'announce', subject: state.handle });
      handleIncoming({ type: 'identity', subject: state.handle });
      renderUsers();
    } else if (cmd.op === 'users') {
      state.bc.postMessage({ kind: 'who' });
      handleIncoming({ type: 'users', users: [...state.onlineUsers].map((s) => ({ subject: s })) });
    } else if (cmd.op === 'join') {
      state.joinedRooms.add(cmd.room);
      state.activeRoom = cmd.room;
      const ev = { type: 'presence', event: 'join', room: cmd.room, subject: state.handle };
      state.bc.postMessage({ kind: 'ws', msg: ev });
      handleIncoming(ev);
      handleIncoming({ type: 'joined', room: cmd.room });
    } else if (cmd.op === 'leave') {
      state.joinedRooms.delete(cmd.room);
      const ev = { type: 'presence', event: 'leave', room: cmd.room, subject: state.handle };
      state.bc.postMessage({ kind: 'ws', msg: ev });
      handleIncoming({ type: 'left', room: cmd.room });
    } else if (cmd.op === 'chat' || cmd.op === 'publish') {
      const channel = cmd.channel || cmd.room;
      const ev = { type: 'message', channel, from: state.handle, data: cmd.data };
      state.bc.postMessage({ kind: 'ws', msg: ev });
      handleIncoming(ev);
    } else if (cmd.op === 'dm') {
      const ev = { type: 'dm', from: state.handle, to: cmd.to, data: cmd.data };
      state.bc.postMessage({ kind: 'dm', target: cmd.to, msg: ev });
      handleIncoming({ type: 'dm_sent', to: cmd.to });
    } else if (cmd.op === 'subscribe') {
      handleIncoming({ type: 'subscribed', pattern: cmd.pattern });
    } else if (cmd.op === 'unsubscribe') {
      handleIncoming({ type: 'unsubscribed', pattern: cmd.pattern });
    }
  }

  function resetSessionState() {
    state.activeRoom = null;
    state.joinedRooms.clear();
    state.subscriptions.clear();
    state.onlineUsers.clear();
    renderRooms();
    renderPresence([]);
    renderUsers();
    renderSubs();
  }

  // --- Connect / Disconnect ---
  function connect() {
    resetSessionState();
    state.mode = $('transportMode').value;
    state.handle = $('handleInput').value.trim() || state.handle;

    if (state.mode === 'ws') {
      const baseUrl = $('wsUrl').value.trim();
      const sep = baseUrl.includes('?') ? '&' : '?';
      const url = `${baseUrl}${sep}name=${encodeURIComponent(state.handle)}`;
      setStatus('connecting');
      logWire('SYS', `Connecting to BloodWS server at ${url}...`);

      const ws = new WebSocket(url);
      state.ws = ws;

      ws.addEventListener('open', () => {
        setStatus('open');
        logWire('SYS', `Upgraded via RFC 6455 HTTP/1.1 101 (${url})`);
        sendCommand({ op: 'identify', name: state.handle });
        sendCommand({ op: 'users' });
      });

      ws.addEventListener('message', (ev) => {
        logWire('RX', String(ev.data));
        try {
          handleIncoming(JSON.parse(String(ev.data)));
        } catch {
          appendFeed('chatLog', `RAW · ${timeNow()}`, String(ev.data));
        }
      });

      ws.addEventListener('close', (ev) => {
        logWire('SYS', `Closed (code=${ev.code}${ev.reason ? `, reason=${ev.reason}` : ''})`);
        setStatus('closed');
        state.ws = null;
      });

      ws.addEventListener('error', () => {
        logWire('SYS', 'WebSocket error — ensure BloodWS server is running (cd server && blood run --release), or switch to Local Multi-Tab Demo mode.');
      });
    } else {
      const bc = new BroadcastChannel('bloodws-local-demo');
      state.bc = bc;
      state.onlineUsers.add(state.handle);
      bc.onmessage = (ev) => {
        const pkt = ev.data;
        if (pkt.kind === 'announce') {
          state.onlineUsers.add(pkt.subject);
          renderUsers();
        } else if (pkt.kind === 'who') {
          bc.postMessage({ kind: 'announce', subject: state.handle });
        } else if (pkt.kind === 'ws') {
          logWire('RX', JSON.stringify(pkt.msg));
          handleIncoming(pkt.msg);
        } else if (pkt.kind === 'dm' && pkt.target === state.handle) {
          logWire('RX', JSON.stringify(pkt.msg));
          handleIncoming(pkt.msg);
        }
      };
      setStatus('open');
      logWire('SYS', 'Connected in Local Multi-Tab Demo mode (BroadcastChannel). Open this file in a second tab!');
      bc.postMessage({ kind: 'announce', subject: state.handle });
      bc.postMessage({ kind: 'who' });
      renderUsers();
    }
  }

  function disconnect() {
    if (state.ws) {
      state.ws.close(1000, 'client disconnect');
      state.ws = null;
    }
    if (state.bc) {
      state.bc.close();
      state.bc = null;
    }
    resetSessionState();
    setStatus('closed');
    logWire('SYS', 'Disconnected.');
  }

  // --- UI Renderers ---
  function renderRooms() {
    $('activeRoomLabel').textContent = state.activeRoom || 'none';
    $('leaveRoomBtn').disabled = !state.activeRoom;
    const ul = $('joinedRoomsList');
    ul.innerHTML = '';
    for (const room of state.joinedRooms) {
      const li = document.createElement('li');
      li.className = room === state.activeRoom ? 'active' : '';
      li.textContent = `#${room}`;
      li.addEventListener('click', () => {
        state.activeRoom = room;
        renderRooms();
      });
      ul.appendChild(li);
    }
  }

  function renderPresence(names) {
    const ul = $('presenceList');
    ul.innerHTML = '';
    for (const name of names) {
      const li = document.createElement('li');
      li.textContent = name;
      ul.appendChild(li);
    }
  }

  function renderUsers() {
    const ul = $('onlineUsersList');
    ul.innerHTML = '';
    for (const user of state.onlineUsers) {
      const li = document.createElement('li');
      li.textContent = user === state.handle ? `${user} (you)` : user;
      li.addEventListener('click', () => {
        if (user !== state.handle) $('dmTargetInput').value = user;
      });
      ul.appendChild(li);
    }
  }

  function renderSubs() {
    const ul = $('subsList');
    ul.innerHTML = '';
    for (const pat of state.subscriptions) {
      const li = document.createElement('li');
      li.innerHTML = `<span>${escapeHtml(pat)}</span><button class="btn small">Unsub</button>`;
      li.querySelector('button').addEventListener('click', () => {
        sendCommand({ op: 'unsubscribe', pattern: pat });
      });
      ul.appendChild(li);
    }
  }

  // --- Event Listeners ---
  $('connectBtn').addEventListener('click', connect);
  $('disconnectBtn').addEventListener('click', disconnect);
  $('clearWireBtn').addEventListener('click', () => { $('wireLog').innerHTML = ''; });

  $('joinRoomBtn').addEventListener('click', () => {
    const room = $('roomInput').value.trim();
    if (room) sendCommand({ op: 'join', room });
  });

  $('leaveRoomBtn').addEventListener('click', () => {
    if (state.activeRoom) sendCommand({ op: 'leave', room: state.activeRoom });
  });

  document.querySelectorAll('[data-quick-room]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('roomInput').value = btn.dataset.quickRoom;
      sendCommand({ op: 'join', room: btn.dataset.quickRoom });
    });
  });

  $('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('chatMessageInput').value.trim();
    if (!text || !state.activeRoom) return;
    sendCommand({ op: 'chat', room: state.activeRoom, data: text });
    $('chatMessageInput').value = '';
  });

  $('refreshUsersBtn').addEventListener('click', () => sendCommand({ op: 'users' }));

  $('dmForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const to = $('dmTargetInput').value.trim();
    const text = $('dmMessageInput').value.trim();
    if (!to || !text) return;
    sendCommand({ op: 'dm', to, data: text });
    appendFeed('dmLog', `DM you -> ${to} · ${timeNow()}`, text, 'dm');
    $('dmMessageInput').value = '';
  });

  $('subBtn').addEventListener('click', () => {
    const pattern = $('subPatternInput').value.trim();
    if (pattern) sendCommand({ op: 'subscribe', pattern });
  });

  document.querySelectorAll('[data-quick-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('subPatternInput').value = btn.dataset.quickSub;
      sendCommand({ op: 'subscribe', pattern: btn.dataset.quickSub });
    });
  });

  $('pubBtn').addEventListener('click', () => {
    const channel = $('pubChannelInput').value.trim();
    const raw = $('pubPayloadInput').value.trim();
    if (!channel) return;
    let data = raw;
    try { data = JSON.parse(raw); } catch { /* keep as string */ }
    sendCommand({ op: 'publish', channel, data });
  });

  // --- Pure JS FIPS 180-4 SHA-1 (works on file://, http://, and https://) ---
  function sha1Bytes(inputBytes) {
    const len = inputBytes.length;
    const bitLen = len * 8;
    const paddedLen = Math.ceil((len + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(inputBytes);
    padded[len] = 0x80;
    const dv = new DataView(padded.buffer);
    dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(paddedLen - 4, bitLen >>> 0, false);

    let h0 = 0x67452301;
    let h1 = 0xefcdab89;
    let h2 = 0x98badcfe;
    let h3 = 0x10325476;
    let h4 = 0xc3d2e1f0;
    const w = new Uint32Array(80);
    const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;

    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);

      let a = h0, b = h1, c = h2, d = h3, e = h4;
      for (let i = 0; i < 80; i++) {
        let f, k;
        if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
        else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
        else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = b ^ c ^ d; k = 0xca62c1d6; }
        const tmp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
        e = d; d = c; c = rotl(b, 30); b = a; a = tmp;
      }
      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
    }

    const out = new Uint8Array(20);
    const odv = new DataView(out.buffer);
    odv.setUint32(0, h0, false);
    odv.setUint32(4, h1, false);
    odv.setUint32(8, h2, false);
    odv.setUint32(12, h3, false);
    odv.setUint32(16, h4, false);
    return out;
  }

  // --- RFC 6455 Lab Helpers ---
  function computeAccept() {
    const key = $('rfcKeyInput').value.trim();
    const canonical = /^[A-Za-z0-9+/]{21}[AQgw]==$/.test(key);
    const enc = new TextEncoder().encode(key + WS_GUID);
    const bytes = sha1Bytes(enc);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    const accept = btoa(bin);
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    $('rfcAcceptOut').textContent =
      `Canonical Base64 Key : ${canonical ? 'VALID (16-byte nonce)' : 'INVALID (rejected by BloodWS)'}\n` +
      `SHA-1 Digest (hex)   : ${hex}\n` +
      `Sec-WebSocket-Accept : ${accept}`;
  }

  function buildMaskedFrame() {
    const text = $('rfcFrameInput').value;
    const payload = new TextEncoder().encode(text);
    const maskKey = new Uint8Array(4);
    crypto.getRandomValues(maskKey);

    const len = payload.length;
    const headerLen = len < 126 ? 2 : len <= 65535 ? 4 : 10;
    const frame = new Uint8Array(headerLen + 4 + len);
    frame[0] = 0x81; // FIN=1, RSV=000, Opcode=0x1 (Text)
    if (len < 126) {
      frame[1] = 0x80 | len;
    } else if (len <= 65535) {
      frame[1] = 0x80 | 126;
      frame[2] = (len >> 8) & 0xff;
      frame[3] = len & 0xff;
    } else {
      frame[1] = 0x80 | 127;
      const view = new DataView(frame.buffer);
      view.setBigUint64(2, BigInt(len), false);
    }
    frame.set(maskKey, headerLen);
    for (let i = 0; i < len; i++) {
      frame[headerLen + 4 + i] = payload[i] ^ maskKey[i & 3];
    }

    const toHex = (arr) => [...arr].map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
    $('rfcFrameOut').textContent =
      `FIN=1  RSV=000  Opcode=0x1 (Text)  MASK=1  PayloadLen=${len}B\n` +
      `Masking Key : ${toHex(maskKey)}\n` +
      `Wire Frame  : ${toHex(frame.slice(0, 48))}${frame.length > 48 ? ` ... (${frame.length}B total)` : ''}`;
  }

  $('rfcCalcBtn').addEventListener('click', computeAccept);
  $('rfcFrameBtn').addEventListener('click', buildMaskedFrame);
  computeAccept();
  buildMaskedFrame();
  setStatus('closed');
})();
