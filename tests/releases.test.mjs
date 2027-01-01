import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequestGet } from "../functions/api/releases/latest.js";

const signed = JSON.parse(readFileSync(new URL("v008-manifest.json", import.meta.url)));
const payload = JSON.parse(atob(signed.payload));
const filename = (version, legacy = false) => "HongHUD-D4-" + version + (legacy ? "-test" : "") + "-windows-x64.zip";

function setup(t) {
  let stored;
  const fixture = { version: "v0.0.8", publishedAt: "2026-12-18T01:02:32Z", limited: false, manifest: signed, size: payload.size, hash: payload.sha256 };
  globalThis.caches = { default: {
    match: async () => stored?.clone(),
    put: async (_, response) => { stored = response; },
  }};
  t.after(() => { delete globalThis.caches; });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.startsWith("https://api.github.com/")) {
      if (fixture.limited) return new Response(null, { status: 403, headers: {"x-ratelimit-remaining":"0"} });
      return Response.json({
        tag_name: fixture.version, published_at: fixture.publishedAt, draft: false, prerelease: !!fixture.prerelease,
        assets: fixture.assets ?? (fixture.partial ? [""] : ["", ".sha256"]).map(ext =>
          ({name: filename(fixture.version, fixture.legacy) + ext, size: fixture.size, state: "uploaded"})),
      });
    }
    if (fixture.offline) throw new Error("offline");
    if (url.endsWith("/latest/download/latest.json")) return Response.json(fixture.manifest);
    const zip = filename(payload.version, fixture.legacy);
    if (fixture.legacy && url.endsWith(filename(payload.version) + ".sha256")) {
      return new Response(null, {status: fixture.error || 404});
    }
    if (url.endsWith(zip) && options.method === "HEAD") {
      return new Response(null, {headers: {"content-length": String(fixture.size)}});
    }
    if (url.endsWith(zip + ".sha256")) {
      return new Response(fixture.hash.toUpperCase() + "  " + (fixture.wrongName || zip));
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

test("when both complete pairs exist the website links the current names", async t => {
  const f = setup(t);
  f.assets = [true, false].flatMap(legacy => ["", ".sha256"].map(ext =>
    ({name: filename(f.version, legacy) + ext, state: "uploaded", size: f.size})));
  const {response, data} = await lookup();
  assert.equal(response.headers.get("X-Release-Source"), "github-api");
  assert.ok(data.downloadUrl.endsWith("/" + filename(f.version)));
  assert.equal(data.checksumUrl, data.downloadUrl + ".sha256");
});

test("never combines a current ZIP with a historical checksum or the opposite", async t => {
  const f = setup(t);
  f.offline = true;
  for (const legacy of [false, true]) {
    f.assets = [
      {name: filename(f.version, legacy), state: "uploaded", size: f.size},
      {name: filename(f.version, !legacy) + ".sha256", state: "uploaded", size: 100},
    ];
    const {response, data} = await lookup();
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("X-Release-API"), "incomplete-assets");
    assert.equal(data.downloadUrl, undefined);
  }
});

test("403 with exhausted quota resolves through a real signed release", async t => {
  setup(t).limited = true;
  const {response, data} = await lookup();
  assert.equal(response.headers.get("X-Release-API"), "rate-limited");
  assert.equal(response.headers.get("X-Release-Source"), "signed-manifest");
  assert.equal(data.version, payload.version);
  assert.equal(data.sizeBytes, payload.size);
  assert.ok(!data.fallback);
});

for (const limited of [false, true]) {
  for (const legacy of [false, true]) {
    test((limited ? "signed manifest" : "release API") + " links a complete " + (legacy ? "legacy" : "current") + " pair", async t => {
      Object.assign(setup(t), {limited, legacy});
      const {response, data} = await lookup();
      assert.equal(response.status, 200);
      const name = legacy ? "HongHUD-D4-v0.0.8-test-windows-x64.zip" : "HongHUD-D4-v0.0.8-windows-x64.zip";
      assert.ok(data.downloadUrl.endsWith("/v0.0.8/" + name));
      assert.equal(data.checksumUrl, data.downloadUrl + ".sha256");
    });
  }
}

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
  "misnamed checksum": {limited: true, wrongName: filename(payload.version, true)},
  "download service failure": {limited: true, legacy: true, error: 500},
  "wrong ZIP length": {limited: true, size: 42},
  "incorrect checksum": {limited: true, hash: "0".repeat(64)},
  "incomplete upload": {partial: true, offline: true},
  "pre-release": {prerelease: true, offline: true},
  "unpublished record": {publishedAt: null, offline: true},
  "invalid publication day": {publishedAt: "2026-02-30T00:00:00Z", offline: true},
  "unstable tag": {version: "v0.0.9-rc", offline: true},
})) {
  test(name + " never exposes an unverified package on a cold cache", async t => {
    Object.assign(setup(t), overrides);
    const {response, data} = await lookup();
    assert.equal(response.status, 503);
    assert.equal(data.downloadUrl, undefined);
  });
}

test("an expired package cannot outlive the 24-hour outage limit", async t => {
  const f = setup(t);
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  assert.equal((await lookup()).response.status, 200);
  f.limited = f.offline = true;
  now += 86399999;
  assert.equal((await lookup()).data.fallback, true);
  now++;
  const { response, data } = await lookup();
  assert.equal(response.status, 503);
  assert.equal(data.downloadUrl, undefined);
});

test("only valid Windows version components and positive integer asset sizes qualify", async t => {
  const f = setup(t);
  f.offline = true;
  for (const version of ["v0.0.65536", "v01.0.1", "v1.2.3+build"]) {
    f.version = version;
    assert.equal((await lookup()).response.status, 503);
  }
  f.version = "v65535.0.1";
  f.assets = [{name: filename(f.version), size: f.size, state: "uploaded"},
    {name: filename(f.version) + ".sha256", size: "123", state: "uploaded"}];
  assert.equal((await lookup()).response.status, 503);
  f.assets[1].size = 123;
  assert.equal((await lookup()).data.version, f.version);
});
