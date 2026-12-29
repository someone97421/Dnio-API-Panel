import {dateText,group,names,pieSectors} from './data.js';
import {glyph} from './icons.js';
const $ = id => document.getElementById(id);
const colors = ['var(--series)','var(--purple)','var(--blue)','var(--output)','var(--gold)','var(--cyan)','var(--pink)','var(--lime)'];
const color = i => colors[i] || `hsl(${(i*137)%360} var(--saturation) 60%)`;
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt = n => n.toLocaleString('en-US');
const compact = n => {
  const power = n < 1000 ? 0 : Math.min(4,Math.floor(Math.log10(n)/3));
  return power ? `${+(n/1000**power).toPrecision(3)}${' KMBT'[power]}` : fmt(n);
};
const pct = n => n == null ? '—' : `${+n.toFixed(3)}%`;
const empty = '<div class="empty">这个时段没有记录</div>';
let data, period, zone, source, view='usage', sort='total', order=-1;

function metrics() {
  const s = data.summary;
  const items = [
    ['token','总 Token',compact(s.total),fmt(s.total),'total',0],
    ['calls','总调用次数',fmt(s.calls),`成功率 ${pct(s.success)}`,'calls',1],
    ['input','输入占比',pct(s.total ? s.input*100/s.total : null),`${compact(s.input)} Token`,'input',2],
    ['output','输出占比',pct(s.total ? s.output*100/s.total : null),`${compact(s.output)} Token`,'output',3],
    ['cache','缓存命中率',pct(s.hit),`读取 ${compact(s.hits)}`,'hits',0]
  ];
  $('metrics').innerHTML = items.map(([id,title,value,hint,key,i]) => {
    const bins = Array(Math.min(32,data.points.length)).fill(0);
    data.points.forEach((p,j) => bins[Math.floor(j*bins.length/data.points.length)] += p[key]);
    const max = Math.max(...bins,1);
    const d = bins.map((n,j)=>`${j*100/Math.max(1,bins.length-1)},${29-n*26/max}`).join(' ');
    return `<div class="metric" style="--tone:${color(i)}" title="${fmt(s[key])}"><div class="kname">${glyph(id)}${title}</div>
      <div class="num">${value.replace(/([KMBT%])$/,'<em>$1</em>')}</div><small>${hint}</small>
      <svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,32 ${d} 100,32" fill="currentColor" opacity=".13"/><polyline points="${d}" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg></div>`;
  }).join('');
}

