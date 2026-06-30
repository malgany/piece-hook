import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const port = 5173;
const url = `http://127.0.0.1:${port}`;
const viteBin = join(process.cwd(), "node_modules", "vite", "bin", "vite.js");

function startServer() {
  return spawn(process.execPath, [viteBin, "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    stdio: "pipe",
    shell: false
  });
}

async function waitForServer(server) {
  let lastError;

  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode != null) {
      throw new Error(`Vite exited early with code ${server.exitCode}`);
    }

    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch (error) {
      lastError = error;
    }

    await delay(150);
  }

  throw lastError ?? new Error("Timed out waiting for Vite");
}

const server = startServer();
const serverOutput = [];
server.stdout.on("data", (chunk) => serverOutput.push(chunk.toString()));
server.stderr.on("data", (chunk) => serverOutput.push(chunk.toString()));

try {
  await waitForServer(server);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];

  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector(".game-shell");

  assert.equal(await page.getByTestId("target").textContent(), "600");
  assert.equal(await page.getByTestId("turns").textContent(), "3");
  assert.equal(await page.getByTestId("status").textContent(), "Pronto para arremessar");

  await page.evaluate(() => window.gameDebug.setFish([1, 5, 2, 3, 4]));
  await page.locator('[data-fish-id="1000"]').click();
  assert.equal(await page.getByTestId("selection-score").textContent(), "100 ponto(s)");
  await page.getByRole("button", { name: "Puxar peixes" }).click();
  assert.equal(await page.getByTestId("basket").textContent(), "100");
  assert.equal(await page.getByTestId("status").textContent(), "Guardar captura ou arriscar");
  assert.match(await page.getByTestId("risk").textContent(), /15,7%/);

  await page.getByRole("button", { name: "Guardar captura" }).click();
  assert.equal(await page.getByTestId("secured").textContent(), "100");
  assert.equal(await page.getByTestId("turns").textContent(), "2");

  await page.getByRole("button", { name: "Reiniciar" }).click();
  await page.evaluate(() => {
    window.gameDebug.setState({
      status: "decision",
      basketScore: 650,
      securedScore: 0,
      currentFish: [],
      selectedFishIds: [],
      turnsRemaining: 3
    });
  });
  await page.getByRole("button", { name: "Guardar captura" }).click();
  assert.equal(await page.getByTestId("status").textContent(), "Fase vencida");

  await page.getByRole("button", { name: "Reiniciar" }).click();
  await page.evaluate(() => {
    window.gameDebug.setState({
      status: "decision",
      basketScore: 50,
      securedScore: 0,
      currentFish: [],
      selectedFishIds: [],
      turnsRemaining: 1
    });
  });
  await page.getByRole("button", { name: "Guardar captura" }).click();
  assert.equal(await page.getByTestId("status").textContent(), "Fase perdida");

  assert.deepEqual(errors, []);
  await browser.close();

  console.log("Flow tests OK");
} catch (error) {
  console.error(serverOutput.join(""));
  throw error;
} finally {
  server.kill();
}
