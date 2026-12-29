import {icon,glyph} from './icons.js';
import {dateText,group,names,parseTime,resolveRange} from './data.js';
import {render} from './charts.js';
import {showTreasure} from './treasure.js';
const $ = id => document.getElementById(id);
const now = () => Math.floor(Date.now()/1000);
const shortcuts = {today:'今天到现在',yesterday:'昨天',week:'本周到现在',month:'本月到现在',
  '5m':'最近 5 分钟','15m':'最近 15 分钟','30m':'最近 30 分钟','1h':'最近 1 小时','3h':'最近 3 小时',
  '6h':'最近 6 小时','12h':'最近 12 小时','24h':'最近 24 小时','2d':'最近 2 天','7d':'最近 7 天','30d':'最近 30 天','90d':'最近 90 天'};
let range='today', source='all', zone=localStorage.dinoZone||'cn', minutes=Number(localStorage.dinoMinutes??30);
let snapshot, timer, last=0, request;
const stamp = t => dateText(t,zone);
for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
for (const el of document.querySelectorAll('[data-pixel]')) el.insertAdjacentHTML('afterbegin',glyph(el.dataset.pixel));
for (const el of document.querySelectorAll('[data-close]')) el.onclick=()=>el.closest('dialog').close();
for (const dlg of document.querySelectorAll('dialog')) dlg.onclick=e=>{
  const r=dlg.getBoundingClientRect();
  if(e.target===dlg && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)) dlg.close();
};
function theme(night) {
  document.documentElement.dataset.theme=localStorage.dinoTheme=night?'night':'day';
  $('scene').src=night?'art.svg#night':'art.svg';
  $('theme').innerHTML=['sun','moon'].map((id,i)=>`<span class="${i===+night?'on':''}">${glyph(id)}</span>`).join('');
  $('theme').setAttribute('aria-pressed',night);
}
$('theme').onclick=()=>theme(localStorage.dinoTheme!=='night');
theme(localStorage.dinoTheme==='night');
let total;
function treasure(value) {
  total=value;
  showTreasure($('treasure'),document.documentElement.dataset.skin==='pixel' ? total : null);
}
function skin(value) {
  document.documentElement.dataset.skin=localStorage.dinoSkin=value;
  for (const b of $('skins').children) b.setAttribute('aria-pressed',b.dataset.style===value);
  treasure(total);
}
$('skins').onclick=e=>{
  const b=e.target.closest('button');
  if (b && b.getAttribute('aria-pressed')!=='true') skin(b.dataset.style);
};
skin(document.documentElement.dataset.skin);
$('info').onclick=()=>$('explain').showModal();
$('sources').onclick=e=>{
  const b=e.target.closest('button'); if(!b) return;
  source=b.dataset.source;
  for(const option of $('sources').children) option.setAttribute('aria-pressed',option===b);
  if(snapshot) draw();
};
function warn(text) {
  $('warning').textContent=text; $('warning').hidden=!text;
  $('dot').classList.toggle('bad',!!text);
}
function draw() {
  const {errors,results,at,from,to}=snapshot;
  const zoneName=zone==='cn'?'北京时间':'浏览器时间';
  warn(errors.length ? `${errors.map(n=>names[n]).join('、')} 查询失败，统一统计已暂停。可切换到可用数据源或手动刷新。` : '');
  $('updated').textContent=`${zoneName} · ${stamp(at/1000).slice(11)} 更新`;
  $('board').hidden=!results[source];
  $('excluded').textContent=$('foot').textContent='';
  if (!results[source]) return treasure(null);
  const data=group(snapshot,source), s=data.summary;
  treasure(s.total);
  const coverage=source==='all'?`上游匹配 ${s.matched} / ${s.forwarded}`:`${names[source]} 原始记录`;
  $('excluded').textContent=coverage;
  $('foot').textContent=coverage;
  $('info').title='统计口径 · '+coverage;
  $('when').title=`${stamp(from)} 至 ${stamp(to)}（不含结束时刻） · ${zoneName}`;
  render(data,snapshot,zone,source);
}
function schedule() {
  clearTimeout(timer);
  if (document.hidden || request || !minutes) return;
  const remaining = last+minutes*60000-Date.now();
  if (remaining<=0) refresh();
  else timer=setTimeout(schedule,Math.min(remaining,2147483647));
}
async function refresh(manual=false) {
  const [from,to]=resolveRange(range,zone,now());
  if (!(from>=0 && to>from)) {warn('时间范围无效，请重新选择'); return;}
  request?.abort();
  const active=request=new AbortController();
  $('refresh').disabled=true;
  $('updated').textContent='正在更新…';
  $('caption').textContent=shortcuts[range]||`${stamp(from).slice(5,16)} – ${stamp(to).slice(5,16)}`;
  try {
    const response=await fetch(`/api/usage?from=${from}&to=${to}&refresh=${+manual}`,{signal:active.signal});
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const data=await response.json();
    if(active!==request) return;
    snapshot=data; draw();
  } catch(e) {
    if(active!==request) return;
    console.error(e);
    $('updated').textContent='更新失败';
    warn(snapshot ? `刷新失败，仍显示 ${stamp(snapshot.at/1000)} 的快照。`:'无法加载数据，请确认从看板服务打开，再点刷新。');
  } finally {
    if (request===active) {
      request=null; last=Date.now(); $('refresh').disabled=false; schedule();
    }
  }
}
$('refresh').onclick=()=>refresh(true);
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && !last && !request) refresh(); else schedule();
});
function intervalLabel(m){return m ? `${m} 分钟` : '手动';}
function interval(m) {
  localStorage.dinoMinutes=minutes=m;
  $('freq').textContent=intervalLabel(m);
  $('frequency').close(); schedule();
}
$('freq').textContent=intervalLabel(minutes);
$('auto').onclick=()=>{
  $('minutes').value=minutes||30;
  $('choices').replaceChildren();
  for(const m of [0,5,15,30,60,120]) {
    const b=document.createElement('button'); b.type='button'; b.textContent=intervalLabel(m);
    b.setAttribute('aria-pressed',minutes===m); b.onclick=()=>interval(m); $('choices').append(b);
  }
  $('frequency').showModal();
};
$('interval').onsubmit=e=>{ e.preventDefault(); interval(Number($('minutes').value)); };

