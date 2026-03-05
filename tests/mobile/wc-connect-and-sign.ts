import "dotenv/config";
import assert from "node:assert/strict";
import process from "node:process";
import { remote } from "webdriverio";
import { getBytes, isHexString, verifyMessage } from "ethers";
import {
  createMockWallet,
  DEFAULT_SIGN_MESSAGE_HEX,
  DEFAULT_TEST_CHAIN_ID,
  DEFAULT_TEST_PRIVATE_KEY
} from "../../src/mock-wallet.js";

function requireEnv(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name} (see .env.example)`);
  return v;
}

async function main() {
  const projectId = requireEnv("WC_PROJECT_ID");
  const appiumServerUrl = process.env.APPIUM_SERVER_URL ?? "http://127.0.0.1:4723";
  const dappBaseUrl = process.env.DAPP_BASE_URL ?? "http://10.0.2.2:5173";

  const url = new URL(appiumServerUrl);
  const driver = await remote({
    protocol: url.protocol.replace(":", ""),
    hostname: url.hostname,
    port: Number(url.port || "80"),
    path: url.pathname === "" ? "/" : url.pathname,
    logLevel: "warn",
    capabilities: {
      platformName: "Android",
      browserName: "Chrome",
      "appium:automationName": "UiAutomator2",
      "appium:deviceName": process.env.ANDROID_DEVICE_NAME ?? "Android Emulator",
      "appium:platformVersion": process.env.ANDROID_PLATFORM_VERSION || undefined,
      "appium:newCommandTimeout": 180,
      // Requires Appium server flag: --allow-insecure chromedriver_autodownload
      "appium:chromedriverAutodownload": true
    } as any
  });

  const wallet = await createMockWallet({
    projectId,
    chainId: DEFAULT_TEST_CHAIN_ID,
    privateKey: DEFAULT_TEST_PRIVATE_KEY
  });

  try {
    await driver.url(dappBaseUrl);

    const connectBtn = await driver.$('[data-testid="connect"]');
    await connectBtn.waitForDisplayed({ timeout: 30_000 });
    await connectBtn.click();

    const uriArea = await driver.$('[data-testid="wc-uri"]');
    await uriArea.waitForDisplayed({ timeout: 30_000 });

    const uri = await (async () => {
      const start = Date.now();
      while (Date.now() - start < 30_000) {
        const val = await uriArea.getValue();
        if (typeof val === "string" && val.startsWith("wc:")) return val;
        await driver.pause(250);
      }
      return "";
    })();

    assert.ok(uri.startsWith("wc:"), "expected a WalletConnect uri");

    await wallet.pairAndApprove(uri);

    const status = await driver.$('[data-testid="status"]');
    await driver.waitUntil(
      async () => {
        const txt = await status.getText();
        return txt.includes("connected: 0x");
      },
      { timeout: 30_000, timeoutMsg: "expected connected status" }
    );

    const statusTxt = await status.getText();
    const addressMatch = statusTxt.match(/connected:\s+(0x[a-fA-F0-9]{40})/);
    assert.ok(addressMatch, `failed to parse address from status: ${statusTxt}`);
    const connectedAddress = addressMatch[1]!;

    const signBtn = await driver.$('[data-testid="sign"]');
    await signBtn.click();

    const sigArea = await driver.$('[data-testid="signature"]');
    await driver.waitUntil(
      async () => {
        const sig = await sigArea.getValue();
        return typeof sig === "string" && sig.startsWith("0x") && sig.length > 100;
      },
      { timeout: 30_000, timeoutMsg: "expected signature to appear" }
    );

    const signature = String(await sigArea.getValue());
    assert.ok(signature.startsWith("0x"), "signature should be hex");

    const messageHex = DEFAULT_SIGN_MESSAGE_HEX;
    assert.ok(isHexString(messageHex), "message should be hex");

    const recovered = verifyMessage(getBytes(messageHex), signature);
    assert.equal(
      recovered.toLowerCase(),
      connectedAddress.toLowerCase(),
      "recovered address should match connected address"
    );

    console.log(`[test] OK connected=${connectedAddress} recovered=${recovered}`);
  } finally {
    await wallet.stop();
    await driver.deleteSession();
  }
}

main().catch((e) => {
  console.error(`[test] FAIL: ${(e as Error)?.message ?? String(e)}`);
  process.exit(1);
});
