# Testing & Conformance

All tests run directly on the **Blood toolchain** with zero external runtime dependencies.

## 1. Type, Ownership, and Effect Check

```bash
cd server
blood check
```

Verifies lexical ownership, zero-allocation `@budget(max_heap_allocs: 0)` hot paths, and typed `needs`/`fails` effects.

## 2. Blood VM Test Suites (No Clang Required)

```bash
cd server
blood test --engine vm
```

Runs all 4 test suites:

- `tests/rfc6455_tests.blood` — SHA-1 handshake vector, SWAR XOR unmasking, streaming UTF-8 DFA, Close UTF-8 validation.
- `tests/autobahn_matrix_tests.blood` — HTTP/1.0, missing/duplicate `Host` & `Key`, all 10 reserved opcodes, all 7 RSV combinations, non-minimal lengths, MSB-64, cumulative fragment caps, Close code matrix.
- `tests/pubsub_scale_tests.blood` — `SecureMap` rooms, `*`/`>` wildcards, `unsubscribe`, 1-to-1 DM lookup, protocol dispatcher, topic/path hygiene, `VecDeque` backpressure.
- `tests/google_scale_tests.blood` — Generational `ConnToken`, lazy `Writable` epoll interest, `AdmissionGuard`, keyed shard routing, `CachePadded` Prometheus histograms, `TokenBucket`, 10M drain planner.

## 3. Native AOT Tests & Sanitizers

Requires **Clang 16+** and `lld`:

```bash
cd server
blood test
blood test --asan
blood lint
blood build --release --lto thin
```

## 4. Autobahn Testsuite (Optional)

With the release server listening on `:9001`:

```bash
cd server
blood run --release &
docker run --rm \
  -v "${PWD}/fuzzingclient.json:/config/fuzzingclient.json:ro" \
  -v "${PWD}/reports:/reports" \
  crossbario/autobahn-testsuite \
  wstest -m fuzzingclient -s /config/fuzzingclient.json
```

Target zero `FAILED` cases across sections **1–7** and **9**.
