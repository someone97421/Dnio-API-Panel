import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aggregate} from './merge.js';
import {dateText,group,parseTime,pieSectors,resolveRange} from './public/data.js';

const entry = {ts:100,channel:4,kid:1,label:'入口',ok:true,model:'别名',raw:100,hits:80,writes:0,output:10,first:300,duration:8000};
const upstream = {ts:100,kid:7,label:'上游',ok:true,model:'实际模型',raw:20,hits:80,writes:0,output:10,first:5000,duration:7500,text_sample:true};
function run(entries,usage,source='all') {
  const acc=aggregate(90,5,{4:7});
  for(const start of [90,100]) acc.consume(start,start+10,entries,usage);
  return group({from:90,to:110,step:5,results:acc.result()},source);
}

test('跨秒、跨分段的转发请求保留入口 Key，实测性能和模型以上游为准',()=>{
  const sub={...upstream,ts:99};
  const {keys,summary,points}=run([entry],[sub]);
  assert.equal(keys[0].name,'入口');
  assert.equal(keys[0].cells.get('实际模型'),110);
  assert.equal(summary.total,110);
  assert.equal(summary.ttft,5);
  assert.equal(summary.elapsed,7.5);
  assert.equal(summary.tps,10/(7.5-5));
  assert.equal(summary.matched,1);
  assert.deepEqual(points.map(p=>p.total),[0,0,110,0]);
  assert.equal(run([entry],[sub],'newapi').summary.ttft,0.3);
  assert.equal(run([entry],[sub],'sub2api').summary.ttft,5);
});

test('同秒优先，一个上游样本不能用两次；双向歧义不计入首字',()=>{
  assert.equal(run([entry,{...entry,ts:101}],[upstream]).summary.matched,1);
  for(const [a,b] of [[[entry,entry],[upstream]],[[entry],[upstream,upstream]],
    [[entry],[{...upstream,ts:98},{...upstream,ts:101}]],[[entry],[{...upstream,ts:97}]],
    [[entry],[{...upstream,output:20}]]]) {
    const {summary:s}=run(a,b);
    assert.equal(s.ttft,null); assert.equal(s.tps,null);
    assert.equal(s.calls,a.length);
  }
});

test('同名 Key 分库、直连独立统计，错误不影响首字分母',()=>{
  const direct={...upstream,kid:1,label:'入口',first:1000};
  const error={...entry,ok:false,hits:0,raw:0,output:0};
  const {keys,summary:s}=run([entry,error],[upstream,direct]);
  assert.equal(keys.length,2); assert.equal(s.total,220); assert.equal(s.calls,3);
  assert.equal(s.successes,2); assert.equal(s.hit,80); assert.equal(s.ttft,3);
});

test('北京时间日期边界、相对范围和非法日期',()=>{
  const t=Date.parse('2026-12-28T17:00:00Z')/1000;
  assert.equal(dateText(t,'cn'),'2026-12-29 01:00:00');
  assert.deepEqual(resolveRange('today','cn',t),[t-3600,t]);
  assert.deepEqual(resolveRange(['now-5m','now'],'cn',t),[t-300,t]);
  assert.deepEqual(resolveRange('yesterday','cn',t),[t-90000,t-3600]);
  assert.ok(Number.isNaN(parseTime('2026-02-31','cn',t)));
});

test('分段两侧同时争用同一上游样本时，均不采用该计时',()=>{
  const {summary:s}=run([{...entry,ts:99},{...entry,ts:101}],[upstream]);
  assert.equal(s.calls,2);
  assert.equal(s.matched,0);
  assert.equal(s.timed,0);
});

test('平均 TPS 和 P50 逐笔扣除首字，分别按生成时长加权和取中位数',()=>{
  const relay={...upstream,first:500,duration:1500};
  const direct={...upstream,ts:98,kid:8,output:90,duration:3200,first:200};
  for (const source of ['all','sub2api']) {
    const {models:[m]}=run([entry],[relay,direct],source);
    assert.equal(m.ttft,0.35);
    assert.equal(m.tpsMs,4000);
    assert.equal(m.tps,25);
    assert.equal(m.p50,20);
  }
});

test('首字缺失、负数或不短于总耗时不计入 TPS，保留用量',()=>{
  for (const first of [null,-1,7500,8000]) {
    const {models:[m]}=run([entry],[{...upstream,first}]);
    assert.equal(m.total,110);
    assert.equal(m.tps,null);
    assert.equal(m.p50,null);
  }
});

test('输出和生成时间必须有效；P50 不混入图片，奇数样本取中间值',()=>{
  const sample={...upstream,kid:8,first:0,duration:1000};
  const samples=[1,8,3].map(output=>({...sample,output}));
  const {models:[m]}=run([],samples.concat([{...sample,duration:0},
    {...sample,output:0},{...sample,text_sample:false}]));
  assert.equal(m.tps,22/4);
  assert.equal(m.p50,3);
});

test('Provider 按实际来源分配用量，入口 Key 不拆分，单库保留原始来源',()=>{
  const relay={...entry,provider:'转发渠道'};
  const direct={...entry,channel:5,provider:'🅾️ Opencode-Go'};
  const sub={...upstream,provider:'openai'};
  const other={...upstream,kid:8,provider:'opencode_go'};
  const {providers,keys,summary}=run([relay,direct],[sub,other]);
  assert.deepEqual(providers,[{name:'OpenCode Go',total:220},{name:'OpenAI',total:110}]);
  assert.equal(providers.reduce((t,r)=>t+r.total,0),summary.total);
  assert.equal(keys.find(k=>k.name==='入口').total,220);
  assert.deepEqual(run([relay],[sub],'newapi').providers,[{name:'转发渠道',total:110}]);
  assert.deepEqual(run([relay],[sub],'sub2api').providers,[{name:'OpenAI',total:110}]);
  assert.deepEqual(run([relay],[]).providers,[{name:'转发渠道',total:110}]);
});

test('同一 Key 与模型可来自多个 Provider，零用量不生成扇区',()=>{
  const u={...upstream,kid:8};
  const s=run([],[{...u,provider:'kimi'},{...u,provider:null},{...u,raw:0,output:0,hits:0,provider:'其他'}]);
  assert.equal(s.models.length,1);
  assert.equal(s.keys.length,1);
  assert.deepEqual(s.providers,[{name:'Kimi',total:110},{name:'未关联',total:110}]);
});

test('饼图给小扇区保留 1%，不改变真实用量和图例颜色顺序',()=>{
  const sectors=pieSectors([6000,1,0,4000,2].map(total=>({total})));
  assert.deepEqual(sectors.map(r=>r.total),[6000,1,4000,2]);
  assert.deepEqual(sectors.map(r=>r.index),[0,1,3,4]);
  assert.deepEqual(sectors.map(r=>r.end),[58.8,59.8,99,100]);
  assert.deepEqual(pieSectors([{total:0}]),[]);
  assert.deepEqual(pieSectors([{total:1},{total:99}]).map(r=>r.end),[1,100]);
});
