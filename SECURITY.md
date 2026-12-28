# Security Policy

BloodWS ships with strict defaults aligned with **RFC 6455 §10** and **zero `unsafe` blocks** in the Blood core.

## Supported Versions

| Version | Supported |
| --- | --- |
| `1.x` | Yes |

## Built-in Protections

- **Cross-Site WebSocket Hijacking (CSWSH, RFC 6455 §10.2)**: Enforces `Origin` allowlists (`ALLOWED_ORIGINS` in the standalone server, `SecurityPolicy.allowed_origins` in Blood) and rejects disallowed origins with HTTP `403 Forbidden`.
- **HTTP Request Smuggling & Header Injection**: Enforces HTTP/1.1 `GET`, single `Host`, `Connection: Upgrade`, `Upgrade: websocket`, rejects duplicate `Host` / `Sec-WebSocket-Key` / `Sec-WebSocket-Version` headers, bare LF/NUL/control bytes, and path traversal (`../`, trailing `/..`).
- **Canonical Handshake Key**: Validates exact 24-character canonical Base64 `Sec-WebSocket-Key` before computing SHA-1 `Sec-WebSocket-Accept`.
- **Timing Side-Channel Resistance**: Uses constant-time byte comparison (`constant_time_eq`) for token and API key checks.
- **Framing & DoS Protection**: Enforces client-to-server masking (`1002`), non-zero RSV rejection (`1002`), minimal length encoding (`1002`), streaming UTF-8 DFA (`1007`), cumulative fragment byte/count limits (`1009`), per-connection token-bucket rate limiting (`1008`), bounded RX/TX buffers, and HTTP `503` adaptive load shedding.

## TLS Termination

BloodWS focuses on low-latency WebSocket framing (`ws://`). In production, always terminate **TLS 1.3 (`wss://`)** at your edge proxy or load balancer (Envoy, HAProxy, NGINX, Cloudflare) and configure `ALLOWED_ORIGINS` explicitly.

## Reporting a Vulnerability

Please report security vulnerabilities privately via **GitHub Security Advisories** ("Report a vulnerability" under the repository's **Security** tab) rather than opening a public issue. Include the affected module, minimal reproducer or wire hex, and expected impact.
