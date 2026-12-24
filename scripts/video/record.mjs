/**
 * 시연 영상 촬영. 배포용 서버(npx next start -p 3107)를 새 크롬 프로필로 열어 실제로 누르며 찍습니다.
 * 사용: node scripts/video/record.mjs <작업 폴더>   → <작업 폴더>/raw/<장면>/*.jpg 와 <장면>.json(시각, 표시)
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const OUT = resolve(process.argv[2] ?? 'video-work');
const BASE = process.env.VIDEO_BASE ?? 'http://localhost:3107';
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9381;
const [W, H, DPR] = [1440, 720, 4 / 3]; // 1920x960. 아래 120px는 자막 띠
const z = (ms) => new Promise((r) => setTimeout(r, ms));
/** 장면 이름을 붙이면 그 장면만 다시 찍습니다 */
const ONLY = process.argv.slice(3);
if (!ONLY.length) rmSync(join(OUT, 'raw'), { recursive: true, force: true });

const chrome = spawn(CHROME, ['--headless=new', '--use-angle=d3d11', '--hide-scrollbars', `--force-device-scale-factor=${DPR}`, `--window-size=${W},${H}`, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(OUT, 'profile')}`, 'about:blank'], { stdio: 'ignore' });
const guard = setTimeout(() => { console.log('시간 초과'); chrome.kill(); process.exit(1); }, 100000);
let v;
for (let i = 0; i < 60 && !v; i++) try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await z(250); }
const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const wait = new Map(), listeners = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else listeners.forEach((f) => f(m)); };
const send = (method, params = {}, sessionId) => new Promise((r, j) => { const id = ++n; wait.set(id, (m) => (m.error ? j(new Error(`${method}: ${m.error.message}`)) : r(m.result))); ws.send(JSON.stringify({ id, method, params, sessionId })); });

const CURSOR = `addEventListener('DOMContentLoaded',()=>{const d=document.createElement('div');d.id='vc';d.setAttribute('aria-hidden','true');
d.innerHTML='<i></i><svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.6.9L16 21.5l-3 1.300-3.5-7.200L4 20z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const s=document.createElement('style');s.textContent='#vc{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(1500px,500px)}#vc svg{display:block;margin:-2px 0 0 -5px;filter:drop-shadow(0 1px 2px rgb(0 0 0/.35))}#vc i{position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;background:#B3324F;opacity:0}#vc.on i{animation:vc .45s ease-out}@keyframes vc{from{opacity:.45;transform:scale(.3)}to{opacity:0;transform:scale(1.1)}}';
document.documentElement.append(s,d);document.documentElement.spellcheck=false})`;

async function scene(name, path, storage, act) {
  if (ONLY.length && !ONLY.includes(name)) return;
  rmSync(join(OUT, 'raw', name), { recursive: true, force: true });
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const c = (m, p) => send(m, p, sessionId);
  const frames = [], marks = {}, errors = [];
  let on = false, pos = [1500, 500];
  mkdirSync(join(OUT, 'raw', name), { recursive: true });
  listeners.push((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200));
    if (m.method === 'Page.screencastFrame') { c('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {}); if (on) frames.push([m.params.metadata.timestamp, m.params.data]); }
  });
  await c('Runtime.enable'); await c('Page.enable');
  await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 0, mobile: false });
  await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: CURSOR + ';' + Object.entries(storage).map(([k, x]) => `if(!localStorage.getItem('${k}'))localStorage.setItem('${k}',${JSON.stringify(JSON.stringify(x))})`).join(';') });
  await c('Page.navigate', { url: path.startsWith('file:') ? path : BASE + path });
  const ev = async (x) => { const r = await c('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(`${name}: ${r.exceptionDetails.exception?.description}`); return r.result.value; };
  const until = async (x) => { const e = Date.now() + 15000; while (Date.now() < e) { if (await ev(x)) return; await z(100); } throw new Error(`${name}: 기다리다 멈춤 ${x}`); };
  const find = (sel, text = '') => `[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.offsetParent&&e.textContent.includes(${JSON.stringify(text)}))`;
  const api = {
    ev, until, find, z,
    mark: (k) => { marks[k] = Date.now() / 1000; },
    start: async () => { on = true; await c('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 960, everyNthFrame: 1 }); await z(150); },
    move: async (sel, text, ms = 550) => {
      await until(`!!${find(sel, text)}`);
      const to = await ev(`(()=>{const r=${find(sel, text)}.getBoundingClientRect();return [r.left+Math.min(r.width/2,150),r.top+r.height/2]})()`);
      const from = pos, t0 = Date.now();
      for (;;) { const k = Math.min(1, (Date.now() - t0) / ms), e = 1 - (1 - k) ** 3; pos = [0, 1].map((i) => from[i] + (to[i] - from[i]) * e); ev(`document.getElementById('vc').style.transform='translate(${pos[0]}px,${pos[1]}px)'`); await c('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos[0], y: pos[1] }); if (k === 1) break; await z(14); }
    },
    click: async (sel, text, ms) => {
      await api.move(sel, text, ms); await z(120);
      await ev(`(v=>{v.classList.remove('on');v.offsetWidth;v.classList.add('on')})(document.getElementById('vc'))`);
      const [x, y] = pos;
      for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    },
    type: async (s) => { for (const ch of s) { await c('Input.insertText', { text: ch }); await z(200); } },
    scroll: (expr, ms = 700) => ev(`new Promise(r=>{const a=scrollY,b=Math.max(0,${expr}),t=performance.now();(function f(){const k=Math.min(1,(performance.now()-t)/${ms}),e=k<.5?4*k**3:1-(2-2*k)**3/2;scrollTo({top:a+(b-a)*e,behavior:'instant'});k<1?requestAnimationFrame(f):r()})()})`),
    still: async (k, scale) => { const { data } = await c('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: await ev('scrollY'), width: W, height: H, scale } }); writeFileSync(join(OUT, 'raw', `${k}.png`), Buffer.from(data, 'base64')); },
    rect: async (k, sel, text) => { marks[k] = await ev(`(()=>{const r=${find(sel, text)}.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(v=>Math.round(v*${DPR}))})()`); },
  };
  try { await act(api); } catch (e) { errors.push(String(e)); }
  await c('Page.stopScreencast').catch(() => {});
  frames.forEach(([, d], i) => writeFileSync(join(OUT, 'raw', name, `${String(i).padStart(5, '0')}.jpg`), Buffer.from(d, 'base64')));
  writeFileSync(join(OUT, 'raw', `${name}.json`), JSON.stringify({ t: frames.map((f) => f[0]), marks }));
  const d = frames.length ? frames.at(-1)[0] - frames[0][0] : 0;
  console.log(name, frames.length, '장', d.toFixed(1) + '초', '오류', errors);
  await send('Target.closeTarget', { targetId });
}

const products = JSON.parse(readFileSync('data/catalog.json', 'utf8')).products;
const own = (id) => ({ productId: id, name: products[id].name, category: products[id].category, status: 'own', savedAt: '2026-12-01T00:00:00.000Z' });
const CREAM = '10729737-1992-40fe-b5b4-af973861e261', TONER = 'a3076cc4-f4d2-4586-b485-52aef9d3b16d';
const storage = { 'vanity.saved.v1': [own(CREAM), own(TONER)], 'vanity.profile.v1': { skin: 'dry', concern: 'water', first: 'fit', wants: ['spot'] } };
const ready3d = `!!document.querySelector('.stage canvas')&&!document.querySelector('.stage-status')`;

await scene('landing', '/', {}, async (a) => {
  await a.until(`document.readyState==='complete'`); await a.z(300);
  await a.start(); a.mark('open'); await a.z(3000);
  await a.click('.l-nav a', '화장대 열기', 700); await a.z(300);
});
await scene('check', '/vanity', storage, async (a) => {
  await a.until(ready3d); await a.z(2500);
  await a.start(); a.mark('begin'); await a.z(300);
  await a.click('.chk input'); await a.z(150); await a.type('자작나무'); await a.z(900);
  await a.click('.chk button', '자작나무 수분 선크림'); a.mark('picked'); await a.z(1900);
  await a.click('.chk-chips button', '닥터지 그린 마일드 업 선'); a.mark('verdict');
  await a.z(200); await a.rect('titleRect', '.chk-title'); await a.z(5000);
  a.mark('evidence'); await a.scroll(`document.querySelector('.chk-evidence').getBoundingClientRect().top+scrollY-150`);
  a.mark('scrolled'); await a.move('.chk-links a', 'GenRank.com 질문', 500); await a.z(400);
  await a.rect('evidenceRect', '.chk-evidence'); await a.rect('linkRect', '.chk-links a', 'GenRank.com 질문'); await a.still('evidence', 2);
  a.mark('back'); await a.scroll('0', 600); await a.z(300);
  await a.click('.chk-owned-row button', '다 썼어요'); a.mark('finish'); await a.z(3600);
});
await scene('map', '/vanity', storage, async (a) => {
  await a.until(ready3d); await a.z(2000);
  await a.ev(`${a.find('.top-saved', '담은 제품')}.click()`); await a.z(1200);
  await a.start(); a.mark('begin'); await a.z(500);
  await a.click('.map-rows button', '수분 부족'); a.mark('glow'); await a.z(4500);
});
// 자막 띠와 마지막 장면. 글꼴은 화면과 같은 Pretendard, 로고는 lib/mark.ts에서 읽습니다.
const mark = readFileSync('lib/mark.ts', 'utf8');
const val = (k) => mark.match(new RegExp(`export const ${k} = '?([^';]+)`))[1];
const page = (file, css, body) => { const f = join(OUT, 'raw', file); writeFileSync(f, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${pathToFileURL(resolve('node_modules/pretendard/dist/web/variable/pretendardvariable.css'))}"><style>*{margin:0;box-sizing:border-box}body{font-family:'Pretendard Variable';word-break:keep-all;background:#fff;color:#161616}${css}</style>${body}`); return pathToFileURL(f).href; };
const CAPTIONS = ['선크림, 하나 더 살까 고민된다면', '사려는 제품을 고르고', '집에 있는 걸 알려 주면', '겹치는지 바로 답해 줘요', '근거는 GenRank.com이 모은 AI 6곳의 답', '다 쓰면 답도 바뀌어요', '내 고민을 맡은 제품도 한눈에'];
await scene('captions', page('captions.html', 'p{height:90px;background:#7D1F37;color:#fff;font-size:36px;font-weight:700;letter-spacing:-.02em;display:grid;place-items:center}', CAPTIONS.map((t) => `<p>${t}</p>`).join('')), {}, async (a) => {
  await a.until(`document.fonts.status==='loaded'`); await a.ev(`document.getElementById('vc').remove()`); await a.z(300); await a.still('captions', 1);
});
await scene('end', page('end.html', `body{height:720px;display:grid;place-content:center;justify-items:center}
.l{display:flex;align-items:center;gap:26px}.m{width:170px;height:170px;fill:#B3324F;fill-opacity:.5}.m g{animation:a 700ms cubic-bezier(.22,1,.36,1) 300ms both}.m g+g{animation-name:b}.w{height:112px;fill:#161616}
@keyframes a{from{transform:translate(-26px,-8px);opacity:0}}@keyframes b{from{transform:translate(26px,8px);opacity:0}}
h1{font-size:42px;font-weight:700;letter-spacing:-.03em;margin-top:34px}p{margin-top:56px;font-size:24px;font-weight:500;color:#57504a}p b{color:#B3324F;font-weight:700}small{margin-top:18px;font-size:18px;color:#6b645d}`,
`<div class="l"><svg class="m" viewBox="0 0 64 64"><g><path transform="${val('SWIPE_A')}" d="${val('SWIPE')}"/></g><g><path transform="${val('SWIPE_B')}" d="${val('SWIPE')}"/></g></svg><svg class="w" viewBox="0 0 ${val('WORD_W')} 40"><path d="${val('WORD')}"/></svg></div><h1>겹치는 화장품은 덜고, 한 겹만</h1><p><b>genrank-rosy.vercel.app</b>　출처: GenRank.com</p><small>나레이션: AI 음성 (Google Gemini)</small>`), {}, async (a) => {
  await a.until(`document.fonts.status==='loaded'`); await a.ev(`document.getElementById('vc').remove()`);
  await a.start(); await a.ev(`document.getAnimations().forEach(x=>{x.cancel();x.play()})`); a.mark('begin'); await a.z(1800);
});
clearTimeout(guard);
await send('Browser.close').catch(() => {});
process.exit(0);
