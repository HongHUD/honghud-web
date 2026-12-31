const releases = "https://github.com/HongHUD/HongHUD-D4/releases";
const api = "https://api.github.com/repos/HongHUD/HongHUD-D4/releases/latest";
const stable = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
// Public half of HongHUD-D4's UPDATE_PUBLIC_KEY, used by Sign-UpdateManifest.ps1.
const publicKey = { kty: "RSA", e: "AQAB", n: "zemqlbOyM-UMknYKyCiYy05j8V-8iMC8Z1dHKAv2XN9Y6f-0mQf0aWjcLLVIO5a9YXIM_sG7RjS_A1kHIFeUge12vjX-ixMwdiLmIekWLNwN8WdpqadpvwZK2sD5TQEU0id_dBHQPNk8hZ_aSH58M4fr7JJTQN7lCAw-1hvH3aHDEZ9sEmX1liGKVi2vA426ehAhFT_O_wUKpi9wLu3EvPdAn07IOQ0sRI1-v90q-MPU75y-7obJAw_Qwv4lpDycqvYvFLW0IiYJ2nvt2XKiDql6Pn3oTprvUqO-Es60JLr9fOtifqbFeIKtDA8xCsiV9BGZrp0PfIqbUwqzs_qG5HjYFQkBpsk1r7XM0lgW8KJ7uKk1nFv9MPnURhIHgDnX3ib5ABCJVeDDuWN1dtIEPUcyrDhwei7Zc8zqrtuJCKbgNsq7rSi5_ncQgM-IFWVQ9nFpJ9SsyrxL7TLMu-fei9tVI5Q6hYnOt5yPlKZn68cze2XfyngI69AHvTWnODNN" };

function filename(version, legacy) {
  return "HongHUD-D4-" + version + (legacy ? "-test" : "") + "-windows-x64.zip";
}

function release(version, sizeBytes, publishedAt = null, legacy = false) {
  if (!stable.test(version) || !Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
    throw new Error("invalid-stable-package");
  }
  const downloadUrl = releases + "/download/" + version + "/" + filename(version, legacy);
  return { version, sizeBytes, publishedAt, downloadUrl,
    checksumUrl: downloadUrl + ".sha256", releaseUrl: releases + "/tag/" + version };
}

async function read(url, signal, method = "GET") {
  const response = await fetch(url, { method, signal, headers: { "User-Agent": "HongHUD-Website" } });
  if (!response.ok) {
    const limited = response.headers.get("x-ratelimit-remaining") === "0";
    throw new Error(limited ? "rate-limited" : "http-" + response.status);
  }
  return response;
}

async function fromApi() {
  const info = await (await read(api, AbortSignal.timeout(2500))).json();
  return publishedRelease(info);
}

export function publishedRelease(info) {
  if (info.draft !== false || info.prerelease !== false) throw new Error("not-published");
  const version = info.tag_name;
  if (typeof version !== "string" || !Array.isArray(info.assets)) throw new Error("invalid-stable-package");
  const current = filename(version, false);
  const legacy = !info.assets.some(a => a.name === current || a.name === current + ".sha256");
  const name = filename(version, legacy);
  const uploaded = file => info.assets.find(a => a.name === file && a.state === "uploaded" && a.size > 0);
  const zip = uploaded(name);
  if (!zip || !uploaded(name + ".sha256")) throw new Error("incomplete-assets");
  return release(version, zip.size, info.published_at, legacy);
}

const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

// GitHub's release download path works independently of the REST quota.
async function fromManifest() {
  const signal = AbortSignal.timeout(6000);
  const response = await read(releases + "/latest/download/latest.json", signal);
  const { payload, signature } = await response.json();
  const bytes = decode(payload);
  const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("jwk", publicKey, algorithm, false, ["verify"]);
  if (!await crypto.subtle.verify(algorithm, key, decode(signature), bytes)) {
    throw new Error("bad-signature");
  }
  const { schema, version, size, sha256 } = JSON.parse(new TextDecoder().decode(bytes));
  if (schema !== 1 || !/^[0-9a-f]{64}$/.test(sha256)) throw new Error("invalid-manifest");
  let item = release(version, size);
  let checksum;
  try {
    checksum = await read(item.checksumUrl, signal);
  } catch (error) {
    if (error.message !== "http-404") throw error;
    item = release(version, size, null, true);
    checksum = await read(item.checksumUrl, signal);
  }
  const zip = await read(item.downloadUrl, signal, "HEAD");
  const [hash, assetName, extra] = (await checksum.text()).trim().split(/\s+/);
  if (Number(zip.headers.get("content-length")) !== size ||
      hash.toLowerCase() !== sha256 || extra || assetName !== item.downloadUrl.split("/").pop()) {
    throw new Error("asset-mismatch");
  }
  return item;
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
  const cache = caches.default;
  // Retain the last successful lookup for outages, but refresh after two minutes.
  let previous;
  try {
    previous = await (await cache.match(key))?.json();
    if (previous && Date.now() - previous.checked < 120000) {
      return respond(previous.item, previous.source, previous.apiStatus);
    }
  } catch (error) {
    console.warn("Release cache read", error.name);
  }

  let item, source = "github-api", apiStatus = "ok";
  try {
    item = await fromApi();
  } catch (error) {
    apiStatus = /^(rate-limited|http-\d{3}|incomplete-assets|not-published|invalid-stable-package)$/.test(error.message)
      ? error.message : "unavailable";
    source = "signed-manifest";
    try {
      item = await fromManifest();
    } catch (failure) {
      console.warn("Release lookup failed", apiStatus, failure.message);
      if (previous) return respond(previous.item, "last-verified", apiStatus, true);
      return Response.json({ error: "release-unavailable" }, { status: 503,
        headers: { "Cache-Control": "no-store", "X-Release-API": apiStatus, "Retry-After": "60" } });
    }
  }
  const stored = Response.json({ item, source, apiStatus, checked: Date.now() },
    { headers: { "Cache-Control": "public, max-age=86400" } });
  waitUntil(cache.put(key, stored).catch(error => console.warn("Release cache write", error.name)));
  return respond(item, source, apiStatus);
}
