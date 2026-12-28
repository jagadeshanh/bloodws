# Architecture Blueprint: 10M Concurrent WebSocket Connections

This document outlines how to deploy **BloodWS** across a horizontal cluster to sustain **10,000,000 concurrent connections** with sub-millisecond in-datacenter fan-out and predictable p99 tail latency.

## 1. Fleet Sizing Math (Example Profile)

Assume **10,000,000** active connections, **250,000 connections per 64-vCPU node** (~3,906 connections per shard):

| Resource | Calculation | Estimate |
| --- | --- | --- |
| Edge nodes | 10,000,000 / 250,000 | **40 nodes** (+4 N+1 spare) |
| Shards per node | 1 event loop per core | **64 shards/node** (2,560 cluster shards) |
| RX + TX buffers (idle-optimized 8 KiB each) | 250,000 × 16 KiB | **~4.0 GiB/node** user-space |
| Kernel socket buffers (`rmem`/`wmem` 8 KiB avg) | 250,000 × 16 KiB | **~4.0 GiB/node** kernel |
| TLS session + slab metadata (~4 KiB/conn) | 250,000 × 4 KiB | **~1.0 GiB/node** |
| Total cluster RAM (incl. headroom) | 40 × ~16–24 GiB | **~640–960 GiB** fleet-wide |

> Note: Tuning per-connection rings down from 16 KiB to 4–8 KiB for mostly-idle mobile/IoT sockets cuts RAM by 2–4×. High-throughput trading clients can attach larger dynamic queues per route.

## 2. Why Single-Threaded Shards Scale Cleanly

1. **Zero Mutex Contention**: Each shard exclusively owns its `Poll` reactor, slab of `ConnSlot` entries, `PubSubHub`, and `ShardMetrics`. No locks sit on the hot path.
2. **Kernel Load-Balancing (`SO_REUSEPORT`)**: Every shard binds the same port with `SO_REUSEPORT` so the Linux kernel hashes incoming 4-tuples straight to a core's accept queue.
3. **Encode Once, Fan Out Everywhere**: `SharedPayload.encode_once` serializes each broadcast frame a single time before delivering references across thousands of room subscribers.
4. **Slow-Consumer Isolation**: `BoundedTxQueue` caps queued bytes per socket. Under `DisconnectSlowClient` (`1008`) or `DropOldest` (quotes), one stalled cellular client cannot affect the shard's p99 latency.
5. **Cross-Node Pub/Sub (`ShardBus`)**: Topics hash deterministically via `fnv1a_64(channel) % total_shards`. Local subscribers receive frames directly; remote subscribers receive one batched `ShardEnvelope` over a persistent mesh (NATS, Redis Streams, or custom TCP/QUIC fabric).
6. **No Thundering Herd on Deploy**: During SIGTERM, `compute_drain_delay_ms` spreads `1001 Going Away` frames across a configurable 45-second jitter window (~222k closes/sec fleet-wide, ~5.5k/sec per node).

## 3. Linux Kernel Tuning (`sysctl.conf`)

```ini
fs.file-max = 2097152
fs.nr_open = 2097152
net.core.somaxconn = 65535
net.core.netdev_max_backlog = 262144
net.ipv4.tcp_max_syn_backlog = 65535
net.ipv4.ip_local_port_range = 1024 65535
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_fin_timeout = 15
net.ipv4.tcp_rmem = 4096 87380 16777216
net.ipv4.tcp_wmem = 4096 16384 16777216
net.core.optmem_max = 16777216
net.ipv4.tcp_nodelay = 1
```

Set `LimitNOFILE=1048576` in systemd (or container `ulimit -n`).

## 4. Load-Testing Checklist

- Validate RFC 6455 compliance with the **Autobahn Testsuite** (`wstest`).
- Ramp connection churn separately from steady-state fan-out (e.g. 20k TLS handshakes/sec vs 2M frames/sec broadcast).
- Inject artificial slow readers (TCP window 0) to confirm `bloodws_slow_disconnects_total` climbs without spiking healthy client p99.
- Trigger rolling pod restarts and verify reconnect jitter stays flat across the `drain_window_ms` window.
