export const names = {newapi:'New API',sub2api:'Sub2API'};
const fields = ['input','output','hits','writes','raw','calls','successes','first','timed','duration','measured',
  'tpsMs','tpsOutput','matched','forwarded'];
export const empty = () => ({...Object.fromEntries(fields.map(k => [k,0])),latest:0,total:0});
export function add(a,b) {
  for (const k of fields) a[k] += b[k] ?? 0;
  a.latest = Math.max(a.latest,b.latest ?? 0);
  a.total = a.input + a.output;
}
const ratio = (n,d) => d ? n/d : null;
function metrics(a) {
  a.hit = ratio(a.hits*100,a.input);
  a.success = ratio(a.successes*100,a.calls);
  a.tps = ratio(a.tpsOutput*1000,a.tpsMs);
  a.avg = ratio(a.total,a.calls);
  a.ttft = ratio(a.first,a.timed*1000);
  a.elapsed = ratio(a.duration,a.measured*1000);
  return a;
}
export function group({from,to,step,results,errors}, source) {
  const models = new Map(), keys = new Map(), summary = empty();
  const points = Array.from({length:Math.ceil((to-from)/step)},empty);
  const s = results[source];
  if (s) {
    for (const row of s.pairs) {
      const id = `${row.source}:${row.kid}`;
      if (!models.has(row.model)) models.set(row.model,{name:row.model,...empty(),p50:null});
      if (!keys.has(id)) keys.set(id,{name:row.label,source:row.source,id,cells:new Map(),...empty()});
      const key = keys.get(id);
      add(key,row);
      key.cells.set(row.model,(key.cells.get(row.model) ?? 0) + row.input + row.output);
      add(models.get(row.model),row);
      add(summary,row);
    }
    for (const [name,value] of Object.entries(s.p50)) models.get(name).p50=value;
    for (const row of s.trend) add(points[row.bucket],row);
  }
  const rank = map => [...map.values()].map(metrics).sort((a,b) => b.total-a.total);
  return {models:rank(models),keys:rank(keys),providers:s?.providers ?? [],summary:metrics(summary),points,errors};
}

// 小扇区先占满 1%，其余按用量比例分配；绘制和命中共用边界，标签仍取原始用量。
export function pieSectors(rows) {
  const sectors=rows.map(({name,total},index)=>({name,total,index})).filter(r=>r.total>0);
  let tokens=sectors.reduce((sum,r)=>sum+r.total,0), space=100;
  const min=Math.min(1,100/sectors.length);
  for (const r of [...sectors].sort((a,b)=>a.total-b.total)) {
    r.width=Math.max(min,space*r.total/tokens);
    tokens-=r.total;
    space-=r.width;
  }
  let end=0;
  for (const r of sectors) r.end=end+=r.width;
  if (sectors.length) sectors.at(-1).end=100;
  return sectors;
}

export function dateText(sec,zone) {
  const d = new Date(sec*1000);
  const offset = zone === 'local' ? -d.getTimezoneOffset() : 480;
  return new Date(d.getTime()+offset*60000).toISOString().slice(0,19).replace('T',' ');
}
export function parseTime(value,zone,now) {
  const v = value.trim();
  if (v === 'now') return now;
  const rel = /^now-(\d+)([smhdw])$/.exec(v);
  if (rel) return now-Number(rel[1])*({s:1,m:60,h:3600,d:86400,w:604800}[rel[2]]);
  const text = v === 'now/d' ? dateText(now,zone).slice(0,10) : v;
  if (!/^\d{4}-\d\d-\d\d([ T]\d\d:\d\d(:\d\d)?)?$/.test(text)) return NaN;
  const iso = text.replace(' ','T') + (text.length===10 ? 'T00:00:00' : text.length===16 ? ':00' : '');
  const n = Date.parse(iso + (zone==='local' ? '' : '+08:00'))/1000;
  return Number.isFinite(n) && dateText(n,zone) === iso.replace('T',' ') ? n : NaN;
}
export function resolveRange(range,zone,now) {
  if (Array.isArray(range)) return range.map(s => parseTime(s,zone,now));
  if (range === 'today') return [parseTime('now/d',zone,now),now];
  if (range === 'yesterday' || range === 'week' || range === 'month') {
    const d = new Date(dateText(now,zone).slice(0,10)+'T00:00:00Z');
    if (range === 'month') d.setUTCDate(1);
    else d.setUTCDate(d.getUTCDate() - (range==='week' ? (d.getUTCDay()+6)%7 : 1));
    return [parseTime(d.toISOString().slice(0,10),zone,now),range==='yesterday' ? parseTime('now/d',zone,now) : now];
  }
  return [parseTime('now-'+range,zone,now),now];
}
