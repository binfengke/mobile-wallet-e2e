import "dotenv/config";
import { spawn } from "node:child_process";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function killTree(child: ReturnType<typeof spawn>, name: string) {
  if (child.killed) return;
  try {
    child.kill("SIGINT");
  } catch {
    // ignore
  }
  setTimeout(() => {
    try {
      if (!child.killed) child.kill("SIGKILL");
    } catch {
      // ignore
    }
  }, 5000).unref();
  console.log(`[runner] stopping ${name}`);
}

async function waitForHttpOk(url: string, timeoutMs: number) {
  const start = Date.now();
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      const res = await fetch(url, { method: "GET" });
      if (res.ok) return;
    } catch {
      // ignore
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error(`Timeout waiting for ${url}`);
    }
    await new Promise((r) => setTimeout(r, 300));
  }
}

function requireEnv(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name} (see .env.example)`);
  return v;
}

async function main() {
  // Ensure we have a WC project id, and pass it to Vite as VITE_WC_PROJECT_ID.
  process.env.VITE_WC_PROJECT_ID = requireEnv("WC_PROJECT_ID");

  const appiumUrl = process.env.APPIUM_SERVER_URL ?? "http://127.0.0.1:4723";

  console.log("[runner] starting Vite dApp...");
  const vite = spawn("pnpm", ["exec", "vite", "--host", "0.0.0.0", "--port", "5173"], {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env
  });

  console.log("[runner] starting Appium server...");
  const appium = spawn(
    "pnpm",
    [
      "exec",
      "appium",
      "--port",
      "4723",
      "--base-path",
      "/",
      "--allow-insecure",
      "chromedriver_autodownload"
    ],
    { cwd: ROOT, stdio: "inherit", env: process.env }
  );

  const shutdown = () => {
    killTree(vite, "vite");
    killTree(appium, "appium");
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await waitForHttpOk("http://127.0.0.1:5173", 60_000);
  await waitForHttpOk(`${appiumUrl}/status`, 60_000);

  console.log("[runner] running mobile test...");
  const test = spawn("pnpm", ["run", "mobile:test"], {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env
  });

  const exitCode: number = await new Promise((resolve) => {
    test.on("exit", (code) => resolve(code ?? 1));
  });

  shutdown();
  process.exit(exitCode);
}

main().catch((e) => {
  console.error(`[runner] failed: ${(e as Error)?.message ?? String(e)}`);
  process.exit(1);
});