const hint='支持 now/d、now-6h、now 或指定日期时间';
const recent=JSON.parse(localStorage.dinoRecent||'[]');
const fields=[$('from'),$('to')];
for(const input of fields) {
  const wrap=document.createElement('span'); wrap.className='timefield';
  input.before(wrap); wrap.append(input);
  wrap.insertAdjacentHTML('beforeend',`<button type="button" tabindex="-1" aria-hidden="true">${icon('calendar')}</button><input aria-label="${input.id==='from'?'开始':'结束'}日历" type="datetime-local" step="1">`);
  const calendar=wrap.lastElementChild;
  calendar.onchange=()=>{if(calendar.value) input.value=calendar.value.replace('T',' ');};
  input.oninput=()=>{
    const t=parseTime(input.value,$('zone').value,now());
    if(Number.isFinite(t)) calendar.value=dateText(t,$('zone').value).replace(' ','T');
  };
}
function setFields(values){fields.forEach((el,i)=>{el.value=values[i];el.oninput();});}
function choose(value,tz) {
  const [from,to]=resolveRange(value,tz,now());
  if(!(from>=0 && to>from)) { $('hint').textContent='请检查起止时间，结束必须晚于开始。'; return; }
  range=value; localStorage.dinoZone=zone=tz;
  if(Array.isArray(value)) {
    const key=JSON.stringify([from,to]);
    const old=recent.findIndex(a=>JSON.stringify(a)===key);
    if(old!==-1) recent.splice(old,1);
    recent.unshift([from,to]); recent.splice(4);
    localStorage.dinoRecent=JSON.stringify(recent);
  }
  $('dates').close(); snapshot=null; $('board').hidden=true; treasure(null);
  $('foot').textContent=$('excluded').textContent='';
  refresh();
}
function quick() {
  const text=$('search').value.trim().replaceAll(' ','');
  $('quick').replaceChildren();
  for(const [k,label] of Object.entries(shortcuts)) {
    if(!label.replaceAll(' ','').includes(text)&&!k.includes(text)) continue;
    const b=document.createElement('button'); b.textContent=label; b.setAttribute('aria-pressed',k===range);
    b.onclick=()=>choose(k,$('zone').value); $('quick').append(b);
  }
  if(!$('quick').childElementCount) $('quick').textContent='没有匹配的范围';
}
$('search').oninput=quick;
$('when').onclick=()=>{
  $('search').value=''; quick(); $('zone').value=zone;
  $('hint').textContent=hint;
  setFields(Array.isArray(range)?range:range==='today'?['now/d','now']:resolveRange(range,zone,now()).map(stamp));
  $('recent').textContent=recent.length?'最近使用':'';
  for(const r of recent) {
    const b=document.createElement('button'); b.type='button'; b.textContent=r.map(stamp).join(' → ');
    b.onclick=()=>choose(r.map(stamp),zone); $('recent').append(b);
  }
  $('dates').showModal();
};
$('absolute').onsubmit=e=>{e.preventDefault();choose(fields.map(el=>el.value.trim()),$('zone').value);};
$('copy').onclick=async()=>{
  const text=fields.map(el=>el.value).join(' to ');
  try { await navigator.clipboard.writeText(text); }
  catch {
    const box=document.createElement('textarea'); $('dates').append(box); box.value=text; box.select();
    const copied=document.execCommand('copy'); box.remove();
    if(!copied) { $('hint').textContent='请手动复制：'+text; return; }
  }
  $('hint').textContent='时间范围已复制';
};
$('paste').onclick=async()=>{
  let text;
  try { text=await navigator.clipboard.readText(); } catch { text=prompt('粘贴时间范围（开始 to 结束）'); }
  if(!text) return;
  const parts=text.split(/\s+(?:to|至|→)\s+/);
  if(parts.length===2) setFields(parts); else $('hint').textContent='请按「开始 to 结束」格式粘贴';
};
function shift(dir) {
  const [a,b]=snapshot?[snapshot.from,snapshot.to]:resolveRange(range,zone,now());
  const span=b-a;
  const next=dir?[a+span*dir,b+span*dir]:[a-Math.floor(span/2),b+Math.ceil(span/2)];
  if(next[0]<0 || next[1]>253402300799) { warn('超出可选时间范围'); return; }
  choose(next.map(stamp),zone);
}
$('prev').onclick=()=>shift(-1); $('next').onclick=()=>shift(1); $('zoom').onclick=()=>shift(0);
if(!document.hidden) refresh();
