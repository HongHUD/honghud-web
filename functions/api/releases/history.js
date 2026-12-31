import {publishedRelease} from "./latest.js";

const api = "https://api.github.com/repos/HongHUD/HongHUD-D4/releases?per_page=50";
const begin = "<!-- honghud:begin -->";
const end = "<!-- honghud:end -->";

// Accept the player-facing tag annotation only. Never display the generated
// contributor log, a GitHub user name or a remote image from the release body.
function extract(body, tag) {
  if (typeof body !== "string" || body.length > 100000) return "";
  const text = body.replace(/\r\n?/g, "\n");
  if (text.includes(begin) || text.includes(end)) {
    const parts = text.split(begin);
    const sections = parts[1]?.split(end);
    if (parts.length !== 2 || parts[0].includes(end) || sections?.length !== 2) return "";
    return sections[0].trim();
  }
  // Earlier official tag announcements used the version heading and usage footer.
  const start = text.indexOf("\n## " + tag + " ");
  const footer = text.indexOf("\n### 使用说明",start);
  return start >= 0 && footer > start ? text.slice(start,footer).trim() : "";
}

function lines(text, tag) {
  return text.split("\n").map(s => s.trim()
    .replace(/^#{1,2}\s+|^[-*+]\s+/, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|`/g, "").trim())
    .map(s => s.startsWith(tag + " ") ? s.slice(tag.length).replace(/^[\s·—-]+/, "") : s)
    .filter(Boolean).slice(0,16).map(s => s.length <= 520 ? s : s.slice(0,519) + "…");
}

export function entry(info) {
  let tag;
  try { tag = publishedRelease(info).version; } catch { return null; }
  if (!Number.isFinite(Date.parse(info.published_at))) return null;
  const text = extract(info.body,tag);
  if (!text || text.includes("<!--")) return null;
  const [original,english] = text.split(/^##\s+English\s*$/im,2);
  const zh = lines(original,tag);
  if (!zh.length) return null;
  const result = {tag,date:new Date(info.published_at).toISOString().slice(0,10),zh};
  if (english?.trim()) result.en = lines(english,tag);
  return result;
}

const send = (entries, fallback = false) => Response.json({entries,fallback}, {
  headers: {"Cache-Control":fallback ? "no-store" : "public, max-age=60"},
});

export async function onRequestGet({request,waitUntil}) {
  const key = new Request(new URL("/api/releases/history?format=1", request.url));
  let cached;
  try { cached = await (await caches.default.match(key))?.json(); } catch {}
  if (cached && Date.now() - cached.checked < 120000) return send(cached.entries);
  try {
    const response = await fetch(api, {signal:AbortSignal.timeout(4000),headers:{"User-Agent":"HongHUD-Website"}});
    if (!response.ok) throw new Error("history-unavailable");
    const entries = (await response.json()).map(entry).filter(Boolean);
    if (!entries.length) throw new Error("history-empty");
    const copy = Response.json({checked:Date.now(),entries}, {headers:{"Cache-Control":"public, max-age=86400"}});
    waitUntil(caches.default.put(key,copy).catch(() => {}));
    return send(entries);
  } catch {
    if (cached) return send(cached.entries,true);
    return Response.json({entries:[]},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
