import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { findRunningServer, getServiceState, startService, stopService } from "../lib/server.js";

function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

test("service state probes an external ComfyUI and refuses to shut it down", async (context) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "dsh-image-service-"));
  context.after(() => rmSync(dir, { recursive: true, force: true }));
  const server = await listen((req, res) => {
    if (req.url === "/system_stats" && req.method === "GET") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ system: { os: "nt" }, devices: [{ name: "RTX 4090", vram_total: 24576 }] }));
      return;
    }
    res.writeHead(404).end();
  });
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const config = {
    baseUrl,
    runtimeFile: path.join(dir, "runtime.json"),
    comfy: {
      mode: "external",
      root: "",
      python: "",
      main: "",
      cwd: "",
      args: [],
      portCandidates: [port],
      listenHost: "127.0.0.1",
      startTimeoutMs: 10000,
      idleShutdownMs: 0,
      unloadBeforeShutdown: true,
    },
  };

  const found = await findRunningServer(config, 1500);
  assert.equal(found.baseUrl, baseUrl);
  assert.equal(found.source, "config");
  const state = await getServiceState(config, 1500);
  assert.equal(state.state, "online");
  assert.equal(state.online, true);
  assert.equal(state.owned, false);
  assert.equal(state.url, baseUrl);
  assert.equal(state.source, "config");

  const started = await startService(config);
  assert.equal(started.baseUrl, baseUrl);
  assert.equal(started.startedByUs, false);
  await assert.rejects(() => stopService(config), /外部启动的 ComfyUI/);
  assert.equal((await getServiceState(config, 1500)).online, true);
});

test("external mode without a running server reports SERVER_DOWN and exposes the service error", async (context) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "dsh-image-service-"));
  context.after(() => rmSync(dir, { recursive: true, force: true }));
  const config = {
    baseUrl: "",
    runtimeFile: path.join(dir, "runtime.json"),
    comfy: {
      mode: "external",
      root: "",
      python: "",
      main: "",
      cwd: "",
      args: [],
      portCandidates: [65000],
      listenHost: "127.0.0.1",
      startTimeoutMs: 10000,
      idleShutdownMs: 0,
      unloadBeforeShutdown: true,
    },
  };

  assert.equal((await getServiceState(config, 200)).state, "offline");
  await assert.rejects(() => startService(config), /不自动启动/);
  const failed = await getServiceState(config, 200);
  assert.equal(failed.online, false);
  assert.equal(failed.state, "error");
  assert.match(failed.error, /不自动启动/);
  assert.equal(await stopService(config), false);
});
