# HongHUD Official Website

Bilingual landing page (简体中文 / English) for the HongHUD game HUD suite at https://honghud.app.

## Cloudflare Pages deployment

The production branch is `main` in `HongHUD/honghud-web`. Leave the build command empty and use the repository root as the output directory. Pages serves the static homepage and runs the function in `functions/api/releases/latest.js`.

## Desktop releases

Publish the desktop app through the existing tag workflow in `HongHUD/HongHUD-D4`. The website reads that repository's latest published stable release. It enables direct download when both `HongHUD-D4-<tag>-test-windows-x64.zip` and its matching `.zip.sha256` have finished uploading. No website commit or deployment is required for each release.

`GET /api/releases/latest` returns `version` (Git tag), `publishedAt`, `sizeBytes`, `downloadUrl`, `checksumUrl` and `releaseUrl`. Successful responses can be cached at the edge for five minutes. If GitHub is unavailable or the release is incomplete, the endpoint returns the last verified package pinned in the function with `fallback: true` and caching disabled. The page labels this as a verified build. The same read-only endpoint can be used by desktop clients to check for updates.
