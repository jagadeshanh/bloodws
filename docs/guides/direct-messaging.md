# 1-to-1 Direct Messaging (DM)

BloodWS supports private point-to-point messaging without creating public room broadcasts. Each connection registers a handle via `PubSubHub.register_subject`, and `PubSubHub.resolve_direct` resolves the exact recipient `conn_id` in O(1) time.

## Blood Example

See `server/examples/direct_chat.blood`:

```blood
let hub = PubSubHub.with_key(256u64, 64u64, 16u64, key)
hub.register_subject(101u64, "alice")?
hub.register_subject(102u64, "bob")?

// Resolve private recipient (returns .Some(102u64))
let target = hub.resolve_direct("bob")
```

## Privacy & Cleanup Guarantees

- **Strict isolation**: `dispatch_command(..., .DirectMessage { to: "bob", message: "..." }, ...)` produces a `recipients` vector containing **only** Bob's `conn_id` — no other room members or wildcard subscribers receive it.
- **Automatic O(k) cleanup**: When a connection closes, `PubSubHub.cleanup_connection(conn_id)` removes its subject entry from both `subjects` and `conn_subject` immediately.
- **Offline detection**: Sending a DM to an offline handle returns `{"type":"error","code":"UserNotFound","to":"..."}`.
