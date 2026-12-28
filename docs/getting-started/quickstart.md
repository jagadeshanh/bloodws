# Quickstart (Blood Server + Two Browser Tabs)

BloodWS keeps the **Blood WebSocket server** (`server/`) completely separate from the **browser frontend** (`client/`).

## Step 1: Run the Blood WebSocket Server

```bash
cd server
blood run --release
```

The server binds `ws://0.0.0.0:9001/ws` using `SO_REUSEPORT` and strict RFC 6455 framing.

## Step 2: Open the Browser Client in Two Tabs

No `npm`, Python, bundler, or build step is required — BloodWS serves `client/index.html`, `style.css`, and `app.js` directly on port `9001`. Open **`http://127.0.0.1:9001/`** in **two browser tabs**:

1. **Tab 1**: Set your handle to `alice` and click **Connect**.
2. **Tab 2**: Set your handle to `bob` and click **Connect**.

## Step 3: Try Every Feature Across Both Tabs

1. **Channels & Chat Rooms**: Join `#room.lobby` in both tabs and exchange messages with live presence updates.
2. **1-to-1 Direct Chat**: Switch to the **1-to-1 Direct Chat** tab, select `bob`, and send a private DM. Open a 3rd tab as `charlie` to verify private isolation.
3. **Subscriptions & Pub/Sub**: Subscribe Tab 2 to `orders.*` or `telemetry.>`, then publish to `orders.created` from Tab 1.
4. **RFC 6455 & Security Lab**: Test the SHA-1 `Sec-WebSocket-Accept` handshake vector and inspect masked client frame hex bytes.

> **Tip:** If you want to preview the multi-tab UI before installing the Blood compiler, switch the client's transport selector to **Local Multi-Tab Demo (BroadcastChannel)**.
