import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import pg from 'pg';
import * as sql from './queries.js';
import {aggregate} from './merge.js';

const { NEWAPI_URL, SUB2API_URL, RELAY_MAP = '{}', PORT = 8080 } = process.env;
if (!NEWAPI_URL || !SUB2API_URL) throw Error('请配置两个数据库的连接地址');
const routes = JSON.parse(RELAY_MAP);
const sources = Object.entries({newapi: NEWAPI_URL, sub2api: SUB2API_URL}).map(([name, connectionString]) => {
  const pool = new pg.Pool({connectionString, max: 1, idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 6000, statement_timeout: 45000, application_name: 'dino-panel',
    options: '-c default_transaction_read_only=on -c jit=off -c max_parallel_workers_per_gather=0'});
  pool.on('error', err => console.warn(name, err.code));
  return {name, pool};
});

const pending = new Map();
let last;
function snapshot(from, to, manual) {
  const key = `${from}:${to}`;
  if (!manual && last?.key === key && Date.now() - last.at < 60000) return last.data;
  if (pending.has(key)) return pending.get(key);
  const step = [1,2,5,10,15,30,60,120,300,600,900,1800,3600,7200,14400,21600,43200,86400]
    .find(s => (to-from) <= 320*s) ?? Math.ceil((to-from)/320);
  const task = load().finally(() => pending.delete(key));
  async function load() {
    const errors = [], acc = aggregate(from,step,routes);
    const until = Math.min(to,Math.ceil(Date.now()/1000));
    const chunk = 3*86400;
    async function queryBoth(query,params) {
      return Promise.all(sources.map(async ({name,pool}) => {
        if (errors.includes(name)) return [];
        try { return (await pool.query(query[name],params)).rows; }
        catch (err) { console.error(name,err.code,err.position); errors.push(name); return []; }
      }));
    }
    let start = from;
    if (until-from > 14*86400) {
      const first = await queryBoth({newapi:'select min(created_at) ts from logs',
        sub2api:'select extract(epoch from least((select min(created_at) from usage_logs),(select min(created_at) from ops_error_logs))) ts'},[]);
      start = Math.max(from,Math.floor(Math.min(...first.map(rows => rows[0]?.ts ?? until))));
    }
    // 分段限内存；两侧留足匹配与反向竞争时间，按入口时间仅计入一次。
    for (; start<until && errors.length<2; start+=chunk) {
      const end = Math.min(until,start+chunk);
      acc.consume(start,end,...await queryBoth(sql,[start-6,end+6]));
    }
    const results = acc.result();
    for (const name of errors) delete results[name];
    if (errors.length) delete results.all;
    const at = Date.now();
    const data = {from,to,step,at,results,errors};
    if (!errors.length) last = {key,at,data};
    return data;
  }
  pending.set(key,task);
  return task;
}

const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'};
createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    res.setHeader('Cache-Control','no-store');
    if (url.pathname === '/api/usage') {
      const q = url.searchParams;
      const from = Number(q.get('from')), to = Number(q.get('to'));
      if (!q.has('from') || !Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to <= from || to > 253402300800) {
        return res.writeHead(400).end('时间范围无效');
      }
      const data = await snapshot(from,to,q.get('refresh') === '1');
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(data));
      return;
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const type = mime[extname(path)];
    if (!type) return res.writeHead(404).end();
    const body = await readFile(new URL(`./public${path}`,import.meta.url));
    res.writeHead(200,{'Content-Type':`${type}; charset=utf-8`}).end(body);
  } catch (err) {
    res.writeHead(err.code === 'ENOENT' ? 404 : 500).end();
  }
}).listen(Number(PORT),() => console.log(`恐龙看板已启动 · ${PORT}`));
