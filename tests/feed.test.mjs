import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { entry, onRequestGet } from '../functions/api/releases/history.js';

const script = readFileSync(new URL('../history.js', import.meta.url), 'utf8');
const tag = 'v2.5.1';
const name = 'HongHUD-D4-' + tag + '-windows-x64.zip';
const release = {
  tag_name:tag, published_at:'2026-12-28T01:02:03Z', draft:false, prerelease:false,
  assets:[name,name+'.sha256'].map(name=>({name,size:1234,state:'uploaded'})),
  body:'Header\n<!-- honghud:begin -->\n## 攻略更新\n- **装备**已更新\n## English\n## Guide update\n- Gear updated\n<!-- honghud:end -->\n## Generated changes\nInternal detail',
};

test('only the annotated section of a complete stable release becomes a public announcement',()=>{
  assert.deepEqual(entry(release), {tag,date:'2026-12-28',zh:['攻略更新','装备已更新'],en:['Guide update','Gear updated']});
  for (const change of [{draft:true},{prerelease:true},{tag_name:'v2.5.1-rc.1'},{assets:release.assets.slice(0,1)},
    {published_at:null},{body:release.body.replace('<!-- honghud:end -->','')},{body:'## Full changelog'},
    {body:release.body+release.body}]) assert.equal(entry({...release,...change}),null);
  const old=entry({...release,body:'Header\n## '+tag+' · 版本说明\r\n\r\n- [修复](https://example.invalid)\n### 使用说明\nFooter'});
  assert.deepEqual(old.zh,['版本说明','修复']);
  assert.equal(old.en,undefined);
});

test('illustrated stories take precedence over the feed, with one link per tag',()=>{
  const {withAnnouncements,editions}=runInNewContext(script+'\n;({withAnnouncements,editions})',{window:{addEventListener(){}}});
  const current=entry(release);
  const timeline=withAnnouncements([current,current,{...current,tag:editions[0].tag},{tag:'bad',zh:['spoof']}]);
  assert.equal(timeline.length,editions.length+1);
  assert.equal(timeline.find(item=>item.tag===editions[0].tag),editions[0]);
  assert.deepEqual(timeline.find(item=>item.tag===tag).notes.en,current.en);
});

test('a cached history remains readable on a GitHub outage, with no additional API requests while fresh',async t=>{
  let saved;
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const pending=[];
  globalThis.caches={default:{match:async()=>saved?.clone(),put:async(key,value)=>{saved=value;}}};
  t.after(()=>{delete globalThis.caches;});
  const ctx={request:new Request('https://example.invalid/api/releases/history'),waitUntil:job=>pending.push(job)};
  let online=true;
  const upstream=t.mock.method(globalThis,'fetch',async()=>online?Response.json([release]):new Response('',{status:403}));
  assert.equal((await (await onRequestGet(ctx)).json()).entries[0].tag,tag);
  await Promise.all(pending);
  online=false;
  assert.equal((await (await onRequestGet(ctx)).json()).fallback,false);
  assert.equal(upstream.mock.callCount(),1);
  now+=120000;
  const stale=await onRequestGet(ctx);
  assert.equal((await stale.json()).fallback,true);
  assert.equal(stale.headers.get('cache-control'),'no-store');
  now+=86400000-120000;
  assert.equal((await onRequestGet(ctx)).status,503);
  saved=Response.json({checked:now+1000,entries:[entry(release)]});
  assert.equal((await onRequestGet(ctx)).status,503);
  saved=undefined;
  assert.equal((await onRequestGet(ctx)).status,503);
});

const announcement = text => entry({
  ...release, body:'<!-- honghud:begin -->\n'+text+'\n<!-- honghud:end -->'
});

test('all changes and compatibility reminders survive even in long bilingual announcements', () => {
  const details = Array.from({length:20}, (_, i) => '变化 '+i);
  const longLine = '长'.repeat(521);
  const zh = ['标题', ...details, longLine, '### 兼容性', '需要重新启动'];
  const en = ['Title', 'Restart the app'];
  const result = announcement([...zh, '## English', ...en].join('\r\n'));
  assert.deepEqual(result.zh, zh);
  assert.deepEqual(result.en, en);
  assert.equal(announcement('A'.repeat(16384)).zh[0].length, 16384);
  assert.equal(announcement('长'.repeat(6000)), null);
  assert.equal(announcement('### A title').zh[0], 'A title');
});

test('invisible titles, ambiguous sections and content rejected by the publisher never become notes', () => {
  for (const text of ['---\nFirst change', '[](https://example.invalid)\nFirst change',
    '## English\nTitle', '标题\n## English', '标题\n## English\nOne\n## english\nTwo',
    '标题\n![image](https://example.invalid)', 'Title\n<img src="x">', 'Title\n<!-- hidden -->',
    'Title\nfile:///private', 'Title\n.local/notes.md']) {
    assert.equal(announcement(text), null, text);
  }
  for (const published_at of ['2026-02-29T00:00:00Z','2026-12-27',null,0]) {
    assert.equal(entry({...release,published_at}),null);
  }
});

test('a verified download without a story leads back to GitHub and a newer feed takes precedence', () => {
  const {withAnnouncements,editions}=runInNewContext(script+'\n;({withAnnouncements,editions})',{window:{addEventListener(){}}});
  const row=entry(release);
  const pending=withAnnouncements([], {version:tag});
  assert.equal(pending[0].pending,true);
  assert.equal(pending[0].tag,tag);
  assert.equal(pending[0].date,undefined);
  assert.equal(withAnnouncements([row],{version:tag})[0].notes.zh,row.zh);
  assert.equal(withAnnouncements([row],{version:editions[0].tag})[0].tag,tag);
  assert.equal(withAnnouncements([],{version:editions[0].tag})[0],editions[0]);
  for (const bad of [{date:'2026-02-31'},{tag:'v2.5.01'},{tag:'v2.5.65536'},{zh:[' ']},{en:[]}]) {
    assert.equal(withAnnouncements([{...row,...bad}]).length,editions.length);
  }
});

test('an open page gets history without a download, refreshes edited notes and retains manual editions', async () => {
  let now = Date.now();
  let feed = {entries:[entry(release)], fallback:false};
  const context = {
    window: {addEventListener() {}}, location: {hash:'#history'},
    Date: class extends Date { static now() { return now; } },
    latestRelease: null, AbortSignal,
    fetch: async () => feed ? Response.json(feed) : new Response(null, {status:503}),
  };
  const page = runInNewContext(script + '\nrenderHistory=()=>{}; ({syncHistory, first:()=>timeline[0], editions})', context);
  await page.syncHistory();
  assert.equal(page.first().tag, tag);
  feed = {entries:[{...entry(release),zh:['修订标题']}], fallback:false};
  now += 60000;
  await page.syncHistory();
  assert.equal(page.first().notes.zh[0], '攻略更新');
  now += 60000;
  await page.syncHistory();
  assert.equal(page.first().notes.zh[0], '修订标题');
  feed = {entries:[entry(release)], fallback:true};
  now += 120000;
  await page.syncHistory();
  assert.equal(page.first().notes.zh[0], '修订标题');
  feed = null;
  now += 86400000;
  await page.syncHistory();
  assert.equal(page.first(), page.editions[0]);
});
