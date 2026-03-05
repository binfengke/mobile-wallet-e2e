import { EthereumProvider } from "@walletconnect/ethereum-provider";
import { hexlify, isHexString, toUtf8Bytes } from "ethers";
import "./style.css";

const CHAIN_ID = 11155111; // Sepolia (safe default for demos)
const SIGN_MESSAGE = "Hello from mobile-wallet-e2e";
const SIGN_MESSAGE_HEX = hexlify(toUtf8Bytes(SIGN_MESSAGE));

type AppState = {
  provider: InstanceType<typeof EthereumProvider> | null;
  displayUri: string | null;
  address: string | null;
  chainIdHex: string | null;
  signature: string | null;
  lastError: string | null;
};

const state: AppState = {
  provider: null,
  displayUri: null,
  address: null,
  chainIdHex: null,
  signature: null,
  lastError: null
};

function el<T extends HTMLElement>(selector: string) {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`Missing element: ${selector}`);
  return node as T;
}

function render() {
  el<HTMLSpanElement>('[data-testid="status"]').textContent = state.address
    ? `connected: ${state.address} (${state.chainIdHex ?? "?"})`
    : "disconnected";

  el<HTMLSpanElement>('[data-testid="status"]').className = state.address
    ? "ok"
    : "bad";

  const uriArea = el<HTMLTextAreaElement>('[data-testid="wc-uri"]');
  uriArea.value = state.displayUri ?? "";

  el<HTMLTextAreaElement>('[data-testid="signature"]').value =
    state.signature ?? "";

  el<HTMLTextAreaElement>('[data-testid="error"]').value = state.lastError ?? "";

  el<HTMLTextAreaElement>('[data-testid="sign-message-hex"]').value =
    SIGN_MESSAGE_HEX;

  el<HTMLButtonElement>('[data-testid="connect"]').disabled = !!state.address;
  el<HTMLButtonElement>('[data-testid="disconnect"]').disabled = !state.address;
  el<HTMLButtonElement>('[data-testid="sign"]').disabled = !state.address;
}

async function ensureProvider() {
  if (state.provider) return state.provider;

  const projectId = import.meta.env.VITE_WC_PROJECT_ID as string | undefined;
  if (!projectId) {
    throw new Error(
      "Missing VITE_WC_PROJECT_ID. Set WC_PROJECT_ID in .env and run via pnpm mobile:e2e"
    );
  }

  const provider = await EthereumProvider.init({
    projectId,
    chains: [CHAIN_ID],
    showQrModal: false,
    methods: ["eth_chainId", "eth_accounts", "personal_sign"],
    events: ["chainChanged", "accountsChanged"],
    metadata: {
      name: "mobile-wallet-e2e demo dApp",
      description: "Mobile WalletConnect QA automation demo",
      url: "https://example.invalid",
      icons: []
    }
  });

  provider.on("display_uri", (uri: string) => {
    state.displayUri = uri;
    render();
  });

  provider.on("accountsChanged", (accounts: string[]) => {
    state.address = accounts?.[0] ?? null;
    render();
  });

  provider.on("chainChanged", (chainIdHex: string) => {
    state.chainIdHex = chainIdHex;
    render();
  });

  state.provider = provider;
  return provider;
}

async function connect() {
  state.lastError = null;
  state.signature = null;
  render();

  const provider = await ensureProvider();
  await provider.connect();

  const accounts = (await provider.request({
    method: "eth_accounts"
  })) as string[];

  const chainIdHex = (await provider.request({
    method: "eth_chainId"
  })) as string;

  state.address = accounts?.[0] ?? null;
  state.chainIdHex = isHexString(chainIdHex) ? chainIdHex : null;
  render();
}

async function disconnect() {
  state.lastError = null;
  render();

  if (!state.provider) return;
  await state.provider.disconnect();

  state.displayUri = null;
  state.address = null;
  state.chainIdHex = null;
  state.signature = null;
  render();
}

async function sign() {
  state.lastError = null;
  state.signature = null;
  render();

  const provider = await ensureProvider();
  const addr = state.address;
  if (!addr) throw new Error("Not connected");

  const sig = (await provider.request({
    method: "personal_sign",
    params: [SIGN_MESSAGE_HEX, addr]
  })) as string;

  state.signature = sig;
  render();
}

function mount() {
  const app = el<HTMLDivElement>("#app");
  app.innerHTML = `
    <div class="card">
      <h1>WalletConnect Mobile Demo</h1>
      <p>Designed for Appium-driven Android Chrome E2E testing. Displays pairing URI for deterministic mock-wallet pairing.</p>

      <div class="row">
        <button data-testid="connect">Connect</button>
        <button data-testid="sign">Sign Message</button>
        <button data-testid="disconnect">Disconnect</button>
      </div>

      <div class="row">
        <div>Status: <span data-testid="status" class="bad">disconnected</span></div>
      </div>

      <label>WalletConnect pairing URI (for the test runner / mock wallet)</label>
      <textarea data-testid="wc-uri" rows="3" readonly></textarea>

      <label>Sign message (hex)</label>
      <textarea data-testid="sign-message-hex" rows="2" readonly></textarea>

      <label>Signature</label>
      <textarea data-testid="signature" rows="3" readonly></textarea>

      <label>Last error</label>
      <textarea data-testid="error" rows="3" readonly></textarea>
    </div>
  `;

  el<HTMLButtonElement>('[data-testid="connect"]').addEventListener(
    "click",
    async () => {
      try {
        await connect();
      } catch (e) {
        state.lastError = (e as Error)?.message ?? String(e);
        render();
      }
    }
  );

  el<HTMLButtonElement>('[data-testid="disconnect"]').addEventListener(
    "click",
    async () => {
      try {
        await disconnect();
      } catch (e) {
        state.lastError = (e as Error)?.message ?? String(e);
        render();
      }
    }
  );

  el<HTMLButtonElement>('[data-testid="sign"]').addEventListener(
    "click",
    async () => {
      try {
        await sign();
      } catch (e) {
        state.lastError = (e as Error)?.message ?? String(e);
        render();
      }
    }
  );

  render();
}

mount();
