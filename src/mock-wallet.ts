import { SignClient } from "@walletconnect/sign-client";
import type { SignClientTypes } from "@walletconnect/types";
import {
  Wallet,
  getBytes,
  hexlify,
  isAddress,
  isHexString,
  toUtf8Bytes,
  verifyMessage
} from "ethers";

export type MockWalletOptions = {
  projectId: string;
  chainId: number;
  privateKey: string;
};

export type MockWallet = {
  address: string;
  account: string;
  pairAndApprove: (uri: string) => Promise<{ sessionTopic: string }>;
  stop: () => Promise<void>;
};

function toHexChainId(chainId: number) {
  return `0x${chainId.toString(16)}`;
}

function normalizePersonalSignParams(params: unknown): {
  message: string;
  address: string;
} {
  if (!Array.isArray(params) || params.length < 2) {
    throw new Error("personal_sign params must be [message, address]");
  }

  const a = String(params[0]);
  const b = String(params[1]);

  // Some clients send [address, message]
  if (isAddress(a) && !isAddress(b)) return { address: a, message: b };
  if (isAddress(b)) return { address: b, message: a };

  throw new Error("personal_sign params missing address");
}

export async function createMockWallet(
  opts: MockWalletOptions
): Promise<MockWallet> {
  const client = await SignClient.init({
    projectId: opts.projectId,
    metadata: {
      name: "mobile-wallet-e2e mock wallet",
      description: "Deterministic wallet for QA automation",
      url: "https://example.invalid",
      icons: []
    }
  });

  const signer = new Wallet(opts.privateKey);
  const chainId = opts.chainId;
  const account = `eip155:${chainId}:${signer.address}`;

  let sessionTopic: string | null = null;
  let resolveApproved: ((topic: string) => void) | null = null;
  let rejectApproved: ((err: Error) => void) | null = null;

  const approvedPromise = new Promise<string>((resolve, reject) => {
    resolveApproved = resolve;
    rejectApproved = reject;
  });

  client.on("session_proposal", async (proposal) => {
    try {
      const { id, params } =
        proposal as SignClientTypes.EventArguments["session_proposal"];

      const namespaces = {
        eip155: {
          chains: [`eip155:${chainId}`],
          accounts: [account],
          methods: ["eth_chainId", "eth_accounts", "personal_sign"],
          events: ["chainChanged", "accountsChanged"]
        }
      };

      // Approve immediately (this is a deterministic QA wallet).
      const { acknowledged, topic } = await client.approve({
        id,
        namespaces
      });

      const session = await acknowledged();
      sessionTopic = session.topic ?? topic;
      resolveApproved?.(sessionTopic);
    } catch (e) {
      rejectApproved?.((e as Error) ?? new Error(String(e)));
    }
  });

  client.on("session_request", async (requestEvent) => {
    const { id: requestId, topic, params } =
      requestEvent as SignClientTypes.EventArguments["session_request"];
    const { request } = params;

    try {
      if (request.method === "eth_chainId") {
        await client.respond({
          topic,
          response: {
            id: requestId,
            jsonrpc: "2.0",
            result: toHexChainId(chainId)
          }
        });
        return;
      }

      if (request.method === "eth_accounts") {
        await client.respond({
          topic,
          response: {
            id: requestId,
            jsonrpc: "2.0",
            result: [signer.address]
          }
        });
        return;
      }

      if (request.method === "personal_sign") {
        const { message, address } = normalizePersonalSignParams(request.params);
        if (address.toLowerCase() !== signer.address.toLowerCase()) {
          throw new Error("personal_sign address mismatch");
        }

        const messageBytes = isHexString(message)
          ? getBytes(message)
          : toUtf8Bytes(message);

        const signature = await signer.signMessage(messageBytes);

        // Self-check: recovered must match signer.address.
        const recovered = verifyMessage(messageBytes, signature);
        if (recovered.toLowerCase() !== signer.address.toLowerCase()) {
          throw new Error("signature recovery mismatch");
        }

        await client.respond({
          topic,
          response: {
            id: requestId,
            jsonrpc: "2.0",
            result: signature
          }
        });
        return;
      }

      throw new Error(`Unsupported method: ${request.method}`);
    } catch (e) {
      await client.respond({
        topic,
        response: {
          id: requestId,
          jsonrpc: "2.0",
          error: {
            code: 5000,
            message: (e as Error)?.message ?? String(e)
          }
        }
      });
    }
  });

  async function pairAndApprove(uri: string) {
    await client.pair({ uri });
    const topic = await approvedPromise;
    return { sessionTopic: topic };
  }

  async function stop() {
    // Best-effort: close relay transports so the process can exit cleanly.
    // The underlying API surface differs across @walletconnect versions, so keep this defensive.
    try {
      await client.core.relayer.transportClose();
    } catch {
      // ignore
    }
  }

  return {
    address: signer.address,
    account,
    pairAndApprove,
    stop
  };
}

export const DEFAULT_TEST_PRIVATE_KEY =
  // Hardhat default #0 (TEST ONLY)
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

export const DEFAULT_TEST_CHAIN_ID = 11155111;

export const DEFAULT_SIGN_MESSAGE = "Hello from mobile-wallet-e2e";
export const DEFAULT_SIGN_MESSAGE_HEX = hexlify(toUtf8Bytes(DEFAULT_SIGN_MESSAGE));
