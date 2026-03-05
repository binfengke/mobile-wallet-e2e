# WalletConnect Mobile Regression Matrix (v2)

Goal: a practical checklist for validating WalletConnect flows on **mobile** (Android/iOS) across browsers + wallets.

This repo’s automated sample covers a **stable subset** using a deterministic Mock Wallet. Real wallet apps are still important (UI + deep links), but they are best kept as `@manual` / nightly suites because UI changes frequently.

## Dimensions

- OS: Android, iOS
- Browser surface:
  - System browser (Android Chrome, iOS Safari)
  - In-app browser (e.g., Twitter/Discord/Telegram webviews)
  - Embedded WebView inside your app
- Wallets (examples):
  - EVM: MetaMask Mobile, Rainbow, Trust Wallet, Coinbase Wallet
  - Solana (if applicable): Phantom, Solflare
- Entry points:
  - Mobile browser dApp -> Wallet (deep link / universal link)
  - Desktop dApp -> Mobile wallet (QR pairing)

## Smoke (Must-Pass)

- Pairing
  - First-time connect
  - Reconnect after refresh
  - Reconnect after killing dApp process
- Session management
  - Disconnect from dApp
  - Disconnect from wallet
  - Session expiry / timeout handling
- Requests
  - `eth_accounts` / selected account
  - `eth_chainId`
  - `personal_sign` (user approves)
- Error paths
  - User rejects signature
  - User cancels connect
  - Wallet not installed / no handler for deep link
  - Wrong network (dApp requires chain X; wallet on chain Y)

## Extended (High Value)

- Chain switching
  - `wallet_switchEthereumChain`
  - `wallet_addEthereumChain`
- Transactions
  - Send tx, reject tx
  - Gas estimation failures
  - Nonce issues (pending tx)
- Typed data
  - `eth_signTypedData_v4` (domain mismatch, chainId mismatch)
- Multi-wallet / multi-session
  - Connect wallet A, then wallet B (session isolation)
  - Two dApps connected simultaneously
- Deep link edge cases
  - App not in foreground
  - Back button behavior after approval
  - Universal link fallback (iOS)

## Automation Coverage (This Repo)

- Android Chrome: connect + sign using WalletConnect v2 + Mock Wallet
- Assertions include signature recovery (crypto correctness), not only UI state

## Suggested Reporting

- Capture: video + screenshots on failure (Appium)
- Log: pairing URI, session topic, request/response ids
- Include device fingerprint: OS version, wallet version, browser version

