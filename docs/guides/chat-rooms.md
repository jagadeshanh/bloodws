# Channels & Chat Rooms

BloodWS models channels and chat rooms using SipHash-seeded `std.SecureMap` tables (`server/src/pubsub.blood`) with O(k) disconnect cleanup via reverse connection indexes.

## Blood Example

See `server/examples/chat_rooms.blood`:

```blood
let hub = PubSubHub.with_key(1000u64, 500u64, 32u64, key)
let _ = hub.join_room("room.lobby", Member {
    conn_id: 1u64,
    subject: "alice",
    role: .Owner,
    joined_at_ms: 1000u64,
})?
let _ = hub.join_room("room.lobby", Member {
    conn_id: 2u64,
    subject: "bob",
    role: .Member,
    joined_at_ms: 1005u64,
})?

// Encode once, deliver to every member except the sender
let wire = SharedPayload.encode_once(.Text, "Welcome to #lobby!", 1020u64)
let recipients = hub.resolve_recipients("room.lobby", .Some(1u64))
```

## Protocol Dispatch

Use `dispatch_command` (`server/src/protocol.blood`) to process `.Join`, `.Leave`, and `.Chat` commands with presence notifications and delivery acknowledgments.

## Topic & Room Hygiene

All room names are validated by `@budget(max_heap_allocs: 0)` `is_valid_topic`:

- Non-empty, max 128 bytes
- Allowed characters: `A-Z`, `a-z`, `0-9`, `.`, `_`, `-`, `/`, `*`, `>`
- Rejects leading/trailing `.` and empty segments (`a..b`)
- Allows `>` only as the final character
