# Wire Protocol Reference

Clients connect over standard **RFC 6455** WebSocket (`ws://host:9001/ws`, `/ws/chat`, or `/ws/pubsub`) and exchange UTF-8 JSON command frames.

## Client Commands

| Operation | JSON Payload | Server Response |
| --- | --- | --- |
| Identify handle | `{"op":"identify","name":"alice"}` | `{"type":"identity","subject":"alice","id":1}` |
| List online users | `{"op":"users"}` | `{"type":"users","users":[...]}` |
| Join channel/room | `{"op":"join","room":"room.lobby"}` | `presence` broadcast + `{"type":"joined","room":"room.lobby","count":2}` |
| Leave channel/room | `{"op":"leave","room":"room.lobby"}` | `presence` broadcast + `{"type":"left","room":"room.lobby"}` |
| Room chat | `{"op":"chat","room":"room.lobby","data":"hello"}` | `message` broadcast + `{"type":"ack","channel":"room.lobby","delivered":2}` |
| 1-to-1 DM | `{"op":"dm","to":"bob","data":"hey!"}` | Private `{"type":"dm","from":"alice","to":"bob","data":"hey!"}` + `dm_sent` |
| Subscribe | `{"op":"subscribe","pattern":"orders.*"}` | `{"type":"subscribed","pattern":"orders.*"}` |
| Unsubscribe | `{"op":"unsubscribe","pattern":"orders.*"}` | `{"type":"unsubscribed","pattern":"orders.*","removed":true}` |
| Publish | `{"op":"publish","channel":"orders.created","data":{...}}` | Deduplicated `message` fan-out + `ack` |

## Health & Metrics Endpoints

- `/healthz` — Liveness probe (`200 OK`)
- `/readyz` — Readiness probe (`200 OK`, flips immediately to `503` on graceful drain)
- `/metrics` — Prometheus exposition (`bloodws_connections_active`, `bloodws_rtt_us_bucket`, `bloodws_close_codes_total`, `bloodws_handshakes_total`)
