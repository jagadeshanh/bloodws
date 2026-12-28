# BloodWS

Zero-`unsafe`, low-latency, **RFC 6455 compliant WebSocket server & library** written in [Blood](https://blood-lang.org), cleanly separated into a pure Blood server (`server/`), a zero-build multi-tab browser client example (`client/`), and ReadTheDocs documentation (`docs/`).

![BloodWS Live Multi-Tab Demo](docs/assets/bloodws-demo.jpg)

## Blood Manifests, Entry Point & Build Commands

- **Root Workspace Manifest**: [`workspace.blood`](workspace.blood) (`members: ["server"]`)
- **Package Manifest**: [`server/package.blood`](server/package.blood) (`name: "blood_ws"`, `version: "1.0.0"`, `entry: "blood_ws.main"`)
- **Server Entry Point**: [`server/src/main.blood`](server/src/main.blood) — binds `0.0.0.0:9001` (`SO_REUSEPORT`), runs the non-blocking kqueue/epoll RFC 6455 reactor ([`server/src/server.blood`](server/src/server.blood)), and serves the built-in browser client UI + `/healthz`, `/readyz`, and `/metrics`.
- **Library Root & Core Modules**: [`server/src/lib.blood`](server/src/lib.blood), [`server/src/handshake.blood`](server/src/handshake.blood), [`server/src/codec.blood`](server/src/codec.blood), [`server/src/pubsub.blood`](server/src/pubsub.blood), [`server/src/protocol.blood`](server/src/protocol.blood), [`server/src/security.blood`](server/src/security.blood)
- **Working Blood Examples**: [`server/examples/chat_rooms.blood`](server/examples/chat_rooms.blood), [`server/examples/direct_chat.blood`](server/examples/direct_chat.blood), [`server/examples/pubsub_subscriptions.blood`](server/examples/pubsub_subscriptions.blood), [`server/examples/market_ticker.blood`](server/examples/market_ticker.blood)

```bash
# Type, ownership, and effect check (from repo root)
blood check

# Run all 26 Blood tests on the VM or native AOT
blood test --engine vm
blood test

# Build optimized native release binary & run live server
cd server
blood build --release --lto thin
blood run --release
```

## Highlights

- **Pure Blood Server (`server/`)** — Zero `unsafe` blocks, lexical ownership, typed effects (`needs` / `fails`), and `@budget(max_heap_allocs: 0)` hot paths. No Node.js or npm required.
- **Full RFC 6455 Compliance** — Strict HTTP/1.1 `GET` upgrade validation (`Host`, duplicate-header rejection, canonical 24-char Base64 `Sec-WebSocket-Key`), zero-alloc FIPS 180-4 SHA-1 + Base64, 8-byte SWAR XOR unmasking, streaming Bjoern Hoehrmann UTF-8 DFA, cumulative fragment DoS caps, interleaved Ping/Pong, and RFC 6455 §7.4.1 Close code validation.
- **Security by Default (RFC 6455 §10)** — CSWSH `Origin` allowlist, constant-time token comparison, CRLF/NUL/path-traversal guards, fixed-point token-bucket rate limiting, SipHash `std.SecureMap` HashDoS defense, bounded `VecDeque` TX queues, and HTTP `503` adaptive load shedding.
- **Channels, Chat Rooms, 1-to-1 DM & Wildcard Pub/Sub** — Join/leave chat rooms with presence, private 1-to-1 direct messaging (`register_subject` / `resolve_direct`), exact/`*`/`>` wildcard subscriptions with `unsubscribe`, and encode-once `SharedPayload` fan-out.
- **Zero-Build Browser Frontend (`client/`)** — Open `client/index.html` in two browser tabs to test multi-tab chat rooms, 1-to-1 private DMs, wildcard Pub/Sub, and the RFC 6455 & Security Lab.
- **ReadTheDocs Documentation (`docs/`)** — Complete MkDocs + `.readthedocs.yaml` documentation covering installation, quickstart, guides, wire protocol, RFC 6455 compliance, security, 10M-scale architecture, and testing.

## Repository Structure

```text
.
├── server/                      # Pure Blood WebSocket Server & Library (blood_ws v1.0.0)
│   ├── package.blood            # Blood 0.0.22 package manifest
│   ├── src/                     # RFC 6455 core, codec, handshake, security, PubSub, protocol, server
│   ├── examples/                # Blood examples: chat_rooms, direct_chat, pubsub_subscriptions, market_ticker
│   └── tests/                   # Blood VM & native test suites (RFC 6455, Autobahn matrix, PubSub, scale)
├── client/                      # Zero-build Browser Frontend Example (no npm!)
│   ├── index.html               # Open in 2+ browser tabs to test chat, 1-1 DM, Pub/Sub & RFC 6455 Lab
│   ├── app.js                   # Vanilla ES2022 WebSocket client
│   ├── style.css                # Responsive dark UI
│   └── README.md
├── docs/                        # ReadTheDocs-style documentation (MkDocs)
│   ├── getting-started/         # Installation & Quickstart
│   ├── guides/                  # Chat Rooms, 1-to-1 DM, Wildcard Pub/Sub
│   ├── reference/               # Wire Protocol, RFC 6455 Matrix, Security Model
│   ├── architecture/            # 10M-Connection Architecture Blueprint
│   └── testing.md               # blood check, VM/native tests, ASan & Autobahn
├── mkdocs.yml                   # MkDocs ReadTheDocs theme config
├── .readthedocs.yaml            # ReadTheDocs v2 build config
└── .github/workflows/ci.yml     # Blood check/test/release + MkDocs docs verification
```

## Using BloodWS in Your Own Blood Project

Add `blood_ws` to your project's `package.blood`:

```blood
package my_app {
    version: "0.1.0"
    edition: "2026"

    dependencies {
        blood_ws: {
            git: "https://github.com/jagadeshanh/bloodws"
            tag: "v1.0.0"
        }
    }
}
```

### Option A: Upgrade an Existing Blood HTTP / TCP Server to WebSocket

If you already have a Blood HTTP/1.1 or TCP server, you can upgrade incoming `/ws` requests in-place using BloodWS's zero-`unsafe` handshake, security, and framing primitives:

```blood
use blood_ws.{
    parse_upgrade, write_upgrade_response, validate_handshake_path,
    check_origin, SecurityPolicy, FrameCodec, encode_server_frame,
    PubSubHub, dispatch_command, parse_command_json, SharedPayload,
    DEFAULT_MAX_MESSAGE_BYTES, DEFAULT_MAX_FRAGMENTS,
}

pub fn handle_ws_upgrade(
    raw_http: [u8],
    policy: SecurityPolicy,
    mut tx: std.bytes.Bytes,
) -> bool {
    // 1. Parse & strictly validate RFC 6455 HTTP/1.1 Upgrade headers
    let req = try { parse_upgrade(raw_http)? } catch { _e => return false }

    // 2. Enforce path hygiene (no CRLF / traversal) & CSWSH Origin allowlist
    let safe = try {
        validate_handshake_path(req.path)?
        check_origin(policy, req.origin.clone())?
        true
    } catch {
        _e => false,
    }
    if !safe {
        tx.push_str("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n")
        return false
    }

    // 3. Write HTTP/1.1 101 Switching Protocols + Sec-WebSocket-Accept
    let wrote = try { write_upgrade_response(req, mut tx)?; true } catch { _e => false }
    wrote
}
```

Once upgraded, decode incoming frames with `FrameCodec.with_limits(DEFAULT_MAX_MESSAGE_BYTES, DEFAULT_MAX_FRAGMENTS)`, dispatch rooms/DMs/Pub/Sub via `PubSubHub` + `dispatch_command`, and encode outbound frames once via `SharedPayload.encode_once` or `encode_server_frame`.

### Option B: Run BloodWS Alongside Your HTTP Server

To run the full non-blocking kqueue/epoll BloodWS reactor directly (for example, behind the same reverse proxy routing `/api/*` to your HTTP server and `/ws` to BloodWS):

```blood
use blood_ws.{ ServerConfig, SecurityPolicy, serve_ws }

pub fn start_ws() -> u8 needs { std.sys.Poll, std.sys.Net, std.sys.Random, std.sys.Clock } {
    let cfg = ServerConfig.default()
    cfg.port = 9001u16

    let sec = SecurityPolicy.enterprise_default()
    sec.allowed_origins.push("https://app.example.com")

    let _ = try { serve_ws(cfg, move sec)? } catch { std.sys.IoError { .. } => return 1u8 }
    0u8
}
```

## Quick Start

### 1. Run the Blood WebSocket Server

```bash
cd server
blood check
blood test --engine vm
blood run --release
```

### 2. Open the Browser Client in Two Tabs

BloodWS serves the browser client directly from the same Blood binary (zero Python, zero Node, zero build step). Open **`http://127.0.0.1:9001/`** in **two browser tabs** (or open `client/index.html` directly):

- **Tab 1**: Set handle to `alice` → Click **Connect** → Join `#room.lobby`.
- **Tab 2**: Set handle to `bob` → Click **Connect** → Join `#room.lobby`.
- Chat in rooms, switch to **1-to-1 Direct Chat** for private DMs, or test wildcard **Subscriptions & Pub/Sub** (`orders.*`, `telemetry.>`).

### 3. Preview ReadTheDocs Locally

```bash
pip install -r docs/requirements.txt
mkdocs serve
```

## Documentation & Policies

- **Docs**: See [docs/index.md](docs/index.md) (or build with `mkdocs serve`)
- **Security**: [SECURITY.md](SECURITY.md)
- **Contributing**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **Changelog**: [CHANGELOG.md](CHANGELOG.md)
- **License**: [MIT](LICENSE)
