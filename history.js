// Editorial summaries and images are independent of the verified download endpoint.
// Dates are the GitHub publication dates in UTC.
const editions = [
  {
    tag: "v0.0.10", date: "2026-12-22",
    stories: [
      {
        image: "v009/import.png", illustration: true,
        zh: ["打开攻略原文，保留所选方案", "点击「原页」或「原文」时，HongHUD 会用默认浏览器打开完整的攻略链接，保留链接中的方案参数。", "修复了部分带参数的链接会打开本地文件夹的问题。"],
        en: ["Open the original guide with its variant intact", "Opening a guide’s source now sends the full link to your default browser, including any variant parameters in the URL.", "This fixes an issue where some links with query parameters opened a local folder."]
      }
    ]
  },
  {
    tag: "v0.0.9", date: "2026-12-20",
    stories: [
      {
        image: "v009/import.png",
        zh: ["从五个平台导入攻略", "粘贴暗黑核、Maxroll、D4Builds、Mobalytics 或 InfinityBuilds 的公开构筑链接。暗黑核也支持配装编号。", "一次粘贴多条链接，或导入含多套构筑的攻略文章，先选构筑，再选方案。展开「部分」可查看缺失项。", "拖动攻略调整顺序，拖进收藏区自动加星，重启后保留。每篇攻略独立记住核心词条和上次方案。更新不全时，可恢复本机保存的这篇攻略的完整版本。"],
        en: ["Import from five build sites", "Paste public build links from D2Core, Maxroll, D4Builds, Mobalytics or InfinityBuilds. D2Core also accepts build IDs.", "Paste multiple links or a supported guide with several builds. Pick a build, then a variant. Expand Partial to see missing items.", "Drag guides to reorder or move them into Favorites. Your order survives restarts. Each guide remembers its priority affixes and variant. After an incomplete update, restore that guide’s full local copy if available."]
      },
      {
        image: "v009/prism-grid.png",
        zh: ["一条词缀，看全调谐棱柱", "桌面端「词条对照」和装备详情、游戏内「攻略目标」、背包和仓库中的当前装备与对比装备都能查看棱柱。", "同一条词缀的图标并排显示。比如冰霜抗性同时标出「保护」和「多彩」。图标提示词缀归属，能否洗出请以游戏内配方为准。"],
        en: ["See every matching prism", "Find prism icons in the desktop affix grid and item details, on the in-game target card and on both items when comparing gear in your inventory or stash.", "Cold Resistance shows both matching prisms side by side. Icons identify affix groups. Check the in-game recipe for what can roll on a specific item."]
      },
      {
        image: "v009/gear-comparison.jpg", wide: true,
        zh: ["悬停装备，自动展开攻略目标", "悬停背包里的装备时，HongHUD 在游戏原有的两张卡片左侧加上「攻略目标」。从左到右，分别是攻略推荐、已装备和当前查看的装备。", "默认自动展开，已关闭的设置会保留。想手动查看，在设置中关闭「一直显示装备词条对照」，再按 F8 展开或收起。", "勾选的核心词条会带金色下划线。打开「装备 → 图标与颜色」，可查阅强效、精造和回火标记。", "手柄选择装备时，攻略卡跟随所选装备，不再受鼠标位置影响。背包装备和双卡对比的词缀识别也有改进。"],
        en: ["Hover to see your target", "HongHUD adds a target card to the left of the two in-game cards. Compare your build’s recommendation, equipped item and inspected item side by side.", "Comparison opens automatically unless you previously disabled it. Turn off always-on comparison in Settings to toggle the card with F8.", "Gold underlines mark selected priority affixes. Open Gear → Icons and Colors for Greater Affix, Masterworking and Tempering symbols.", "On controller, the card follows the selected item independently of the mouse. Affix recognition is improved for inventory items and side-by-side comparisons."]
      },
      {
        image: "v009/weapons.png",
        zh: ["野蛮人武器按手位排列", "上排从左到右是双手钝击、双手劈砍，下排是主手、副手。修复了同名武器错位，以及部分旧攻略缺少「破碎的誓言」的问题。"],
        en: ["Barbarian weapon slots", "Two-handed bludgeoning and slashing weapons sit above the main and off hand. Weapons with identical names now stay in the correct slots. Shattered Vow is restored in affected older guides."]
      },
      {
        image: "v006/minimap.webp", illustration: true,
        zh: ["世界 Boss 倒计时固定在右上角", "倒计时固定在小地图右上角。地狱狂潮蠕虫方向箭头与计时器重叠时，箭头向下避让。"],
        en: ["A fixed World Boss timer", "The timer stays in the upper-right corner of the minimap. The Helltide worm arrow moves down to avoid covering it."]
      }
    ]
  },
  {
    tag: "v0.0.8", date: "2026-12-18",
    stories: [
      { image: "v008/import.jpg", zh: ["导入前挑选方案", "对照技能和关键装备后再选择方案。也可以只收藏，继续使用当前配装。"], en: ["Preview variants before importing", "Compare skills and key gear before choosing a variant, or save a favorite without switching builds."] },
      { image: "v008/gear.jpg", zh: ["完整配装总览", "查看八职业装备、镶嵌物、护身符套装进度和技能栏。技能树、佣兵与战争计划也能在助手里核对。"], en: ["Full build overview", "Review sockets, Talisman sets and skill bindings across eight classes. Check skills, mercenaries and War Plans in the app."] },
      { image: "v008/paragon.jpg", zh: ["巅峰盘引导更清楚", "雕文名居中显示，目标金圈缩小，给红色连接标记留出空间。"], en: ["Clearer Paragon guidance", "Centered glyph names and smaller gold rings leave the red connection markers visible."] }
    ]
  },
  {
    tag: "v0.0.7", date: "2026-12-16",
    stories: [{ image: "worm-guide.svg", illustration: true, zh: ["地狱狂潮蠕虫候选点", "小地图和大地图可分别开启。金圈标记可能出现的位置，不代表已经刷新。视野内没有候选点时，边缘箭头指向当前区域最近的候选点。", "拖动或缩放大地图后，助手会在本机重新定位。按 F9 可同时开关地图标记与配装高亮。"], en: ["Helltide worm locations", "Toggle each map independently. Gold rings show possible locations, not confirmed spawns. If none are visible, an edge arrow points toward the nearest candidate in the area.", "The app relocates the map locally after panning or zooming. F9 toggles both map markers and build highlights."] }]
  },
  {
    tag: "v0.0.6", date: "2026-12-14",
    stories: [{ image: "v006/schedule.webp", zh: ["世界 Boss 提醒与多职业攻略库", "查看接下来三场的本地时间，设置提前提醒。切换职业管理攻略，核对装备镶嵌和战争计划。"], en: ["World Boss reminders and class guides", "Check the next three local start times and set an advance reminder. Manage guides across classes, review sockets and check War Plans."] }]
  },
  {
    tag: "v0.0.5", date: "2026-12-10",
    stories: [{ image: "gameplay/gear-detail.webp", illustration: true, zh: ["威能高亮与画面识别", "改进装备威能高亮、场景识别和画面捕获性能，补充诊断信息。"], en: ["Aspect highlights and capture", "Improved Aspect highlighting, scene detection and capture performance, with more diagnostics."] }]
  },
  {
    tag: "v0.0.4", date: "2026-12-10",
    stories: [{ image: "gameplay/gear-comparison-preview.png", zh: ["同名词条连线与核心高亮", "对比时用色带连接两侧高亮的同名词条，核心词条以金色标出。便携版支持检查更新、断点续传、签名校验和一键重启。"], en: ["Linked affixes and priority highlights", "Bands connect matching highlighted affixes, with priorities in gold. The portable app can check for updates, resume downloads, verify signatures and restart."] }]
  },
  {
    tag: "v0.0.3", date: "2026-12-07",
    stories: [{ image: "gameplay/gear.webp", illustration: true, zh: ["改善装备栏识别", "修复打开装备栏后助手偶尔漏判的问题，补充玩家使用说明。"], en: ["More reliable inventory detection", "Fixed missed inventory panels and added instructions for players."] }]
  },
  {
    tag: "v0.0.2", date: "2026-12-07",
    stories: [{ image: "gameplay/board-picker-detail.webp", illustration: true, zh: ["手柄选装备与巅峰盘引导", "支持识别手柄选中的装备，并在巅峰盘中高亮攻略目标。"], en: ["Controller support and Paragon hints", "Detect gear selected with a controller and highlight Paragon targets in game."] }]
  },
  {
    tag: "v0.0.1", date: "2026-12-06",
    stories: [{ image: "gameplay/skills-detail.webp", illustration: true, zh: ["首次发布", "导入暗黑核公开配装，在游戏中查看技能树、巅峰盘和装备词条高亮。画面捕获和文字识别在本机完成。"], en: ["First release", "Import public D2Core builds for skill, Paragon and item highlights. Screen capture and text recognition run locally."] }]
  }
];

