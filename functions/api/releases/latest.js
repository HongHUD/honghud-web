const releases = "https://github.com/HongHUD/HongHUD-D4/releases";
const api = "https://api.github.com/repos/HongHUD/HongHUD-D4/releases/latest";
const stable = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
// Public half of HongHUD-D4's UPDATE_PUBLIC_KEY, used by Sign-UpdateManifest.ps1.
const publicKey = { kty: "RSA", e: "AQAB", n: "zemqlbOyM-UMknYKyCiYy05j8V-8iMC8Z1dHKAv2XN9Y6f-0mQf0aWjcLLVIO5a9YXIM_sG7RjS_A1kHIFeUge12vjX-ixMwdiLmIekWLNwN8WdpqadpvwZK2sD5TQEU0id_dBHQPNk8hZ_aSH58M4fr7JJTQN7lCAw-1hvH3aHDEZ9sEmX1liGKVi2vA426ehAhFT_O_wUKpi9wLu3EvPdAn07IOQ0sRI1-v90q-MPU75y-7obJAw_Qwv4lpDycqvYvFLW0IiYJ2nvt2XKiDql6Pn3oTprvUqO-Es60JLr9fOtifqbFeIKtDA8xCsiV9BGZrp0PfIqbUwqzs_qG5HjYFQkBpsk1r7XM0lgW8KJ7uKk1nFv9MPnURhIHgDnX3ib5ABCJVeDDuWN1dtIEPUcyrDhwei7Zc8zqrtuJCKbgNsq7rSi5_ncQgM-IFWVQ9nFpJ9SsyrxL7TLMu-fei9tVI5Q6hYnOt5yPlKZn68cze2XfyngI69AHvTWnODNN" };

function filename(version, legacy) {
  return "HongHUD-D4-" + version + (legacy ? "-test" : "") + "-windows-x64.zip";
}

function release(version, sizeBytes, publishedAt = null, legacy = false) {
  if (typeof version !== "string" || !stable.test(version) || version.slice(1).split(".").some(n => Number(n) > 65535) ||
      !Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
    throw new Error("invalid-stable-package");
  }
  const downloadUrl = releases + "/download/" + version + "/" + filename(version, legacy);
  return { version, sizeBytes, publishedAt, downloadUrl,
    checksumUrl: downloadUrl + ".sha256", releaseUrl: releases + "/tag/" + version };
}

export async function readRelease(url, signal, method = "GET") {
  const response = await fetch(url, { method, signal, headers: { "User-Agent": "HongHUD-Website" } });
  if (!response.ok) {
    const limited = response.status === 429 || response.headers.get("x-ratelimit-remaining") === "0";
    throw new Error(limited ? "rate-limited" : "http-" + response.status);
  }
  return response;
}

export function lookupStatus(error) {
  return /^(rate-limited|http-\d{3}|incomplete-assets|not-published|invalid-stable-package)$/.test(error.message)
    ? error.message : "unavailable";
}

async function fromApi() {
  const info = await (await readRelease(api, AbortSignal.timeout(2500))).json();
  return publishedRelease(info);
}

export function publishedRelease(info) {
  const date = info?.published_at;
  if (info?.draft !== false || info.prerelease !== false ||
      typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || !new Date(date).toISOString().startsWith(date.slice(0, 19))) {
    throw new Error("not-published");
  }
  const version = info.tag_name;
  if (typeof version !== "string" || !Array.isArray(info.assets)) throw new Error("invalid-stable-package");
  const current = filename(version, false);
  const legacy = !info.assets.some(a => a.name === current || a.name === current + ".sha256");
  const name = filename(version, legacy);
  const uploaded = file => info.assets.find(a => a.name === file && a.state === "uploaded" &&
    Number.isSafeInteger(a.size) && a.size > 0);
  const zip = uploaded(name);
  if (!zip || !uploaded(name + ".sha256")) throw new Error("incomplete-assets");
  return release(version, zip.size, info.published_at, legacy);
}

const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

// GitHub's release download path works independently of the REST quota.
export async function verifiedManifest(signal = AbortSignal.timeout(6000)) {
  const response = await readRelease(releases + "/latest/download/latest.json", signal);
  const envelope = await response.arrayBuffer();
  if (envelope.byteLength > 32768) throw new Error("invalid-manifest");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const { payload, signature } = JSON.parse(decoder.decode(envelope));
  const bytes = decode(payload);
  const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("jwk", publicKey, algorithm, false, ["verify"]);
  if (!await crypto.subtle.verify(algorithm, key, decode(signature), bytes)) {
    throw new Error("bad-signature");
  }
  const manifest = JSON.parse(decoder.decode(bytes));
  const { schema, version, size, sha256 } = manifest;
  if (schema !== 1 || typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) throw new Error("invalid-manifest");
  let item = release(version, size);
  let checksum;
  try {
    checksum = await readRelease(item.checksumUrl, signal);
  } catch (error) {
    if (error.message !== "http-404") throw error;
    item = release(version, size, null, true);
    checksum = await readRelease(item.checksumUrl, signal);
  }
  const zip = await readRelease(item.downloadUrl, signal, "HEAD");
  const [hash, assetName, extra] = (await checksum.text()).trim().split(/\s+/);
  if (Number(zip.headers.get("content-length")) !== size ||
      hash.toLowerCase() !== sha256 || extra || assetName !== item.downloadUrl.split("/").pop()) {
    throw new Error("asset-mismatch");
  }
  return { item, manifest };
}

// Both endpoints refresh after two minutes. Check timestamps explicitly so
// outages cannot extend a stale entry's lifetime when edge eviction is delayed.
export async function readCache(key) {
  try {
    const saved = await (await caches.default.match(key))?.json();
    if (!Number.isSafeInteger(saved?.checked)) return;
    const age = Date.now() - saved.checked;
    if (age >= 0 && age < 86400000) return { ...saved, fresh: age < 120000 };
  } catch (error) {
    console.warn("Release cache read", error.name);
  }
}

export async function storeCache(key, data) {
  try {
    await caches.default.put(key, Response.json({ ...data, checked: Date.now() },
      { headers: { "Cache-Control": "public, max-age=86400" } }));
  } catch (error) {
    console.warn("Release cache write", error.name);
  }
}

function respond(item, source, apiStatus, fallback = false) {
  return Response.json(fallback ? { ...item, fallback: true } : item, {
    headers: {
      "Cache-Control": fallback ? "no-store" : "public, max-age=30",
      "X-Release-Source": source,
      "X-Release-API": apiStatus,
    },
  });
}

export async function onRequestGet({ request, waitUntil }) {
  const key = new Request(new URL("/api/releases/latest?verified=1", request.url));
  const previous = await readCache(key);
  if (previous?.item && previous.fresh) {
    return respond(previous.item, previous.source, previous.apiStatus);
  }

  let item, source = "github-api", apiStatus = "ok";
  try {
    item = await fromApi();
  } catch (error) {
    apiStatus = lookupStatus(error);
    source = "signed-manifest";
    try {
      item = (await verifiedManifest()).item;
    } catch (failure) {
      console.warn("Release lookup failed", apiStatus, failure.message);
      if (previous?.item) return respond(previous.item, "last-verified", apiStatus, true);
      return Response.json({ error: "release-unavailable" }, { status: 503,
        headers: { "Cache-Control": "no-store", "X-Release-API": apiStatus, "Retry-After": "60" } });
    }
  }
  waitUntil(storeCache(key, { item, source, apiStatus }));
  return respond(item, source, apiStatus);
}
