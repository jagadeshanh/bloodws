# Security Model (RFC 6455 §10)

BloodWS is hardened by default with **zero `unsafe` blocks** across all source, example, and test files.

## Threat Mitigations

| Threat | BloodWS Mitigation | Module |
| --- | --- | --- |
| **CSWSH (RFC 6455 §10.2)** | Strict `Origin` allowlist (`SecurityPolicy.allowed_origins`); missing or unknown origins rejected by default | `security.blood` |
| **HTTP Request Smuggling / CRLF Injection** | Enforces `HTTP/1.1`, single `Host`, rejects bare LF, NUL, control bytes, duplicate `Sec-WebSocket-Key`/`Version`, invalid subprotocol tokens, and `../` or trailing `/..` paths | `handshake.blood`, `security.blood` |
| **Timing Side Channels** | Constant-time XOR reduction (`constant_time_eq`) for tokens and API keys | `security.blood`, `auth.blood` |
| **Frame Flood & Fragmentation DoS** | Fixed-point per-connection `TokenBucket` (Close `1008`), cumulative fragment byte cap (`1 MiB`, Close `1009`), fragment count cap (`64`) | `codec.blood`, `security.blood` |
| **Slowloris Upgrade Attacks** | Handshake timeout measured from immutable `connected_at_ms` with backward-clock guard | `server.blood` |
| **Slow-Consumer OOM** | Bounded `std.VecDeque` TX queue with high/low watermarks (`DisconnectSlowClient` / `DropOldest`) | `backpressure.blood` |
| **HashDoS on Room/Topic Maps** | OS CSPRNG-seeded SipHash `std.SecureMap` + keyed shard routing | `pubsub.blood`, `cluster.blood` |
| **Overload / Thundering Herd** | `AdmissionGuard` sheds new upgrades with HTTP `503 Retry-After`; jittered Close `1001` drain | `security.blood`, `cluster.blood` |

## Production TLS Deployment

Terminate **TLS 1.3 (`wss://`)** at an edge proxy or load balancer (Envoy, HAProxy, NGINX, Cloudflare), configure `SecurityPolicy.allowed_origins` explicitly, and never deploy with wildcard origins (`*`) when authenticating via cookies.
