# RFC 6455 Compliance Matrix

BloodWS implements the complete **RFC 6455** WebSocket protocol core in zero-`unsafe` Blood (`server/src/`).

| RFC 6455 Section | Requirement | Implementation Module | Enforcement |
| --- | --- | --- | --- |
| **§1.3** | `Sec-WebSocket-Accept = Base64(SHA-1(key + GUID))` | `sha1_b64.blood` | Zero-alloc FIPS 180-4 SHA-1 + RFC 4648 Base64 |
| **§4.2.1** | HTTP/1.1 `GET`, `Host`, `Upgrade: websocket`, `Connection: Upgrade`, `Sec-WebSocket-Key`, `Sec-WebSocket-Version: 13` | `handshake.blood` | Rejects HTTP/1.0, missing/duplicate `Host`, duplicate `Key`/`Version`, non-canonical 24-char Base64 keys, bare LF/NUL |
| **§4.4** | Unsupported version handling | `handshake.blood` | Fails with `.UnsupportedVersion` |
| **§5.1** | Client-to-server frames MUST be masked | `codec.blood` | Fails with `.UnmaskedClientFrame` → Close `1002` |
| **§5.2** | RSV1–3 MUST be 0 without negotiated extension | `codec.blood` | Fails with `.ReservedBitsSet` → Close `1002` |
| **§5.2** | Reserved opcodes (`0x3–0x7`, `0xB–0xF`) rejected | `codec.blood`, `rfc6455.blood` | Fails with `.ReservedOpcode` → Close `1002` |
| **§5.2** | Minimal length encoding + 64-bit MSB=0 | `codec.blood` | Rejects 16-bit `<126`, 64-bit `<65536`, MSB=1 → Close `1002` |
| **§5.3** | 4-byte XOR masking | `mask.blood` | Zero-alloc 8-byte SWAR XOR unmasking with phase rotation |
| **§5.4** | Fragmentation & interleaved control frames | `codec.blood` | Preserves fragment state across Ping/Pong; enforces cumulative byte & fragment-count caps → Close `1002` / `1009` |
| **§5.5** | Control frames MUST NOT be fragmented and ≤ 125 bytes | `codec.blood` | Fails with `.ControlFrameFragmented` / `.ControlFrameTooLarge` → Close `1002` |
| **§7.4.1** | Valid wire Close status codes | `rfc6455.blood`, `codec.blood` | Accepts `1000–1003`, `1007–1011`, `3000–4999`; rejects `1004/1005/1006/1015`, 1-byte Close payloads, and non-UTF-8 Close reasons |
| **§8.1** | Strict UTF-8 validation for Text & Close reason | `utf8_dfa.blood`, `codec.blood` | Streaming Bjoern Hoehrmann DFA + SIMD `std.bytes.validate_utf8` → Close `1007` |
| **§10** | Security considerations (CSWSH, DoS, injection) | `security.blood`, `auth.blood` | Origin allowlist, constant-time compare, path hygiene, token bucket, adaptive load shedding |
