# BloodWS Documentation

**BloodWS** is a zero-`unsafe`, low-latency, **RFC 6455 compliant WebSocket server & library** written in [Blood](https://blood-lang.org).

It is designed with a clean separation between:

- **`server/`** — The pure Blood WebSocket server & library (`blood_ws` v1.0.0) built on Blood's lexical ownership, typed effects (`needs` / `fails`), and zero-allocation hot paths (`@budget(max_heap_allocs: 0)`).
- **`client/`** — A zero-build, zero-dependency browser frontend (`index.html`, `app.js`, `style.css`) for testing multi-tab chat rooms, 1-to-1 direct messaging, wildcard Pub/Sub, and RFC 6455 wire framing.
- **`docs/`** — This ReadTheDocs documentation site.

## Key Capabilities

| Area | Details |
| --- | --- |
| **RFC 6455 Core** | Strict HTTP/1.1 `GET` upgrade, canonical Base64 `Sec-WebSocket-Key`, FIPS 180-4 SHA-1, 8-byte SWAR XOR unmasking, streaming Bjoern Hoehrmann UTF-8 DFA, Close code matrix |
| **Security (§10)** | CSWSH `Origin` allowlist, constant-time token comparison, CRLF/NUL/path-traversal guards, token-bucket rate limiting, cumulative fragment DoS caps, HTTP `503` load shedding |
| **Messaging** | Channels & chat rooms with presence, private 1-to-1 Direct Messages (DM), and exact / `*` / `>` wildcard Pub/Sub with dynamic `unsubscribe` |
| **Scale** | Generational O(1) `ConnToken` slab, lazy `Writable` epoll arming, SipHash `std.SecureMap`, O(1) `VecDeque` backpressure queues, 128B `CachePadded` Prometheus metrics |

## Next Steps

- [Installation](getting-started/installation.md) — Install Blood and add `blood_ws` to your project.
- [Quickstart](getting-started/quickstart.md) — Start the Blood server and chat across two browser tabs.
- [Testing & Conformance](testing.md) — Run `blood check`, VM/native tests, ASan, and Autobahn Testsuite.
