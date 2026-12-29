// 每一行是一个六像素宽的字形，数字无需下载字体。
const glyphs = [
  [30,63,51,51,51,51,51,63,30], [12,28,60,12,12,12,12,63,63],
  [30,63,51,3,14,28,48,63,63], [62,63,3,3,30,3,3,63,62],
  [6,14,30,54,54,63,63,6,6], [63,63,48,62,63,3,51,63,30],
  [14,30,48,62,63,51,51,63,30], [63,63,3,6,12,12,24,24,24],
  [30,63,51,51,30,51,51,63,30], [30,63,51,51,63,31,3,30,28]
];
const coin = `<g id="dubloon">
  <path fill="#763c1d" d="M3 0h6v1h2v2h1v6h-1v2H9v1H3v-1H1V9H0V3h1V1h2z"/>
  <path fill="#ff9823" d="M3 1h6v1h1v1h1v6h-1v1H9v1H3v-1H2V9H1V3h1V2h1z"/>
  <path fill="#ffe05b" d="M3 1h6v1h1v1h1v4h-1v2H8v1H3V9H2V8H1V3h1V2h1z"/>
  <path fill="#ffb11e" d="M4 2h4v1h1v1h1v4H8v1H4V8H3V7H2V4h1V3h1z"/>
  <path fill="#c45c16" d="M3 4h6v2H7v3H5V6H3z"/>
  <path fill="#fff599" d="M3 3h6v2H7v3H5V5H3z"/>
  <path fill="#fffde3" d="M3 1h4v1H3zM1 3h1v3H1zM8 9h2v1H8z"/>
</g>`;
const spark = (x,y,i) => `<g transform="translate(${x} ${y})"><path class="glint" style="animation-delay:-${i*.53}s" fill="#fff8a6" d="M0 -3h1v2h1v1h2v1H2v1H1v2H0V2h-1V1h-2V0h2v-1h1z"/></g>`;

function score(label) {
  let x=23, path='';
  for (const ch of label) {
    if (ch===',') {
      path+=`M${x} 9h2v3h-1v1h-2v-1h1z`; x+=4;
    } else {
      glyphs[ch].forEach((row,y)=>{
        for(let bit=0;bit<6;bit++) if(row & (32>>bit)) path+=`M${x+bit} ${y+2}h1v1h-1z`;
      });
      x+=8;
    }
  }
  return `<svg class="score" viewBox="0 0 ${x+8} 15" shape-rendering="crispEdges" aria-hidden="true">
    <defs>${coin}
      <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fffde0"/><stop offset=".36" stop-color="#fff28a"/><stop offset=".42" stop-color="#ffd232"/><stop offset="1" stop-color="#ffad19"/></linearGradient>
      <path id="amount" d="${path}"/>
      <clipPath id="sheen"><use href="#amount"/></clipPath>
    </defs>
    <path class="score-shade" fill="#432017" d="M7 0H${x}v1h2v2h1v9h-2v2H6v-1H4V2h3z"/>
    <use href="#dubloon" x="8" y="1"/>
    <use href="#amount" y="1" stroke="#733e1a" stroke-width="1.5"/>
    <use href="#amount" fill="url(#gold)" stroke="#985216" stroke-width="1.2" paint-order="stroke"/>
    <g clip-path="url(#sheen)"><path class="gleam" fill="#fffdeb" d="M-5 1h5l-6 12h-5zM2 1h2l-6 12h-2z"/></g>
    ${spark(3,5,1)}${spark(x+3,8,3)}
  </svg>`;
}

const coins = `<g id="edge">
  <path fill="#74391c" d="M2 0h10v1h2v4h-2v1H2V5H0V1h2z"/>
  <path fill="#e97c19" d="M1 2h12v2h-2v1H3V4H1z"/>
  <path fill="#ffb729" d="M2 1h10v1h1v1h-2v1H3V3H1V2h1z"/>
  <path fill="#fff07c" d="M3 1h8v1h1v1H2V2h1zM3 3h2v2H3zM8 4h2v1H8z"/>
  <path fill="#ffffdb" d="M3 1h4v1H3z"/>
</g>`;

export function tier(total) {
  return [1,3,5,8,10,15].filter(n=>total>=n*100000000).length;
}

// 各档共用同一座金山，宽高按满级画幅递增，保持单枚金币的大小不变。
const sizes=[[.21,.24],[.39,.39],[.55,.53],[.68,.65],[.80,.77],[.90,.88],[1,1]];
function fillMountain(svg,level) {
  const scale=svg.clientHeight<100?1.65:2.5;
  const width=Math.round(svg.clientWidth/scale), height=Math.round(svg.clientHeight/scale);
  if (!width || !height || svg.getAttribute('viewBox')===`0 0 ${width} ${height}`) return;
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  const [span,rise]=sizes[level];
  const w=Math.round(width*span), h=Math.max(12,Math.round(height*rise));
  const left=Math.round((width-w)*.56);
  const art=[`<defs>${coins}</defs><g transform="translate(${left} ${height-h})">`];
  const peak=w*.56;
  const slope=x=>Math.round(h*(.1+.92*((x-peak)/(x<peak?peak:w-peak))**2));
  const draw=(id,x,y)=>art.push(`<use href="#${id}" x="${x}" y="${y}"/>`);
  // 后排高低错落的金柱，前排用散落的正面币和侧面币打破齐整的轮廓。
  const cols=Math.ceil(w/12);
  for(let i=0;i<cols;i++) {
    const x=Math.round(i*(w-14)/(cols-1));
    const top=Math.min(h-5,slope(x+7)+[0,3,-1,2,-2,1][i%6]);
    for(let y=h-4;y>=top;y-=3) draw('edge',x+((i+y)%3===1?1:0),y);
  }
  for(let row=0;row<3;row++) {
    for(let i=0;i<cols;i++) {
      const x=i*13+(row%2?4:-2);
      const y=Math.round(slope(x+6)+(h-slope(x+6))*(.09+row*.32))+(i*7+row*3)%5;
      if(y>h-6 || x>w-12) continue;
      if((i+row*3)%5<3) draw('dubloon',x,y-3);
      else {draw('edge',x,y+2);draw('edge',x-1,y-1);}
    }
  }
  for(let i=0;i<cols;i++) {
    const x=i*12-2;
    if(x>w-10) break;
    if(i>cols-4 && i<cols-1) draw('edge',x-3,h-9);
    draw(i%4===1?'dubloon':'edge',x,h-(i%4===1?10:4+i%3));
  }
  const stars=2+Math.round(level*10/6);
  for(let i=0;i<stars;i++) {
    const x=Math.round(w*(i+.5)/stars), y=slope(x);
    art.push(spark(x,Math.min(h-5,Math.max(4,y+[2,9,-2,17][i%4])),i));
  }
  svg.innerHTML=art.join('')+'</g>';
}
let mountainObserver;

export function showTreasure(el,total) {
  mountainObserver?.disconnect();
  if (total == null) {
    el.hidden=true;
    el.replaceChildren();
    return;
  }
  const label=total.toLocaleString('en-US');
  el.title=`总 Token：${label}`;
  el.setAttribute('aria-label',el.title);
  const level=tier(total);
  el.classList.toggle('rich',level>=4);
  el.innerHTML=score(label);
  if(total) {
    el.insertAdjacentHTML('beforeend','<svg class="mountain" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true"></svg>');
    mountainObserver=new ResizeObserver(([entry])=>fillMountain(entry.target,level));
    mountainObserver.observe(el.lastElementChild);
  }
  el.hidden=false;
}
