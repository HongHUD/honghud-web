import { publishedRelease, readCache, storeCache } from "./latest.js";

const api = "https://api.github.com/repos/HongHUD/HongHUD-D4/releases?per_page=50";
const begin = "<!-- honghud:begin -->";
const end = "<!-- honghud:end -->";

// Only the tag annotation belongs on the website. Never include the workflow
// footer or GitHub's automatically generated contributor and pull request log.
function extract(body, tag) {
  if (typeof body !== "string" || body.length > 100000) return "";
  const text = "\n" + body.replace(/\r\n?/g, "\n");
  if (text.includes(begin) || text.includes(end)) {
    const parts = text.split(begin);
    const sections = parts[1]?.split(end);
    if (parts.length !== 2 || parts[0].includes(end) || sections?.length !== 2) return "";
    return sections[0].trim();
  }
  // Earlier official announcements used a version heading and usage footer.
  const heading = "\n## " + tag + " ";
  const start = text.indexOf(heading);
  const footer = text.indexOf("\n### 使用说明", start);
  return start >= 0 && footer > start
    ? text.slice(start + heading.length, footer).replace(/^[ \t·—-]+/, "").trim() : "";
}

function lines(text) {
  const result = text.trim().split("\n").map(s => s.trim()
    .replace(/^#{1,2}\s+|^[-*+]\s+/, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|\x60/g, "").trim());
  if (!/[\p{L}\p{N}]/u.test(result[0])) return null;
  result[0] = result[0].replace(/^#{3,6}\s+/, "");
  return result.filter(Boolean);
}

export function entry(info) {
  let release;
  try { release = publishedRelease(info); } catch { return null; }
  const { version: tag, publishedAt } = release;

  const text = extract(info.body, tag);
  if (!text || new TextEncoder().encode(text).length > 16384 ||
      /[\0-\x08\x0b\x0c\x0e-\x1f]|<!--|!\[|<\/?[a-z][^>]*>|file:\/|[A-Za-z]:[\\/](?!\/)|\\\\[^\\]+\\|\.local[\\/]|-----BEGIN [A-Z ]*PRIVATE KEY-----|github_pat_|gh[pousr]_[\w]{20,}/i.test(text)) return null;
  const sections = text.split(/^##[ \t]+English[ \t]*$/im);
  if (sections.length > 2) return null;
  const zh = lines(sections[0]);
  if (!zh) return null;
  const result = { tag, date: publishedAt.slice(0, 10), zh };
  if (sections.length === 2) {
    result.en = lines(sections[1]);
    if (!result.en) return null;
  }
  return result;
}

const send = (entries, fallback = false) => Response.json({ entries, fallback }, {
  headers: { "Cache-Control": fallback ? "no-store" : "public, max-age=60" },
});

export async function onRequestGet({ request, waitUntil }) {
  const key = new Request(new URL("/api/releases/history?format=2", request.url));
  const cached = await readCache(key);
  const previous = Array.isArray(cached?.entries) && cached.entries.length ? cached.entries : null;
  if (previous && cached.fresh) return send(previous);
  try {
    const response = await fetch(api, { signal: AbortSignal.timeout(4000), headers: { "User-Agent": "HongHUD-Website" } });
    if (!response.ok) throw new Error("history-unavailable");
    const entries = (await response.json()).map(entry).filter(Boolean);
    if (!entries.length) throw new Error("history-empty");
    waitUntil(storeCache(key, { entries }));
    return send(entries);
  } catch {
    if (previous) return send(previous, true);
    return Response.json({ entries: [] }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" } });
  }
}
