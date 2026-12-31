import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { entry, onRequestGet } from '../functions/api/releases/history.js';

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
  const script=readFileSync(new URL('../history.js',import.meta.url),'utf8');
  const {withAnnouncements,editions}=runInNewContext(script+'\n;({withAnnouncements,editions})',{window:{addEventListener(){}}});
  const current=entry(release);
  const timeline=withAnnouncements([current,current,{...current,tag:editions[0].tag},{tag:'bad',zh:['spoof']}]);
  assert.equal(timeline.length,editions.length+1);
  assert.equal(timeline.find(item=>item.tag===editions[0].tag),editions[0]);
  assert.deepEqual(timeline.find(item=>item.tag===tag).notes.en,current.en);
});

test('a cached history remains readable on a GitHub outage, with no additional API requests while fresh',async t=>{
  let saved;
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
  saved=Response.json({checked:1,entries:[entry(release)]});
  assert.equal((await (await onRequestGet(ctx)).json()).fallback,true);
  saved=undefined;
  assert.equal((await onRequestGet(ctx)).status,503);
});
