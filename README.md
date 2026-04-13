# PPV Access

This repository is a pay-per-view video app with:

- `frontend/`: React + Vite client
- `backend/`: Express API for payment verification and secure video access
- `aleo/`: the original Aleo program and deployment helpers

The core PPV flow is now chain-agnostic:

- the frontend loads the video catalog and payment configuration from the backend
- the user pays a merchant wallet on the selected blockchain
- the backend verifies the transaction and issues a short-lived one-time access token
- the frontend redeems that token once to unlock the embedded player

## Migration status

- The `atribium` path is now wired as an EVM payment flow targeting Arbitrum Sepolia by default.
- The backend can verify either native wallet transfers or ERC-20 token transfers over JSON-RPC.
- The frontend uses an injected EVM wallet flow for payment and manual verification.
- Aleo remains available as the older reference implementation.

## Project structure

```text
.
├── aleo
├── backend
└── frontend
```

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Create env files:

```bash
cp .env.example .env.local
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

3. Add your merchant key to `.env.local`:

```bash
PRIVATE_KEY=your_private_key_here
```

4. The app defaults to the Atribium setup used here:

- Display name: `Atribium`
- Network: `Arbitrum Sepolia`
- Chain ID: `421614`
- RPC: `https://sepolia-rollup.arbitrum.io/rpc`
- Explorer: `https://sepolia.arbiscan.io/tx`

For token payments, set these in `backend/.env` or `backend/.env.local`:

- `PAYMENT_MODE=erc20`
- `PAYMENT_ASSET_NAME=PayPerView Token`
- `PAYMENT_ASSET_SYMBOL=PPV`
- `PAYMENT_ASSET_DECIMALS=18`
- `ATRIBIUM_TOKEN_ADDRESS=<deployed_token_address>`

If needed, override those values in `backend/.env`.

5. Start both apps:

```bash
npm run dev
```

6. Open:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`

## Current Atribium flow

1. The frontend fetches `/videos` and `/payment-config`.
2. The user connects an injected EVM wallet such as MetaMask.
3. The frontend switches to Arbitrum Sepolia and submits either a native payment or an ERC-20 `transfer(...)` transaction, depending on `PAYMENT_MODE`.
4. The frontend sends `transactionId`, `videoId`, and `walletAddress` to `POST /verify-payment`.
5. The backend verifies sender, recipient, receipt status, and payment amount using the configured RPC.
6. If valid, the backend returns a short-lived JWT.
7. The frontend redeems the JWT once against `GET /video/:id`.
8. The backend returns only `{ videoId }`, and the frontend builds the embed URL locally.

## Optional Aleo mode

If you want to switch the project back to Aleo:

- Set `BLOCKCHAIN=aleo` in `backend/.env`
- Set `VITE_BLOCKCHAIN=aleo` in `frontend/.env`

## Security notes

- The backend never returns a full YouTube URL, only the `videoId`.
- Access tokens expire after 5 minutes by default.
- Tokens are one-time use.
- Payment transactions are replay-protected in memory.
- Rate limiting is enabled on verification and access endpoints.
- Private keys should live only in local env files and should never be committed.

## Token deployment

This repo includes a mintable ERC-20 PPV token contract and scripts:

- Deploy token: `npm run atribium:deploy-token`
- Mint tokens: `npm run atribium:mint-token -- <recipientAddress> <amount>`

## Aleo reference implementation

The original Aleo setup is still available as the working reference path for the app. See [`aleo/README.md`](./aleo/README.md) for Leo and snarkOS setup plus deployment commands.
