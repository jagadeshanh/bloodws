# BloodWS Browser Client Example

A **zero-dependency, zero-build** HTML/CSS/JS frontend example for BloodWS.

## Usage

No `npm`, Python, or build step is required — open `client/index.html` directly in your browser:

1. Start the BloodWS server:
   ```bash
   cd ../server
   blood run --release
   ```
2. Open `client/index.html` in **two browser tabs** (double-click it, or run `open client/index.html` on macOS / `xdg-open client/index.html` on Linux).
3. In Tab 1, set handle to `alice` and click **Connect**.
4. In Tab 2, set handle to `bob` and click **Connect**.
5. Test all four tabs:
   - **Channels & Chat Rooms**: Join `room.lobby` in both tabs and exchange messages with live presence.
   - **1-to-1 Direct Chat**: Send a private DM from `alice` to `bob` (open a 3rd tab as `charlie` to verify privacy).
   - **Subscriptions & Pub/Sub**: Subscribe to `orders.*` or `telemetry.>` and publish JSON events.
   - **RFC 6455 & Security Lab**: Test `Sec-WebSocket-Accept` SHA-1 calculation and masked client frame encoding.

> **No Blood toolchain installed yet?** Switch the top-bar dropdown to **Local Multi-Tab Demo (BroadcastChannel)** to test the multi-tab chat, 1-to-1 DM, and Pub/Sub UI directly between two browser tabs.
