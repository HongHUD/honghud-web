import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { entry, onRequestGet, signedEntry } from '../functions/api/releases/history.js';

const script = readFileSync(new URL('../history.js', import.meta.url), 'utf8');
const signed = JSON.parse(readFileSync(new URL('v011-manifest.json', import.meta.url)));
const archive = JSON.parse(atob(signed.payload));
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

test('signed announcements use the same bilingual publication rules and strict UTF-8 limits', () => {
  const encode = text => Buffer.from(text).toString('base64');
  const notes = '## 攻略更新\n- **装备**已更新\n## English\n## Guide update\n- Gear updated';
  const manifest = {version:tag, announcementDate:'2026-12-28', announcementBase64:encode(notes)};
  assert.deepEqual(signedEntry(manifest), entry(release));
  const decode = text => signedEntry({...manifest, announcementBase64:encode(text)});
  assert.equal(decode('A'.repeat(16384)).zh[0].length, 16384);
  assert.deepEqual(decode(notes.replaceAll('\n','\r\n')),entry(release));
  for (const bad of ['A'.repeat(16385), 'Title\n', '\uFEFF标题', 'Title\r\n', '<img src="x">',
    'Title\n## English', 'Title\n<!-- hidden -->', 'Title\n.local/notes.md']) assert.equal(decode(bad), null);
  for (const change of [{announcementDate:undefined}, {announcementDate:'2026-02-30'},
    {announcementBase64:undefined}, {announcementBase64:'not base64'}, {announcementBase64:'/1RpdGxl'}]) {
    assert.equal(signedEntry({...manifest,...change}), null);
  }
  assert.equal(signedEntry({...archive,sha256:'0'.repeat(64)}), null);
  assert.equal(signedEntry({...archive,version:'v0.0.12'}), null);
});

function limitedApi(t) {
  let cached;
  const pending = [];
  globalThis.caches = {default:{match:async()=>cached?.clone(),put:async(_,value)=>{ cached=value; }}};
  t.after(()=>{ delete globalThis.caches; });
  const config = {signed, size:archive.size, hash:archive.sha256, rest:null};
  const zip = 'HongHUD-D4-' + archive.version + '-windows-x64.zip';
  const base = 'https://github.com/HongHUD/HongHUD-D4/releases/';
  config.requests = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.startsWith('https://api.github.com/')) {
      return config.rest ? Response.json(config.rest) : new Response(null,{status:429});
    }
    if (url === base+'latest/download/latest.json') return Response.json(config.signed);
    const asset = base+'download/'+archive.version+'/'+zip;
    if (url === asset+'.sha256') return new Response(config.hash+'  '+zip);
    if (url === asset && options.method === 'HEAD') return new Response(null,{headers:{'content-length':config.size}});
    throw Error('unexpected asset');
  });
  config.lookup = async () => {
    const response = await onRequestGet({
      request:new Request('https://example.invalid/api/releases/history'), waitUntil:p=>pending.push(p),
    });
    await Promise.all(pending);
    return response;
  };
  return config;
}

test('REST quota exhaustion still yields the reviewed v0.0.11 announcement on a cold edge', async t => {
  const api = limitedApi(t);
  const response = await api.lookup();
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-release-api'),'rate-limited');
  assert.equal(response.headers.get('x-release-source'),'signed-archive');
  const data = await response.json();
  assert.equal(data.fallback,false);
  assert.equal(data.entries[0].tag,archive.version);
  assert.equal(data.entries[0].date,'2026-12-27');
  assert.equal(data.entries[0].zh[0],'装备攻略卡与巅峰盘指引');
  assert.equal(data.entries[0].zh.length,7);
  assert.deepEqual(await (await api.lookup()).json(),data);
  assert.equal(api.requests.mock.callCount(),4);
});

test('the archive is not a substitute for a valid signature, matching checksum or ZIP length', async t => {
  const api = limitedApi(t);
  api.signed = {...signed,signature:'AAAA'};
  assert.equal((await api.lookup()).status,503);
  api.signed = signed;
  api.hash = '0'.repeat(64);
  assert.equal((await api.lookup()).status,503);
  api.hash = archive.sha256;
  api.size++;
  assert.equal((await api.lookup()).status,503);
});

test('a new signed lookup preserves old REST entries without extending their lifetime', async t => {
  let now = Date.now();
  t.mock.method(Date,'now',()=>now);
  const api = limitedApi(t);
  const earlier = {...release,tag_name:'v0.0.9',assets:release.assets.map(a=>({...a,name:a.name.replace(tag,'v0.0.9')}))};
  api.rest = [earlier];
  assert.equal((await api.lookup()).headers.get('x-release-source'),'github-api');
  now += 120000;
  api.rest = null;
  const updated = await (await api.lookup()).json();
  assert.equal(updated.fallback,false);
  assert.deepEqual(updated.entries.map(row=>row.tag),[archive.version,earlier.tag_name]);
  now += 86400000-120000;
  const expired = await (await api.lookup()).json();
  assert.deepEqual(expired.entries.map(row=>row.tag),[archive.version]);
  now += 120000;
  api.rest = [release];
  assert.deepEqual((await (await api.lookup()).json()).entries,[entry(release)]);
});
