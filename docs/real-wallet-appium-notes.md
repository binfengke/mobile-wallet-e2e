# Real Wallet (Mobile) Automation Notes

This repo’s default flow uses a **Mock Wallet** for stability and CI. If you want to demonstrate “true mobile wallet app” automation (deep links + app switching), here’s a practical path.

## Recommended Strategy

- Keep CI stable:
  - Mock Wallet E2E runs on every PR or manual dispatch.
- Add real-wallet suites as `@manual` / nightly:
  - Mobile wallet UIs change frequently (selectors + flows).
  - Real wallets add biometric/pin/security prompts that are hard to keep deterministic.

## Android + MetaMask Mobile (Example)

### Setup (Emulator)

- Install MetaMask (Play Store or APK).
- Import a **TEST-ONLY** seed phrase:
  - do not commit it, load from env var / secret manager
- Switch to a test network (e.g., Sepolia) and ensure the account has a small test balance.
- Disable extra prompts that break automation:
  - biometrics
  - lock timeout (if possible)

### Appium Approach

1. Start in Android Chrome, open the dApp.
2. Tap `Connect` to trigger WalletConnect.
3. Choose MetaMask, confirm deep link.
4. Appium switches to MetaMask app:
   - approve session
   - approve `personal_sign` request (or reject for negative test)
5. Appium returns to Chrome and asserts:
   - address shown
   - signature shown
   - recovered address matches

### Stability Tips

- Use testids whenever you control the UI (your dApp).
- For wallet apps you don’t control:
  - prefer `accessibilityId` / resource-id where available
  - avoid text-only selectors (localization changes)
  - add generous explicit waits + retry wrappers
- Record artifacts:
  - Appium screenshots on failure
  - verbose Appium logs for flaky steps