let timeline = editions;
let announcements = [];
let refreshingHistory = false;
let nextHistoryCheck = 0;
let lastHistorySuccess = 0;

function stableVersion(tag) {
  return typeof tag === "string" && /^v(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/.test(tag) &&
    tag.slice(1).split(".").every(n => Number(n) <= 65535);
}

function hasNotes(lines) {
  return Array.isArray(lines) && lines.length > 0 && lines.every(s => typeof s === "string" && s.trim()) &&
    /[\p{L}\p{N}]/u.test(lines[0]);
}

// Curated illustrations win. A verified download can arrive before its announcement.
function withAnnouncements(entries, release) {
  const byTag = new Map(editions.map(item => [item.tag, item]));
  for (const entry of entries) {
    if (!stableVersion(entry?.tag) || byTag.has(entry.tag) || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ||
      !Number.isFinite(Date.parse(entry.date)) || !new Date(entry.date).toISOString().startsWith(entry.date) ||
      !hasNotes(entry.zh) || (entry.en !== undefined && !hasNotes(entry.en))) continue;
    byTag.set(entry.tag, { tag: entry.tag, date: entry.date, notes: { zh: entry.zh, en: entry.en } });
  }
  if (stableVersion(release?.version) && !byTag.has(release.version)) {
    byTag.set(release.version, { tag: release.version, pending: true });
  }
  return [...byTag.values()].sort((a, b) => b.tag.localeCompare(a.tag, "en", { numeric: true }));
}

function updateTimeline() {
  const next = withAnnouncements(announcements, latestRelease);
  if (JSON.stringify(timeline) === JSON.stringify(next)) return;
  const waiting = !timeline.some(item => "#" + item.tag === location.hash);
  timeline = next;
  renderHistory();
  if (waiting && next.some(item => "#" + item.tag === location.hash)) {
    document.querySelector("#history").scrollIntoView();
  }
}

// Refresh independently of the download lookup, including edits to an existing release.
async function syncHistory() {
  const started = Date.now();
  if (refreshingHistory || started < nextHistoryCheck) return;
  refreshingHistory = true;
  nextHistoryCheck = started + 60000;
  try {
    const response = await fetch("/api/releases/history", { signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error("History unavailable");
    const data = await response.json();
    if (!Array.isArray(data.entries) || !data.entries.length) throw new Error("Invalid history");
    if (!data.fallback) {
      lastHistorySuccess = started;
      nextHistoryCheck = started + 120000;
    } else if (lastHistorySuccess && started - lastHistorySuccess < 86400000) return;
    announcements = data.entries;
    updateTimeline();
  } catch {
    if (announcements.length && started - lastHistorySuccess >= 86400000) {
      announcements = [];
      updateTimeline();
    }
  } finally {
    refreshingHistory = false;
  }
}

function renderHistory() {
  const selected = timeline.find(item => "#" + item.tag === location.hash) || timeline[0];
  const zh = currentLang === "zh";
  const nav = document.querySelector("#versions");
  if (nav.children.length !== timeline.length ||
      timeline.some(({tag}, i) => nav.children[i]?.hash !== "#" + tag)) {
    nav.replaceChildren();
    for (const { tag } of timeline) {
      const choice = document.createElement("a");
      choice.href = "#" + tag;
      choice.textContent = tag;
      nav.append(choice);
    }
  }
  for (const choice of nav.children) {
    const active = choice.hash === "#" + selected.tag;
    choice.setAttribute("aria-current", String(active));
    if (active && (choice.offsetTop < nav.scrollTop ||
        choice.offsetTop + choice.offsetHeight > nav.scrollTop + nav.clientHeight)) {
      nav.scrollTop = choice.offsetTop;
    }
  }

  const article = document.querySelector("#edition");
  const header = document.createElement("header");
  const date = document.createElement(selected.date ? "time" : "span");
  if (selected.date) date.dateTime = selected.date;
  date.textContent = selected.date ? selected.tag + "   /   " + selected.date : selected.tag;
  const source = document.createElement("a");
  source.href = "https://github.com/HongHUD/HongHUD-D4/releases/tag/" + selected.tag;
  source.textContent = zh ? "完整公告与下载 ↗" : "Release & files ↗";
  source.target = "_blank";
  source.rel = "noopener noreferrer";
  header.append(date, source);
  article.replaceChildren(header);
  if (selected.pending) {
    const message = document.createElement("p");
    message.textContent = zh ? "本站暂未载入此版本的更新说明，可在 GitHub 查看完整公告。" :
      "These release notes are not available here yet. See the full announcement on GitHub.";
    article.append(message);
    return;
  }
  if (selected.notes) {
    const body = document.createElement("section");
    body.className = "release-copy";
    const useEn = currentLang === "en" && selected.notes.en?.length;
    const [title, ...paragraphs] = useEn ? selected.notes.en : selected.notes.zh;
    body.lang = useEn ? "en" : "zh-CN";
    const heading = document.createElement("h3");
    heading.textContent = title;
    body.append(heading);
    const changes = document.createElement("div");
    for (const line of paragraphs) {
      const subtitle = /^#{3,6}\s+/.test(line);
      const p = document.createElement(subtitle ? "h4" : "p");
      p.textContent = line.replace(/^#{3,6}\s+/, "");
      changes.append(p);
    }
    body.append(changes);
    article.append(body);
    return;
  }
  for (const story of selected.stories) {
    const [title, ...paragraphs] = story[currentLang];
    const figure = document.createElement("figure");
    if (story.wide) figure.className = "wide";
    const caption = document.createElement("figcaption");
    const heading = document.createElement("h3");
    heading.textContent = title;
    caption.append(heading);
    for (const paragraph of paragraphs) {
      const p = document.createElement("p");
      p.textContent = paragraph;
      caption.append(p);
    }

    const link = document.createElement("a");
    link.href = "assets/" + story.image;
    const image = document.createElement("img");
    image.alt = story.wide ? paragraphs[0] : title;
    image.loading = "lazy";
    image.src = link.href;
    const hint = document.createElement("span");
    hint.textContent = (story.illustration ? (zh ? "功能示意 · " : "Illustration · ") : "") +
      (zh ? "点击放大" : "Enlarge");
    link.append(image, hint);
    figure.append(caption, link);
    article.append(figure);
  }
}

function openEdition() {
  if (location.hash !== "#history" && !timeline.some(item => "#" + item.tag === location.hash)) return;
  renderHistory();
  document.querySelector("#history").scrollIntoView();
}

window.addEventListener("hashchange", openEdition);
window.addEventListener("DOMContentLoaded", openEdition);
