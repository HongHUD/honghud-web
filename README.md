# HongHUD website

The site at [honghud.app](https://honghud.app) runs on Cloudflare Pages. Production tracks `main`. Use the repository root as the output directory with no build command. Run `node --test tests/*.test.mjs` with Node.js 24.

## Desktop releases

Deploy both endpoints before the first desktop release that checks them. Publish an annotated stable tag in [HongHUD-D4](https://github.com/HongHUD/HongHUD-D4/blob/main/docs/release-highlights.md). The website picks up the download and player announcement without a new website deployment.

- [Latest download](functions/api/releases/latest.js) checks the GitHub release and matching ZIP and checksum names. It supports both current and historical names. If the REST lookup fails, it checks the signed updater manifest, ZIP length and checksum. When rotating the update key, update the public JWK and the signed fixture together.
- [History](functions/api/releases/history.js) reads up to 50 recent releases. It accepts published stable versions with a complete package pair and extracts the announcement between the workflow markers. Use a title, one change per line and optional `###` subheadings. A single `## English` line starts a second edition with its own title. Otherwise both languages use the original. Keep the annotation within 16 KiB of UTF-8 and omit HTML and images. The old version-heading format remains readable.
- When GitHub REST is unavailable, history verifies the same signed manifest, ZIP length and matching checksum file as the download endpoint. New manifests carry the UTF-8 announcement in `announcementBase64` and its UTC signing day in `announcementDate`. For v0.0.11 only, the original announcement is archived here and bound to the signed release's ZIP digest.
- Inspect `X-Release-API` and `X-Release-Source`. History reports `github-api`, `signed-manifest` or `signed-archive` for a fresh result. Each edge refreshes after two minutes. Older entries expire independently after 24 hours. If both live lookups fail, `last-verified` returns `fallback: true`, or the endpoint returns 503 if no cache remains. Static illustrated stories and GitHub links remain usable.
- The Quark mirror uses the separate local sync command in the desktop release guide. A download version on the site does not certify the mirror.

## Optional illustrations

Add a curated edition with a UTC publication date and bilingual stories in [history.js](history.js). It takes precedence over automatic text for the same tag. Check artwork for private details, keep public images under `assets/` and mark examples from other versions with `illustration: true`. Deep links use `/#history` or the tag as the URL fragment.
