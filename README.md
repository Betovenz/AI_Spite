# BlueSPite

Shopee product discovery, detail analysis, and Google Flow video generation pipeline driven by a local Node.js bridge and the **BlueSPite** Chrome extension.

## Architecture

```
Web UI (127.0.0.1) ⇄ Node Bridge ⇄ BlueSPite Extension ⇄ shopee.co.th / flow.google.com
```

The Node bridge never sends direct requests to Shopee or Google; every action is dispatched as a command executed inside the user's authenticated browser tab.

## Key Features

- **In-Tab Flow RPC (`ACTION.FLOW_RPC`):** Uses `flow.google.com` `batchexecute` RPCs (`server/flow-rpc.mjs`) for project creation, image upload, storyboard generation, Reference-to-Video (R2V), status polling, and multi-scene video merging.
- **Storyboard-First Pipeline:** Generates storyboard frames before R2V synthesis, with support for random or consistent character selection.
- **Extended Multi-Scene Mode:** Supports up to 3 continuous scenes via Flow Extended with per-scene custom prompts.
- **Checkpoint & Quota Guard:** Saves checkpoints before polling, retries safely, and pauses the queue automatically on quota exhaustion.

## Getting Started

1. Install dependencies and start the server/bridge:

```bash
npm install
npm start
```

2. Load the Chrome extension from the `extension/` folder via `chrome://extensions/` (Developer mode → Load unpacked) and keep an authenticated `flow.google.com` tab open.
