import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequestGet } from "../functions/api/releases/latest.js";

const signed = JSON.parse(readFileSync(new URL("v008-manifest.json", import.meta.url)));
const payload = JSON.parse(atob(signed.payload));
const filename = version => "HongHUD-D4-" + version + "-test-windows-x64.zip";

function setup(t) {
  let stored;
  const fixture = { version: "v0.0.8", limited: false, manifest: signed, size: payload.size, hash: payload.sha256 };
  globalThis.caches = { default: {
    match: async () => stored?.clone(),
    put: async (_, response) => { stored = response; },
  }};
  t.after(() => { delete globalThis.caches; });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.startsWith("https://api.github.com/")) {
      if (fixture.limited) return new Response(null, { status: 403, headers: {"x-ratelimit-remaining":"0"} });
      return Response.json({
        tag_name: fixture.version, draft: false, prerelease: !!fixture.prerelease,
        assets: (fixture.partial ? [""] : ["", ".sha256"]).map(ext =>
          ({name: filename(fixture.version) + ext, size: fixture.size, state: "uploaded"})),
      });
    }
    if (fixture.offline) throw new Error("offline");
    if (url.endsWith("/latest/download/latest.json")) return Response.json(fixture.manifest);
    if (url.endsWith(filename(payload.version)) && options.method === "HEAD") {
      return new Response(null, {headers: {"content-length": String(fixture.size)}});
    }
    if (url.endsWith(filename(payload.version) + ".sha256")) {
      return new Response(fixture.hash.toUpperCase() + "  " + filename(payload.version));
    }
    throw new Error("Unexpected asset");
  });
  return fixture;
}

async function lookup() {
  const pending = [];
  const response = await onRequestGet({
    request: new Request("https://honghud.app/api/releases/latest"),
    waitUntil: job => pending.push(job),
  });
  await Promise.all(pending);
  return { response, data: await response.json() };
}

test("403 with exhausted quota resolves through a real signed release", async t => {
  setup(t).limited = true;
  const {response, data} = await lookup();
  assert.equal(response.headers.get("X-Release-API"), "rate-limited");
  assert.equal(response.headers.get("X-Release-Source"), "signed-manifest");
  assert.equal(data.version, payload.version);
  assert.equal(data.sizeBytes, payload.size);
  assert.ok(!data.fallback);
});

test("after cache expiry the next stable release switches all three links together", async t => {
  const f = setup(t);
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  f.limited = true;
  assert.equal((await lookup()).data.version, "v0.0.8");
  f.limited = false;
  f.version = "v0.0.9";
  assert.equal((await lookup()).data.version, "v0.0.8");
  now += 121000;
  const {data} = await lookup();
  assert.equal(data.version, f.version);
  assert.ok(data.downloadUrl.endsWith("/v0.0.9/" + filename(f.version)));
  assert.equal(data.checksumUrl, data.downloadUrl + ".sha256");
  assert.ok(data.releaseUrl.endsWith("/tag/v0.0.9"));
  f.offline = true;
  f.partial = true;
  f.version = "v0.0.10";
  now += 121000;
  const stale = await lookup();
  assert.equal(stale.data.version, "v0.0.9");
  assert.equal(stale.data.fallback, true);
  assert.equal(stale.response.headers.get("cache-control"), "no-store");
  f.partial = false;
  assert.equal((await lookup()).data.version, f.version);
});

for (const [name, overrides] of Object.entries({
  "modified signature": {limited: true, manifest: {...signed, signature: "AAAA"}},
  "wrong ZIP length": {limited: true, size: 42},
  "incorrect checksum": {limited: true, hash: "0".repeat(64)},
  "incomplete upload": {partial: true, offline: true},
  "pre-release": {prerelease: true, offline: true},
  "unstable tag": {version: "v0.0.9-rc", offline: true},
})) {
  test(name + " never exposes an unverified package on a cold cache", async t => {
    Object.assign(setup(t), overrides);
    const {response, data} = await lookup();
    assert.equal(response.status, 503);
    assert.equal(data.downloadUrl, undefined);
  });
}
