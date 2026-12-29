import {add,empty} from './public/data.js';

const platforms = new Map([
  ['openai','OpenAI'],['kimi','Kimi'],['anthropic','Anthropic'],['gemini','Gemini'],
  ['grok','Grok'],['antigravity','Antigravity'],['opencode_go','OpenCode Go'],['command_code','Command Code']
]);

function normalize(row,upstream) {
  for (const k of ['ts','raw','output','hits','writes']) row[k] = Number(row[k]);
  const cache = row.hits + row.writes;
  row.input = row.raw + (upstream || cache > row.raw ? cache : 0);
  const provider = row.provider?.trim() || '未关联';
  const alias = provider.replace(/^[^\p{L}\p{N}]+/u,'').toLowerCase().replace(/[ -]/g,'_');
  row.provider = platforms.get(alias) ?? provider;
  return row;
}

// 渠道已对应到专用 Key；令牌量相同且双向唯一才关联。先锁定同秒，再容许两秒偏差。
function match(entries,usage,routes) {
  const index = new Map(), matched = new Map(), used = new Set();
  const key = (id,r,ts) => `${id}:${r.input}:${r.output}:${ts}`;
  for (const u of usage) {
    if (!u.ok || !u.input && !u.output) continue;
    const k = key(u.kid,u,u.ts);
    index.set(k,index.has(k) ? null : u);
  }
  for (const offsets of [[0],[-2,-1,0,1,2]]) {
    const reverse = new Map();
    for (const r of entries) {
      const id = routes[r.channel];
      if (!id || !r.ok || matched.has(r)) continue;
      const choices = [];
      for (const d of offsets) {
        const u = index.get(key(id,r,r.ts+d));
        if (u !== undefined && !used.has(u)) choices.push(u);
      }
      for (const u of choices) {
        if (u) reverse.set(u,reverse.has(u) || choices.length !== 1 ? null : r);
      }
    }
    for (const [u,r] of reverse) if (r) { matched.set(r,u); used.add(u); }
  }
  return matched;
}

function accumulator(from,step) {
  const pairs = new Map(), trend = new Map(), rates = new Map(), providers = new Map();
  function record(source,entry,sample=entry,forwarded=false) {
    const {ts,kid,label,ok} = entry;
    const {model,raw,input,output,hits,writes} = sample;
    if (input + output > 0) providers.set(sample.provider,(providers.get(sample.provider) ?? 0) + input + output);
    const matched = entry !== sample;
    // 已知转发但匹配不确定时，不把下游握手延迟混进上游首字/TPS。
    const reliable = ok && (!forwarded || matched);
    const timed = reliable && sample.first != null && sample.first >= 0;
    const first = timed ? Number(sample.first) : 0;
    const measured = ok && sample.duration != null && sample.duration >= 0;
    const duration = measured ? Number(sample.duration) : 0;
    // 逐笔扣除首字等待，均速与中位数都只取可确定生成时长的样本。
    const tpsMs = timed && output > 0 && duration > first ? duration - first : 0;
    if (tpsMs && sample.text_sample) {
      if (!rates.has(model)) rates.set(model,[]);
      rates.get(model).push(output * 1000 / tpsMs);
    }
    const id = JSON.stringify([source,kid,model]);
    if (!pairs.has(id)) pairs.set(id,{source,kid,label,model,...empty()});
    const pair = pairs.get(id);
    if (pair.latest <= ts) pair.label = label;
    add(pair,{latest:ts,calls:1,successes:+ok,raw,input,output,hits,writes,first,timed:+timed,
      duration,measured:+measured,tpsMs,tpsOutput:tpsMs ? output : 0,
      matched:+matched,forwarded:+forwarded});
    const bucket = Math.floor((ts-from)/step);
    if (!trend.has(bucket)) trend.set(bucket,{bucket,input:0,output:0,hits:0,calls:0});
    const p = trend.get(bucket);
    p.input += input; p.output += output; p.hits += hits; p.calls++;
  }
  function result() {
    const p50 = Object.fromEntries([...rates].map(([model,values]) => {
      values.sort((a,b)=>a-b);
      const mid = Math.floor(values.length / 2);
      return [model,values.length % 2 ? values[mid] : (values[mid-1]+values[mid])/2];
    }));
    const shares = [...providers].map(([name,total])=>({name,total})).sort((a,b)=>b.total-a.total);
    return {pairs:[...pairs.values()],trend:[...trend.values()],p50,providers:shares};
  }
  return {record,result};
}

export function aggregate(from,step,routes) {
  const relays = new Set(Object.values(routes).map(String));
  const newapi = accumulator(from,step), sub2api = accumulator(from,step), all = accumulator(from,step);
  function consume(start,end,entries,usage) {
    for (const r of entries) normalize(r,false);
    for (const u of usage) normalize(u,true);
    const links = match(entries,usage,routes);
    for (const r of entries) {
      if (r.ts < start || r.ts >= end) continue;
      newapi.record('newapi',r);
      all.record('newapi',r,links.get(r),r.ok && !!routes[r.channel]);
    }
    for (const u of usage) {
      if (u.ts < start || u.ts >= end) continue;
      sub2api.record('sub2api',u);
      if (!relays.has(String(u.kid))) all.record('sub2api',u);
    }
  }
  return {consume, result:() => ({all:all.result(),newapi:newapi.result(),sub2api:sub2api.result()})};
}