const series = [['total','总量',0],['input','输入',2],['output','输出',3]];
const enabled = new Set(series.map(a=>a[0]));
function plot() {
  const box = $('plot'), w = box.clientWidth, h = box.clientHeight;
  if (!data || !w) return;
  $('tooltip').hidden=true;
  $('legend').innerHTML = series.map(([k,label,i])=>`<button data-line="${k}" aria-pressed="${enabled.has(k)}"><i style="background:${color(i)}"></i>${label}</button>`).join('');
  if (!data.summary.calls) { box.onpointermove=null; box.innerHTML=empty; return; }
  const p = data.points, {from,to,step} = period;
  const left=47, right=w-13, base=h-27;
  const max = Math.max(1,...p.map(r=>Math.max(...[...enabled].map(k=>r[k]))));
  const pow = 10**Math.floor(Math.log10(max/4));
  const tick = Math.ceil(Math.ceil(max/4/pow)*pow);
  const x = i => left + i*(right-left)/Math.max(1,p.length-1);
  const y = v => base - v/(tick*4)*(base-13);
  let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Token 趋势"><defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--series)" stop-opacity=".34"/><stop offset="1" stop-color="var(--series)" stop-opacity=".025"/></linearGradient></defs>`;
  for (let i=0;i<=4;i++) {
    const v=tick*i;
    svg+=`<path d="M${left} ${y(v)}H${right}" stroke="var(--grid)" stroke-dasharray="4 4"/><text x="${left-9}" y="${y(v)+4}" text-anchor="end">${compact(v)}</text>`;
  }
  const labels = Math.min(p.length-1,Math.max(1,Math.floor((right-left)/(to-from>86400 ? 113:79))));
  for(let j=0;j<=labels;j++) {
    const i=Math.round(j*(p.length-1)/(labels||1));
    const ts = dateText(from+i*step,zone);
    const t = step>=86400 ? ts.slice(5,10) : to-from>86400 ? ts.slice(5,16) : ts.slice(11,step<60?19:16);
    svg+=`<text x="${x(i)}" y="${h-4}" text-anchor="${j===0?'start':j===labels?'end':'middle'}">${t}</text>`;
  }
  for(const [k,,i] of series) if(enabled.has(k)) {
    const d=p.map((r,j)=>`${x(j)},${y(r[k])}`).join(' ');
    if (k==='total') svg+=`<polygon fill="url(#wash)" points="${left},${base} ${d} ${right},${base}"/>`;
    const overlap = k==='input' && enabled.has('total');
    svg+=`<polyline points="${d}" stroke="${color(i)}" stroke-width="${overlap?1.2:2}" ${overlap?'stroke-dasharray="3 6"':''} fill="none" stroke-linejoin="round"/>`;
    if (p.length===1) svg+=`<circle cx="${left}" cy="${y(p[0][k])}" r="4" fill="${color(i)}"/>`;
  }
  box.innerHTML=svg+'<g id="cursor"></g></svg>';
  box.onpointermove = e => {
    const pos=(e.clientX-box.getBoundingClientRect().left-left)/(right-left);
    const i=Math.round(Math.max(0,Math.min(1,pos))*(p.length-1)), r=p[i];
    $('cursor').innerHTML=`<path d="M${x(i)} 10V${base}" stroke="var(--muted)" stroke-dasharray="3 3"/>`;
    const tip=$('tooltip');
    tip.innerHTML=`${dateText(from+i*step,zone)}<br>` + series.map(([k,label,j])=>`<span style="color:${color(j)}">●</span> ${label}　${fmt(r[k])}`).join('<br>')+`<br>调用　${fmt(r.calls)}`;
    tip.hidden=false;
    tip.style.left=Math.max(5,Math.min(innerWidth-tip.offsetWidth-6,e.clientX+13))+'px';
    tip.style.top=Math.max(5,Math.min(innerHeight-tip.offsetHeight-6,e.clientY-45))+'px';
  };
  box.onpointerleave = () => { $('tooltip').hidden=true; $('cursor')?.replaceChildren(); };
}
$('legend').onclick=e=>{
  const line=e.target.closest('button')?.dataset.line;
  if (!line) return;
  if (!enabled.has(line)) enabled.add(line); else if (enabled.size>1) enabled.delete(line);
  plot();
};
new ResizeObserver(plot).observe($('plot'));

function share(value,total) {
  const percent=value*100/total;
  return percent>0 && percent<.01 ? '<0.01%' : pct(Math.round(percent*100)/100);
}
function modelPie(models,total) {
  if (!total) { $('models').innerHTML=empty; return; }
  const list=models.slice(0,20);
  if (models.length>20) list.push({name:'其他',total:total-list.reduce((a,r)=>a+r.total,0)});
  const slices=list.map((r,i)=>`<div class="slice" title="${esc(r.name)} · ${fmt(r.total)} Token"><i style="background:${color(i)}"></i><span class="trim">${esc(r.name)}</span><b>${compact(r.total)}</b><small>${esc(share(r.total,total))}</small></div>`).join('');
  pie('models',list,total,`<b>${compact(total)}</b><small>Token</small>`,`<div class="slices">${slices}</div>`);
}
// 用同一组百分比边界描出选区。低分辨率画布只在像素皮肤下按最近邻放大。
function highlight(canvas,start,end,tone) {
  const pixel=document.documentElement.dataset.skin==='pixel';
  const scale=pixel ? 1 : 4;
  canvas.width=canvas.height=108*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  ctx.translate(54,54);
  const ring=canvas.parentElement;
  const inner=50*ring.firstElementChild.getBoundingClientRect().width/ring.getBoundingClientRect().width;
  const a=(start-25)*Math.PI/50, b=(end-25)*Math.PI/50;
  ctx.arc(0,0,51,a,b);
  if (end-start===100) ctx.moveTo(0,-inner+1);
  ctx.arc(0,0,inner-1,b,a,true);
  ctx.closePath();
  ctx.lineJoin='round';
  ctx.strokeStyle=pixel ? '#10282e' : getComputedStyle(ring).getPropertyValue('--card');
  ctx.lineWidth=pixel ? 5 : 2;
  ctx.stroke();
  if (pixel) {
    ctx.strokeStyle='#fff4bc';
    ctx.lineWidth=2.5;
    ctx.stroke();
  }
  ctx.fillStyle=tone;
  ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.16)';
  ctx.fill();
}
function pie(id,items,total,center,legend='') {
  const box=$(id), rows=pieSectors(items);
  if (!rows.length) { box.innerHTML=empty; return; }
  const stops=rows.map((r,i)=>`${color(r.index)} ${i ? rows[i-1].end : 0}% ${r.end}%`);
  const title=box.parentElement.querySelector('h2').textContent;
  box.innerHTML=`<button class="ring" aria-label="${title}，点击中心查看下一项" style="background:conic-gradient(${stops.join(',')})"><span class="center">${center}</span><canvas class="highlight" aria-hidden="true" hidden></canvas><span class="pie-label" aria-live="polite" hidden></span></button>${legend}`;
  const ring=box.firstElementChild, label=ring.lastElementChild, canvas=label.previousElementSibling;
  let current=-1;
  function show(i) {
    if (current===i) return;
    current=i;
    canvas.hidden=label.hidden=i<0;
    if (i<0) return;
    const r=rows[i];
    label.innerHTML=`<span><i style="background:${color(r.index)}"></i>${esc(r.name)}</span><b>${esc(share(r.total,total))}</b>`;
    highlight(canvas,i ? rows[i-1].end : 0,r.end,getComputedStyle(label.querySelector('i')).backgroundColor);
  }
  function point(e) {
    const rect=ring.getBoundingClientRect(), radius=rect.width/2;
    const x=e.clientX-rect.left-radius, y=e.clientY-rect.top-radius;
    // 从正上方顺时针计量，与 conic-gradient 的扇区边界一致。
    const fraction=(Math.atan2(x,-y)/(2*Math.PI)+1)%1;
    return rows.findIndex(r=>fraction*100<r.end);
  }
  const clearHover=e=>{ if (e.pointerType==='mouse') show(-1); };
  ring.onpointermove=e=>{ if (e.pointerType==='mouse' && e.target===ring) show(point(e)); };
  ring.firstElementChild.onpointerenter=clearHover;
  ring.onpointerleave=clearHover;
  // 极窄扇区可通过点击圆心或用键盘逐项查看。
  ring.onclick=e=>{
    ring.focus({preventScroll:true});
    const next=!e.detail || e.target!==ring ? (current+1)%rows.length : point(e);
    show(e.pointerType==='touch' && next===current ? -1 : next);
  };
  ring.onblur=()=>show(-1);
  ring.onkeydown=e=>{ if (e.key==='Escape') show(-1); };
}

const titles={name:'实际模型',total:'总 Token',calls:'请求',hit:'缓存命中',tps:'平均 TPS',p50:'TPS P50',ttft:'平均首字 (s)',elapsed:'平均耗时 (s)',input:'输入',output:'输出',hits:'缓存读取',writes:'缓存写入',raw:'原始输入',avg:'平均每次',success:'成功率',latest:'最近调用',matched:'上游匹配'};
const cols={usage:['name','total','calls','hit','tps','ttft','input','output','hits','writes','raw','avg'],speed:['name','tps','p50','ttft','elapsed','calls','success','matched','latest'],full:Object.keys(titles)};
function cell(r,k) {
  const v=r[k];
  if (v==null) return '—';
  if (k==='name') return esc(v);
  if (k==='latest') return dateText(v,zone);
  if (k==='matched') return r.forwarded ? `${v} / ${r.forwarded}` : '—';
  if (k==='success'||k==='hit') return pct(v);
  if (k==='tps'||k==='p50') return v.toFixed(2);
  if (k==='ttft'||k==='elapsed') return v.toFixed(3);
  return compact(Math.round(v));
}
function details() {
  const columns=cols[view].filter(k=>k!=='matched'||source==='all');
  if (!columns.includes(sort)) { sort='calls'; order=-1; }
  const rows=[...data.models].sort((a,b)=>order*(sort==='name'?a.name.localeCompare(b.name):(a[sort]??-1)-(b[sort]??-1)));
  const heads=columns.map(k=>`<th><button data-sort="${k}">${titles[k]}${sort===k?(order===1?' ↑':' ↓'):''}</button></th>`).join('');
  const body=rows.map(r=>`<tr>${columns.map(k=>`<td title="${esc(k==='ttft'?`首字样本 ${r.timed}`:k==='latest'?dateText(r.latest,zone):r[k]??'—')}">${cell(r,k)}</td>`).join('')}</tr>`).join('');
  $('details').innerHTML=rows.length?`<table><thead><tr>${heads}</tr></thead><tbody>${body}</tbody></table>`:empty;
}
$('details').onclick=e=>{
  const k=e.target.closest('button')?.dataset.sort;
  if(k){order=sort===k?-order:-1; sort=k; details();}
};
$('views').onclick=e=>{
  const button=e.target.closest('button'); if(!button) return;
  for(const b of $('views').children) b.setAttribute('aria-pressed',b===button);
  view=button.dataset.view; sort=view==='speed'?'latest':'total'; order=-1; details(); $('details').scrollLeft=0;
};
function matrix() {
  const head='<th>Key / 模型</th><th>总 Token</th>'+data.models.map(r=>`<th>${esc(r.name)}</th>`).join('');
  const body=data.keys.map(k=>`<tr><td title="${names[k.source]} #${esc(k.id.split(':')[1])}">${esc(k.name)}${source==='all'?` <small>${names[k.source]}</small>`:''}</td><td title="${fmt(k.total)}">${compact(k.total)}</td>${data.models.map(r=>{
    const v=k.cells.get(r.name);
    return v==null?'<td>—</td>':`<td class="heat" style="--alpha:${Math.sqrt(v/(r.total||1))*22}%" title="${fmt(v)}">${compact(v)}</td>`;
  }).join('')}</tr>`).join('');
  $('matrix').innerHTML=body?`<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`:empty;
}
export function render(grouped,snapshot,tz,mode) {
  data=grouped; period=snapshot; zone=tz; source=mode;
  const shares=mode==='all' ? group(snapshot,'newapi') : grouped;
  const {total}=shares.summary;
  metrics(); modelPie(shares.models,total);
  pie('keys',shares.keys,total,glyph('key'));
  pie('providers',shares.providers,total,glyph('provider'));
  details(); plot(); matrix();
}
