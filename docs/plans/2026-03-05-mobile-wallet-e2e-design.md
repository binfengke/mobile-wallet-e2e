# Design: mobile-wallet-e2e (WalletConnect Mobile Showcase)

## Objective

Create a small but “hard” GitHub repo that demonstrates non-desktop Web3 QA/SDET ability:

- Mobile automation (Android) using Appium
- WalletConnect v2 lifecycle knowledge (pairing URI, approval, JSON-RPC requests)
- Deterministic assertions (signature recovery)
- A real-world mobile WalletConnect regression matrix

## Approach Options (Trade-offs)

1. Real wallet app automation (MetaMask/Rainbow) + mobile browser dApp
   - Pros: closest to production user journey (deep links, wallet UI)
   - Cons: flaky, frequent UI changes, hard to run in CI
2. Mock Wallet (Node) + mobile browser dApp (Appium)
   - Pros: stable, CI-friendly, still validates WalletConnect protocol + signing
   - Cons: does not cover wallet UI / deep link handling
3. Hybrid: mock wallet for CI + real wallet tests as `@manual`
   - Best balance: stable baseline plus a path to expand

This repo implements (2) with documentation enabling (3) later.

## Architecture

- `dapp/`: Vite demo dApp uses `@walletconnect/ethereum-provider` with `showQrModal=false`. It exposes `display_uri` in the UI so tests can retrieve it.
- `src/mock-wallet.ts`: WalletConnect v2 “wallet” that:
  - pairs using the URI
  - approves session for `eip155:<chainId>`
  - responds to `eth_chainId`, `eth_accounts`, `personal_sign`
  - self-checks signature recovery before replying
- `tests/mobile/wc-connect-and-sign.ts`: Appium + WebdriverIO test that:
  - opens dApp in Android Chrome via `10.0.2.2`
  - reads pairing URI from the page
  - pairs/approves using Mock Wallet
  - triggers `personal_sign` and verifies recovered address == connected address

## Success Criteria

- A new repo can be pinned as “Mobile Web3 QA” proof.
- The sample flow runs locally with minimal setup, and can be run in CI via manual workflow once secrets are configured.

