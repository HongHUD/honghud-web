const repository = "HongHUD/HongHUD-D4";
const releases = `https://github.com/${repository}/releases`;

export async function onRequestGet({ request, waitUntil }) {
  const key = new Request(new URL("/api/releases/latest", request.url));
  const cache = caches.default;
  const cached = await cache.match(key);
  if (cached) return cached;

  try {
    const upstream = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "HongHUD-Website" },
      signal: AbortSignal.timeout(6000),
    });
    if (!upstream.ok) throw new Error("Release lookup failed");
    const { tag_name: version, draft, prerelease, published_at: publishedAt, assets } = await upstream.json();
    if (draft !== false || prerelease !== false || !/^v[0-9][A-Za-z0-9._+-]*$/.test(version)) {
      throw new Error("Expected a published release");
    }

    const filename = `HongHUD-D4-${version}-test-windows-x64.zip`;
    const uploaded = (name) => assets.find(a => a.name === name && a.state === "uploaded" && a.size > 0);
    const zip = uploaded(filename);
    const checksum = uploaded(filename + ".sha256");
    if (!zip || !checksum) throw new Error("Incomplete Windows release");

    const base = `${releases}/download/${encodeURIComponent(version)}/`;
    const result = Response.json({
      version, publishedAt, sizeBytes: zip.size,
      downloadUrl: base + encodeURIComponent(zip.name),
      checksumUrl: base + encodeURIComponent(checksum.name),
      releaseUrl: `${releases}/tag/${encodeURIComponent(version)}`,
    }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
    waitUntil(cache.put(key, result.clone()));
    return result;
  } catch {
    // Verified at deployment. Keep a usable download during transient GitHub API failures.
    const version = "v0.0.6";
    const downloadUrl = `${releases}/download/${version}/HongHUD-D4-${version}-test-windows-x64.zip`;
    return Response.json({
      version, publishedAt: "2026-12-14T19:04:41Z", sizeBytes: 23766608,
      downloadUrl, checksumUrl: downloadUrl + ".sha256", releaseUrl: `${releases}/tag/${version}`,
      fallback: true,
    }, {
      headers: { "Cache-Control": "no-store" },
    });
  }
}
