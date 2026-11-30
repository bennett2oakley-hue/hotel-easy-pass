"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");

async function unusedPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

test("health endpoint reports service readiness without exposing configuration", async (t) => {
  const port = await unusedPort();
  const child = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let startupOutput = "";
  child.stdout.on("data", chunk => { startupOutput += chunk.toString(); });
  child.stderr.on("data", chunk => { startupOutput += chunk.toString(); });
  t.after(() => {
    if (!child.killed) child.kill("SIGTERM");
  });

  let response;
  let lastError;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) throw new Error("Server exited before listening: " + startupOutput);
    try {
      response = await fetch("http://127.0.0.1:" + port + "/api/health");
      break;
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  if (!response) throw new Error("Server did not become ready: " + String(lastError) + " " + startupOutput);

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /application\/json/);
  assert.deepEqual(await response.json(), {
    ok: true,
    service: "hotel-easy-pass",
    status: "healthy"
  });
});

test("health endpoint supports HEAD without returning a response body", async (t) => {
  const port = await unusedPort();
  const child = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "ignore", "ignore"]
  });
  t.after(() => {
    if (!child.killed) child.kill("SIGTERM");
  });

  let response;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) throw new Error("Server exited before listening");
    try {
      response = await fetch("http://127.0.0.1:" + port + "/api/health", { method: "HEAD" });
      break;
    } catch {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  assert.ok(response, "server should become ready");
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "");
});
