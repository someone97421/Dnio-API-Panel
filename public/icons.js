const paths = {
  token:'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  calls:'M2 12h5l3-9 4 18 3-9h5',
  input:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  output:'M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5',
  cache:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
  trend:'M3 4v16h18M6 14l5-5 4 3 6-7m-5 0h5v5',
  key:'M13 4a6 6 0 1 1-1 10l-2 2H8v3H5v2H2v-4l8-8a6 6 0 0 1 3-5zM16 8h.2',
  provider:'M3 4h18v6H3zM3 14h18v6H3zM7 7h1m-1 10h1',
  model:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
  table:'M3 4h18v16H3zM3 9h18M3 14.5h18M10 9v11',
  sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2M8 17h2',
  down:'M6 9l6 6 6-6',prev:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',
  zoom:'M16 16l5 5M7 10h6M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0',
  refresh:'M20 10a8 8 0 0 0-14-4l-2 3m0-6v6h6m-6 5a8 8 0 0 0 14 4l2-3m0 6v-6h-6',
  timer:'M12 7v5l3 2M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0',close:'M6 6l12 12M6 18L18 6',
  info:'M12 11v5m0-9v.3M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0',
  copy:'M9 9h11v12H9zM15 6V3H4v12h2', paste:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4'
};
export function icon(id) {
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
}
const art = {
  calls:['#c4afff','#9076ec','M7 1h6v2h-1v2h-1v1h4v2h-2v2h-2v2H9v2H7v1H4v-2h1v-3H2V8h1V6h1V4h2V2h1z','M10 2h2v1h-1v2h-1v2h4v1h-2v1h-2v2H8v2H6v1H5v-1h1v-1h1v-2h1V8h2V6H9V4h1z','M7 3h2v1H7zM5 6h2v2H5z'],
  input:['#7dc7ff','#428bde','M6 1h4v6h4v2h-2v2h-2v2H9v1H7v-1H6v-2H4V9H2V7h4z','M9 2v6h4v1h-2v2H9v2H7v-2H6v-1h2V2z','M7 2h1v5H7z'],
  output:['#ffac88','#f47c63','M7 2h2v1h1v2h2v2h2v2h-4v6H6V9H2V7h2V5h2V3h1z','M9 4h1v2h2v2h-2v1H9v5H7v-2h1V7h2V6H9z','M7 4h1v2H7zM5 6h2v1H5z'],
  cache:['#70e2b1','#22af89','M2 4h3V3h2V2h2v1h2v1h3v6h-1v2h-2v2H9v1H7v-1H5v-2H3v-2H2z','M12 5h1v5h-1v1h-2v2H9v1H7v-1H6v-1h2v-1h2V9h2z','M4 7h2v1h1v1h1V8h1V7h1V6h2v2h-1v1h-1v1H9v1H6v-1H5V9H4z'],
  trend:['#63d8aa','#318e81','M1 2h2v11h12v2H1zM4 9h2V7h2v1h2V6h2V4h3v3h-2v2h-2v2H8v-1H7v1H4z','M2 13h12v1H2z',''],
  key:['#ffd468','#e59b45','M3 2h5v1h2v2h1v3h1v1h2v1h1v4h-4v-2H9v-1H7v1H3v-1H2v-1H1V4h1V3h1zM4 5v2h2V5z','M3 9h5V8h1v2h2v1h2v2h-1v-1h-2v-1H8v-1H7v1H3z','M3 4h1V3h3v1H4v1H3z'],
  model:['#bda9ff','#876ee0','M7 1h2v1h2v1h2v1h2v8h-2v1h-2v1H9v1H7v-1H5v-1H3v-1H1V4h2V3h2V2h2z','M8 8h2V7h2V6h2v5h-2v1h-2v1H8z','M3 5h2v1h2v1H5V6H3zM7 8h1v5H7z'],
  provider:['#82d7ed','#419cb5','M2 1h12v6H2zM2 9h12v6H2z','M2 5h12v2H2zM2 13h12v2H2zM9 3h3v1H9zM9 11h3v1H9z','M4 3h2v2H4zM4 11h2v2H4z'],
  table:['#90cef8','#378dc1','M1 2h14v12H1z','M2 3h12v3H2zM6 6h1v7H6zM2 9h12v1H2z','M3 7h2v1H3zM3 11h2v1H3zM8 7h5v1H8zM8 11h5v1H8z'],
  sun:['#ffda59','#f5a04c','M5 4h6v1h1v6h-1v1H5v-1H4V5h1zM7 0h2v2H7zM7 14h2v2H7zM0 7h2v2H0zM14 7h2v2h-2zM2 2h2v2H2zM12 12h2v2h-2zM12 2h2v2h-2zM2 12h2v2H2z','M10 5h1v6H6v-1h4z','M6 6h2v1H6z'],
  moon:['#ffdf86','#f7aa55','M6 1h3v2H7v4h1v1h1v1h4V8h2v3h-2v2h-2v1H5v-1H3v-2H2V9H1V5h1V3h2V2h2z','M3 9h1v2h2v1h5v1H5v-1H4v-1H3z','M12 1h1v2h2v1h-2v2h-1V4h-2V3h2z']
};
export function glyph(id) {
  if (id==='token') return `<img class="pixel" src="coin.svg" alt="">${icon(id)}`;
  const [color,shade,body,shadow,shine] = art[id];
  return `<svg class="pixel" aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 16 16"><path d="${body}" stroke="#234346" fill-rule="evenodd" fill="${color}"/><path d="${shadow}" fill="${shade}"/><path d="${shine}" fill="#fffcec"/></svg>${icon(id)}`;
}
