# HongHUD website

The site at [honghud.app](https://honghud.app) runs on Cloudflare Pages. Production tracks `main`. Use the repository root as the output directory with no build command. Run `node --test tests/*.test.mjs` with Node.js 24.

## Desktop releases

Publish an annotated stable tag in [HongHUD-D4](https://github.com/HongHUD/HongHUD-D4/blob/main/docs/release-highlights.md). The website picks up the download and player announcement without a new website deployment.

- [Latest download](functions/api/releases/latest.js) checks the GitHub release and matching ZIP and checksum names. It supports both current and historical names. If the REST lookup fails, it checks the signed updater manifest, ZIP length and checksum. When rotating the update key, update the public JWK and the signed fixture together.
- [History](functions/api/releases/history.js) reads up to 50 recent releases. It accepts published stable versions with a complete package pair and extracts the announcement between the workflow markers. A heading `## English` adds an English edition. When it is absent, the original Chinese is shown. The old version-heading format remains readable.
- Each edge refreshes on demand after two minutes. A failure can serve the last cached entry with `fallback: true` for up to 24 hours. Without a cache the endpoint returns 503. The static illustrated history and GitHub Releases link remain usable.
- The Quark mirror uses the separate local sync command in the desktop release guide. A download version on the site does not certify the mirror.

## Optional illustrations

Add a curated edition with a UTC publication date and bilingual stories in [history.js](history.js). It takes precedence over automatic text for the same tag. Check artwork for private details, keep public images under `assets/` and mark examples from other versions with `illustration: true`. Deep links use `/#history` or the tag as the URL fragment.
