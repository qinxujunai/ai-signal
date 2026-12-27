import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { canonical, review, reviewModelDraft, edit, parseJSON } from '../editor.js';
import { renderIssue } from '../render.js';
import { publishWeb } from '../publish.js';
import { correction } from '../revision.js';

const story = {
  headline: '本地模型通过小样本测试', intro: '先测试专有名词，再考虑切换。',
  tldr:['本地模型完成样本测试。','新工具支持保留时间轴。','转写可以重新导出。'],
  lead:{ref:'B1',title:'本地模型的专有名词测试', what:'测试者用几段不同口音的录音比较了各版本。',why:'短录音结果不能代表整场会议。'},
  stories:[{ref:'H1',title:'时间轴有了新选项',body:'字幕用户可以单独保留时间轴。'},
    {ref:'P1',title:'原始转写可以重新导出',body:'重新导出不需要再运行模型。'}],
};
const refs = Object.fromEntries(['B1','H1','P1'].map(id=>[id,{url:'https://example.org/'+id,summary:'A study of speech recognition on 35 samples.'}]));
const good = () => Response.json({choices:[{message:{content:JSON.stringify(story)}}]});
const check = x => review(x,refs);
test('editor rejects missing Chinese, unsupported claims, duplicate sources and broken IDs', () => {
  assert.equal(check(story),story);
  for (const patch of [{tldr:[]},{headline:'This is an untranslated English title'},{intro:'值得关注'},
    {lead:{...story.lead,ref:'B7'}},{lead:{...story.lead,also:['P1']}},{headline:'某模型提速 38%'},
    {stories:[]},{papers:[{ref:'P2',title:'同一论文',insight:'这是一项研究'}]},{intro:'将邮箱名发到 this@example.com'}])
    assert.throws(()=>check({...story,...patch}));
  assert.equal(canonical('https://example.org/news?utm_source=x#top'),'https://example.org/news');
  assert.equal(canonical('javascript:alert(1)'),'');
  assert.throws(()=>review(story,{...refs,P1:refs.H1}));
  assert.throws(()=>parseJSON('   '));
});
function transport(responses) {
  let calls = 0;
  return {key:'placeholder',model:'fake',sleep:async()=>{},get calls(){return calls;},
    request:async()=>{const res=responses[calls++]; if(res instanceof Error) throw res;return res;}};
}
test('balance, credentials, uncertain timeout: no blind retry or leaking response details', async () => {
  for(const [response,count] of [[Response.json({is_available:false}),1],[new Response('hidden',{status:401}),1],
      [new Response('hidden',{status:402}),1],[new DOMException('timeout','TimeoutError'),2]]){
    const t=transport(count===2?[Response.json({is_available:true}),response]:[response]);
    await assert.rejects(edit([],check,t),err=>!err.message.includes('hidden'));
    assert.equal(t.calls,count);
  }
  const t=transport([Response.json({is_available:true}),new Response('private error',{status:402})]);
  await assert.rejects(edit([],check,t),/HTTP 402/);
  assert.equal(t.calls,2);
});
test('one repair at most, for a bad draft or a temporary provider error', async () => {
  for(const bad of [new Response('',{status:429}),new Response('',{status:503}),Response.json({choices:[]}),Response.json({choices:[{message:{content:'{}'}}]})]){
    const t=transport([Response.json({is_available:true}),bad,good()]);
    assert.deepEqual(await edit([],check,t),story);
    assert.equal(t.calls,3);
  }
  const t=transport([new Error(),Response.json({}),Response.json({})]);
  await assert.rejects(edit([],check,t));assert.equal(t.calls,3);
});
test('rebuild preserves latest and Atom identities; one correction contains only revised editions',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'signal-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const item={...story,lead:{...story.lead,source:refs.B1},stories:story.stories.map(s=>({...s,source:refs[s.ref]}))};
  const data={ymd:'2026-12-25',number:67,dateLabel:'12月25日',picked:3,scanned:8,corrected:true,updatedAt:'2026-12-26T01:30:00Z'};
  await publishWeb(dir,item,data);
  const latest=await readFile(join(dir,'latest.json'),'utf8');
  const page=await readFile(join(dir,'latest/index.html'),'utf8');
  await publishWeb(dir,item,{...data,ymd:'2026-12-24',number:66,dateLabel:'12月24日'},{historical:true});
  assert.equal(latest,await readFile(join(dir,'latest.json'),'utf8'));
  assert.equal(page,await readFile(join(dir,'latest/index.html'),'utf8'));
  const archive=join(dir,'archive');
  const email=await correction('2026-12-25',archive,'2026-12-26');
  assert.ok(!/<script|<img|href="\.\./.test(email));
  for(const day of [24,25]) assert.ok(email.includes('archive/2026-12-'+day+'.html'));
  await assert.rejects(correction('2026-12-25',archive,'2027-01-10'));
  const bad=renderIssue({...item,degraded:true},data,{mode:'web'});
  await writeFile(join(archive,'2026-12-25.html'),bad);
  await assert.rejects(correction('2026-12-25',archive,'2026-12-26'));
});

test('a repeated, misfiled or invented optional source cannot sink a good edition or cost another edit',async()=>{
  const feed = {...refs, G1:{url:'https://example.org/one',description:'Tested with 72 samples.'}};
  const candidate = {...story, lead:{...story.lead,ref:' [b1] ',also:['P1','B1']},
    intro:'完整回放覆盖 72 份原始样本。',
    voices:[{ref:'G1',point:'放错了的仓库解读'}],
    papers:[{ref:'P1',title:'另一篇文章',insight:'重复使用了编号'}],
    quick:[{ref:'Q21',text:'引用了不存在的文章'}],
    repos:[{ref:'G1',insight:'这个仓库可以用于回放测试。'}]};
  const response = Response.json({choices:[{message:{content:JSON.stringify(candidate)}}]});
  const t = transport([Response.json({is_available:true}),response]);
  const output = await edit([], c=>reviewModelDraft(c,feed,()=>{}), t);
  assert.equal(t.calls,2); // balance read + one edit
  assert.equal(output.lead.ref,'B1');
  assert.deepEqual(output.lead.also,[]);
  assert.equal(output.repos[0].ref,'G1');
  assert.ok(!output.quick && !output.voices && !output.papers);
  assert.throws(()=>reviewModelDraft({...candidate,repos:[]},feed,()=>{}), /导读/);
});
test('do not guess missing core references, shift takeaways or keep unsupported figures',()=>{
  const model = c=>reviewModelDraft(c,refs,()=>{});
  assert.throws(()=>model({...story,lead:{...story.lead,ref:'B9'}}));
  assert.throws(()=>model({...story,stories:[story.stories[0],story.stories[0]]}));
  assert.throws(()=>model({...story,headline:'某模型提速 88%'}));
  assert.throws(()=>model({...story,stories:[story.stories[0]]}));
  assert.throws(()=>model({...story,tldr:[]}));
  assert.deepEqual(model({...story,stories:[...story.stories,{ref:'B9'}]}),story);
  assert.throws(()=>review({...story,quick:[{ref:'H1',text:'已经选过的条目'}]},refs));
});
