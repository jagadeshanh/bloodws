# Subscriptions & Wildcard Pub/Sub

BloodWS combines exact room membership with NATS-style wildcard topic subscriptions in a single deduplicated fan-out pass.

## Wildcard Grammar

| Pattern | Matches | Does Not Match |
| --- | --- | --- |
| `orders.created` | `orders.created` | `orders.cancelled` |
| `orders.*` | `orders.created`, `orders.paid` | `orders.eu.created` |
| `telemetry.>` | `telemetry.cpu`, `telemetry.us.west.cpu` | `orders.created` |

## Blood Example

See `server/examples/pubsub_subscriptions.blood`:

```blood
let hub = PubSubHub.with_key(1000u64, 1000u64, 64u64, key)
hub.subscribe(1u64, "orders.*")?
hub.subscribe(2u64, "orders.>")?
hub.subscribe(3u64, "orders.created")?

// Dynamically unsubscribe conn 3
let _ = hub.unsubscribe(3u64, "orders.created")

// Deduplicated recipient list -> [1, 2]
let payload = SharedPayload.encode_once(.Text, "{\"event\":\"orders.created\"}", 3000u64)
let recipients = hub.resolve_recipients("orders.created", .None)
```

## Backpressure Policies

Pair Pub/Sub fan-out with `BoundedTxQueue` (`server/src/backpressure.blood`):

- **`.DisconnectSlowClient`**: Disconnects slow consumers with Close `1008 PolicyViolation` (recommended for chat & transactional feeds).
- **`.DropOldest`**: Evicts stale quotes in O(1) via `std.VecDeque.pop_front` (recommended for market tickers; see `server/examples/market_ticker.blood`).
- **`.DropNewest`**: Sheds newest frames while preserving older queued messages.
