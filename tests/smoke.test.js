"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const http = require("node:http");

const root = path.resolve(__dirname, "..");

test("traveler onboarding script parses and recovers from corrupt saved data", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const match = html.match(/<script>([\\s\\S]*?)<\\/script>/);
  assert.ok(match, "inline onboarding script exists");
  assert.doesNotThrow(() => new Function(match[1]));
  assert.match(match[1], /function readTraveler\\(\\)/);
  assert.match(match[1], /localStorage\\.removeItem\\("hep_traveler"\\)/);
  assert.match(match[1], /browser could not save this profile/i);
});

test("static server health endpoint and root page respond", async () => {
  const port = 32187;
  const child = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore"
  });
  const request = (route) => new Promise((resolve, reject) => {
    const req = http.get({ hostname: "127.0.0.1", port, path: route, timeout: 1500 }, res => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", chunk => body += chunk);
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("request timed out")));
  });
  try {
    let health;
    for (let attempt = 0; attempt < 30; attempt++) {
      try { health = await request("/api/health"); break; }
      catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    assert.ok(health, "server starts");
    assert.equal(health.status, 200);
    assert.equal(JSON.parse(health.body).service, "hotel-easy-pass");
    const page = await request("/");
    assert.equal(page.status, 200);
    assert.match(page.body, /HOTEL EASY PASS/);
    assert.equal(page.headers["x-frame-options"], "DENY");
  } finally {
    child.kill("SIGTERM");
  }
});

test("malformed encoded paths return a controlled client error", async () => {
  const port = 32188;
  const child = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore"
  });
  try {
    let response;
    for (let attempt = 0; attempt < 30; attempt++) {
      response = await new Promise(resolve => {
        const req = http.get({ hostname: "127.0.0.1", port, path: "/%E0%A4%A", timeout: 1000 }, res => {
          res.resume();
          res.on("end", () => resolve(res.statusCode));
        });
        req.on("error", () => resolve(null));
      });
      if (response !== null) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(response, 400);
  } finally {
    child.kill("SIGTERM");
  }
});
