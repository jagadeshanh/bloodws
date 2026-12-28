# Changelog

All notable changes to **BloodWS** are documented in this file.

## [1.0.0] - 2026-12-28

### Added
- **Pure Blood RFC 6455 WebSocket Server & Library (`server/`)**:
  - Zero-`unsafe`, zero-allocation FIPS 180-4 SHA-1 + Base64 `Sec-WebSocket-Accept`, 8-byte SWAR XOR unmasking, streaming Bjoern Hoehrmann UTF-8 DFA, and RFC 6455 §7.4.1 Close code validation.
  - Hardened HTTP/1.1 upgrade parser enforcing `GET`, single `Host`, duplicate-header rejection, canonical 24-char Base64 `Sec-WebSocket-Key`, and RFC 7230 subprotocol tokens.
  - Enterprise RFC 6455 §10 security controls: CSWSH `Origin` allowlist, constant-time comparison, path/CRLF hygiene, fixed-point `TokenBucket`, `AdmissionGuard` HTTP `503` load shedding, and `AuthProvider` RBAC.
  - Channels & chat rooms with presence, 1-to-1 private direct messaging (`register_subject` / `resolve_direct`), exact/`*`/`>` wildcard Pub/Sub with `unsubscribe`, and `protocol.blood` command dispatcher.
  - Blood examples: `chat_rooms.blood`, `direct_chat.blood`, `pubsub_subscriptions.blood`, and `market_ticker.blood`.
- **Zero-Build Browser Client (`client/`)**: Multi-tab HTML/CSS/JS frontend demonstrating chat rooms, 1-to-1 DMs, wildcard Pub/Sub, and an interactive RFC 6455 & Security Lab.
- **ReadTheDocs Documentation (`docs/`, `mkdocs.yml`, `.readthedocs.yaml`)**: Installation, quickstart, guides, wire protocol reference, RFC 6455 compliance matrix, security model, 10M architecture, and testing guide.
