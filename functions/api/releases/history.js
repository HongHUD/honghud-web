import { lookupStatus, publishedRelease, readCache, readRelease, storeCache, verifiedManifest } from "./latest.js";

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

  return parseNotes(tag, publishedAt.slice(0, 10), extract(info.body, tag));
}

function parseNotes(tag, date, text) {
  if (!text || new TextEncoder().encode(text).length > 16384 ||
      /[\0-\x08\x0b\x0c\x0e-\x1f]|<!--|!\[|<\/?[a-z][^>]*>|file:\/|[A-Za-z]:[\\/](?!\/)|\\\\[^\\]+\\|\.local[\\/]|-----BEGIN [A-Z ]*PRIVATE KEY-----|github_pat_|gh[pousr]_[\w]{20,}/i.test(text)) return null;
  const sections = text.split(/^##[ \t]+English[ \t]*$/im);
  if (sections.length > 2) return null;
  const zh = lines(sections[0]);
  if (!zh) return null;
  const result = { tag, date, zh };
  if (sections.length === 2) {
    result.en = lines(sections[1]);
    if (!result.en) return null;
  }
  return result;
}

// The last release before signed announcements. The text and publication day
// come from https://github.com/HongHUD/HongHUD-D4/releases/tag/v0.0.11.
const legacyDigest = "e4cc8d3489b2590c0fb927a932042bddf0f122b65de9e1725f0684b4288007bd";
const legacy = {
  tag: "v0.0.11", date: "2026-12-27",
  zh: [
    "装备攻略卡与巅峰盘指引",
    "修复查看项链时偶尔不显示目标攻略卡的问题。对比两件装备时，攻略卡跟随游戏卡片的展开方向，尽量避开正在查看的装备图标。",
    "巅峰盘现在用青色标签显示当前盘名和朝向，用金色标签提示还要转几次，或该换哪张盘。改善了较亮背景下的定位。",
    "改进键鼠与 Xbox 手柄界面的识别。切换页面时及时撤下旧标记，修复游戏重启后高亮消失和部分标记重复绘制的问题。",
    "技能分类改用游戏原版图标。移除了 Alt + 数字 全局快捷键，请在助手顶部的「当前方案」中切换方案。",
    "### 游戏画面至少需要 1080 像素高",
    "按实际游戏画面高度判断，不含窗口标题栏和边框。低于 1080 像素时，游戏内识别和指引会暂停，桌面端攻略管理仍可使用。放大游戏窗口或切换到窗口全屏，游戏回到前台后会自动恢复识别。手动隐藏的高亮会保持隐藏。"
  ],
};

// The caller must verify the manifest signature, checksum and ZIP first.
export function signedEntry({ version, sha256, announcementBase64: encoded, announcementDate: date }) {
  if (version === legacy.tag && sha256 === legacyDigest && encoded === undefined && date === undefined) return legacy;
  if (typeof encoded !== "string" || !encoded || encoded.length > 21848 ||
      typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || !new Date(date).toISOString().startsWith(date)) return null;
  try {
    const raw = atob(encoded);
    if (btoa(raw) !== encoded || raw.length > 16384) return null;
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
      .decode(Uint8Array.from(raw, c => c.charCodeAt(0)));
    if (text !== text.trim()) return null;
    return parseNotes(version, date, text.replace(/\r\n?/g, "\n"));
  } catch {
    return null;
  }
}

function send(entries, source, apiStatus, fallback = false) {
  return Response.json({ entries, fallback }, {
    headers: {
      "Cache-Control": fallback ? "no-store" : "public, max-age=60",
      "X-Release-Source": source,
      "X-Release-API": apiStatus,
    },
  });
}

export async function onRequestGet({ request, waitUntil }) {
  const key = new Request(new URL("/api/releases/history?format=2", request.url));
  const cached = await readCache(key);
  const now = Date.now();
  // A successful lookup of today's release must not renew yesterday's cached entries.
  const checked = item => cached.previousChecks?.[item.tag] ?? cached.checked;
  const previous = Array.isArray(cached?.entries) ? cached.entries.filter(item =>
    now >= checked(item) && now - checked(item) < 86400000) : [];
  if (previous.length && cached.fresh) return send(previous, cached.source || "github-api", cached.apiStatus || "ok");

  // One deadline for the complete recovery path, below the browser's seven seconds.
  const deadline = AbortSignal.timeout(6000);
  let apiStatus;
  try {
    const response = await readRelease(api, AbortSignal.timeout(1700));
    const entries = (await response.json()).map(entry).filter(Boolean);
    if (!entries.length) throw new Error("history-empty");
    waitUntil(storeCache(key, { entries, source: "github-api", apiStatus: "ok" }));
    return send(entries, "github-api", "ok");
  } catch (error) {
    apiStatus = lookupStatus(error);
  }
  try {
    const { manifest } = await verifiedManifest(deadline);
    const current = signedEntry(manifest);
    if (!current) throw new Error("missing-signed-announcement");
    const older = previous.filter(item => item.tag !== current.tag).slice(0, 49);
    const previousChecks = Object.fromEntries(older.map(item => [item.tag, checked(item)]));
    const entries = [current, ...older];
    if (current !== legacy && entries.length < 50 && !entries.some(item => item.tag === legacy.tag)) entries.push(legacy);
    const source = current === legacy ? "signed-archive" : "signed-manifest";
    waitUntil(storeCache(key, { entries, previousChecks, source, apiStatus }));
    return send(entries, source, apiStatus);
  } catch {
    if (previous.length) return send(previous, "last-verified", apiStatus, true);
    return Response.json({ entries: [] }, { status: 503, headers: {
      "Cache-Control": "no-store", "Retry-After": "60", "X-Release-API": apiStatus,
    } });
  }
}
