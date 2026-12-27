# HongHUD Official Website

Bilingual landing page (简体中文 / English) for the HongHUD game HUD suite at https://honghud.app.

## Cloudflare Pages deployment

The production branch is `main` in `HongHUD/honghud-web`. Leave the build command empty and use the repository root as the output directory. Pages serves the static homepage and runs the function in `functions/api/releases/latest.js`.

## Desktop releases

The website follows the stable releases of `HongHUD/HongHUD-D4` without a website deployment. Publish a stable `vMAJOR.MINOR.PATCH` tag with the existing release workflow. It uploads `HongHUD-D4-<tag>-windows-x64.zip`, the matching `.zip.sha256` and the signed `latest.json`. The separate Quark Drive share is managed manually.

`GET /api/releases/latest` returns `version`, `publishedAt`, `sizeBytes`, `downloadUrl`, `checksumUrl` and `releaseUrl`. Inspect `X-Release-Source` and `X-Release-API` to diagnose a lookup.

- `github-api` checks the published release and both uploaded assets. Deploy this endpoint before the first release using the new name. Historical releases keep their original `-test-windows-x64.zip` filenames. Both lookups require the ZIP and checksum to use the same naming convention.
- `signed-manifest` works without the REST quota. It verifies the desktop updater signature on GitHub's latest release manifest, checks the ZIP length and compares the checksum file with the signed digest. The manifest does not carry the release date, so `publishedAt` is null on this path. If rotating the signing key, update the public JWK in the function and the signed test fixture together.
- Each edge location refreshes after two minutes on the next request. Successful responses allow 30 seconds of browser caching. Visible tabs recheck every two minutes and retry failures after a minute.
- If both lookups fail, an available last verified package from that edge (up to 24 hours old) is marked `fallback: true` and served without caching. With no verified package the API returns 503 and the website links to GitHub Releases. No version is pinned in the code.

Run `node --test tests/releases.test.mjs` with Node.js 24. The fixture is the public signed manifest from v0.0.8.

## Illustrated release history

Link to `/#history` for the newest illustrated entry or use a tag such as `/#v0.0.9`. When preparing an illustrated update, prepend the tag, UTC publication date and bilingual stories to `editions` in `history.js`. Store public screenshots under `assets/`, check them for personal data and mark diagrams or examples from other versions with `illustration: true`. The history is curated separately from the automatic Windows download.

Run `node --test tests/*.test.mjs` to check the release endpoint and history.
