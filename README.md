# 💀 Cyber LSP ⚡ — Lightning Network Growth Engine

Cyberpunk-themed Lightning Network node growth platform. Batched channel opens, Fire Star topology, Ring of Fire integration, and viral network expansion. Self-custody. Zero base fee. Maximum connectivity.

## Features

- **6-Step Onboarding Wizard** — Jack In → Scan → Configure → Deploy → Nexus → Grid
- **Live API Integration** — Amboss GraphQL + LN+ REST API for real-time node data
- **Batched Channel Opens** — Multiple channels in a single transaction
- **Fire Star Topology** — 5-node fully-connected star patterns for max redundancy
- **Flares System** — Opt-in reciprocal channel discovery
- **Node Crews** — PlebNet, Zero Base Fee, Routing Guild, Cyberpunk
- **Power Level System** — Calculated from capacity, channels, LN+ rank, centrality
- **Viral Sharing** — Referral links, Twitter/X + Nostr sharing

## Requirements

- A modern web browser (Chrome, Firefox, Edge, Brave)
- Python 3.x **or** Node.js **or** any static file server (for local dev)
- A Lightning node with a public key (to use the wizard)

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/your-username/cyber-lsp.git
cd cyber-lsp
```

### 2. Serve locally

Pick any method:

**Python:**
```bash
python -m http.server 8080
```

**Node.js (npx):**
```bash
npx -y serve .
```

**Just open the file:**
```
Double-click index.html in your file explorer
```

### 3. Open in browser

```
http://localhost:8080
```

## Usage

1. Click **⚡ Jack In**
2. Paste your node's **pubkey** (66-char hex) or **pubkey@host:port**
3. System checks eligibility:
   - Node name matches `💀YOUR_NAME-Cyberpunk⚡️`
   - Minimum 0.1 BTC capacity — *or* open a channel with `💀ZIPPO-Cyberpunk⚡️` to bypass
4. Configure channel amount, number of connections, and optional Magma inbound liquidity
5. Get a **batched channel open command** to run on your node
6. While waiting for confirmations: join crews, share referral links, grow the network
7. Reciprocal channels are executed, you join the queue for Fire Star rounds

## Project Structure

```
cyber-lsp/
├── index.html      # Main page — 6-step wizard, hero, leaderboard, network
├── styles.css      # Cyberpunk design system (neon, glassmorphism, animations)
├── api.js          # Amboss GraphQL + LN+ REST API integration
├── app.js          # Wizard controller, sliders, sharing, state management
├── network.js      # Matrix rain, network graph canvas, Fire Star visualizer
├── favicon.svg     # Skull + lightning bolt icon
└── README.md       # This file
```

## APIs Used

| API | Endpoint | Auth |
|-----|----------|------|
| **Amboss** | `https://api.amboss.space/graphql` | Bearer token (optional) |
| **LN+** | `https://lightningnetwork.plus/api/2/` | Node signing (optional) |

Unauthenticated calls work for node lookup and swap discovery.

## Naming Convention

All nodes in the Cyberpunk network follow:

```
💀YOUR_NAME-Cyberpunk⚡️
```

Examples: `💀ZIPPO-Cyberpunk⚡️`, `💀NEON-Cyberpunk⚡️`, `💀GHOST-Cyberpunk⚡️`

## License

MIT
