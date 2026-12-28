#!/usr/bin/env node
/* OmniBoard calculator test runner (Node side).
 *
 * Usage:
 *   node tests/run-calc-tests.mjs M2
 *   node tests/run-calc-tests.mjs M2 --model=fx-cg50
 *   node tests/run-calc-tests.mjs M0        (harness smoke check, mounts both models)
 *
 * Starts a tiny static file server for the repo, launches the locally installed
 * Chrome/Edge headless, opens tests/calc-harness.html, and asks the page to run
 * the requested module through real on-screen key clicks. Prints only failures
 * and pass counts.
 */
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const moduleId = args.find((a) => !a.startsWith('--')) || '';
const modelArg = args.find((a) => a.startsWith('--model='));
const models = modelArg ? [modelArg.split('=')[1]] : ['fx-991ex', 'fx-cg50'];
const MODELS = ['fx-991ex', 'fx-cg50'];

if (!moduleId) {
  console.error('Usage: node tests/run-calc-tests.mjs <M1..M10|M0> [--model=fx-991ex|fx-cg50]');
  process.exit(2);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg'
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const rel = urlPath === '/' ? '/tests/calc-harness.html' : urlPath;
        const file = path.resolve(ROOT, `.${rel}`);
        if (!file.startsWith(ROOT)) {
          res.writeHead(403).end('Forbidden');
          return;
        }
        const data = await fsp.readFile(file);
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
          'Cache-Control': 'no-store'
        });
        res.end(data);
      } catch (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch (_) {}
  }
  throw new Error('No Chrome/Edge found. Set CHROME_PATH.');
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForJson(url, timeoutMs = 12000) {
  const start = Date.now();
  let lastErr = null;
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch (err) {
      lastErr = err;
    }
    await delay(120);
  }
  throw new Error(`Timed out waiting for ${url}: ${lastErr ? lastErr.message : 'no response'}`);
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message || 'CDP error'} ${msg.error.data || ''}`));
        else resolve(msg.result);
      } else if (msg.method) {
        const arr = this.listeners.get(msg.method);
        if (arr) {
          for (const fn of arr.slice()) {
            try {
              const r = fn(msg.params || {});
              if (r && typeof r.catch === 'function') r.catch(() => {});
            } catch (_) {}
          }
        }
      }
    });
    ws.addEventListener('close', () => {
      for (const { reject } of this.pending.values()) reject(new Error('CDP websocket closed'));
      this.pending.clear();
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
    return () => {
      const arr = this.listeners.get(method) || [];
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    };
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function evalValue(cdp, expression, opts = {}) {
  const r = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: Boolean(opts.awaitPromise),
    returnByValue: true
  });
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
  }
  return r.result?.value;
}

async function waitHarnessReady(cdp, timeoutMs = 20000) {
  const start = Date.now();
  let lastError = '';
  let lastValue = null;
  while (Date.now() - start < timeoutMs) {
    try {
      const v = await evalValue(
        cdp,
        `(() => { try { return { ready: Boolean(window.CalcHarness && window.CalcHarness.ready), err: window.__calcHarnessError || '', href: location.href }; } catch (e) { return { ready: false, err: String(e) }; } })()`
      );
      lastValue = v;
      if (v && v.ready) return true;
      if (v && v.err) lastError = v.err;
    } catch (err) {
      lastError = String(err && err.message || err);
    }
    await delay(150);
  }
  throw new Error(`Harness page did not become ready. ${lastError} ${JSON.stringify(lastValue)}`);
}

async function installCdpBridge(cdp) {
  cdp.on('Runtime.bindingCalled', async (params) => {
    if (params.name !== '__calcCdpCall') return;
    let req;
    try { req = JSON.parse(params.payload); } catch (_) { return; }
    if (!req || !req.id || !req.method) return;
    let payload;
    try {
      const result = await cdp.send(req.method, req.params || {});
      payload = `window.__calcCdpReply && window.__calcCdpReply(${JSON.stringify(req.id)}, null, ${JSON.stringify(result === undefined ? null : result)})`;
    } catch (err) {
      payload = `window.__calcCdpReply && window.__calcCdpReply(${JSON.stringify(req.id)}, ${JSON.stringify(String(err && err.message || err))})`;
    }
    try {
      await cdp.send('Runtime.evaluate', { expression: payload, returnByValue: true });
    } catch (_) {}
  });
  await cdp.send('Runtime.addBinding', { name: '__calcCdpCall' });
}

async function runOfflineCase(cdp, models) {
  const out = {};
  const cacheSnapshot = () => evalValue(
    cdp,
    `(async () => {
      const map = {};
      try {
        for (const k of await caches.keys()) {
          const c = await caches.open(k);
          map[k] = (await c.keys()).map((r) => r.url);
        }
      } catch (_) {}
      return { map, controller: Boolean(navigator.serviceWorker && navigator.serviceWorker.controller) };
    })()`,
    { awaitPromise: true }
  );
  try {
    // 1. Register the real service worker at the site root and wait for it to control this page.
    const reg = await evalValue(
      cdp,
      `(async () => {
        if (!('serviceWorker' in navigator)) return { ok: false, reason: 'serviceWorker API unavailable' };
        try {
          const reg = await navigator.serviceWorker.register('../sw.js', { scope: '/' });
          await navigator.serviceWorker.ready;
          for (let i = 0; i < 80 && !navigator.serviceWorker.controller; i++) {
            await new Promise((r) => setTimeout(r, 100));
          }
          return { ok: true, controller: Boolean(navigator.serviceWorker.controller), scope: reg.scope, active: Boolean(reg.active) };
        } catch (e) {
          return { ok: false, reason: String(e && e.stack || e) };
        }
      })()`,
      { awaitPromise: true }
    );
    if (!reg || !reg.ok) throw new Error(`SW registration failed: ${reg && reg.reason}`);
    if (!reg.controller) {
      await cdp.send('Page.reload');
      await waitHarnessReady(cdp, 15000);
      await delay(400);
    }
    // 2. Reload online while controlled so the SW runtime-caches the harness + calculator modules.
    await cdp.send('Page.reload');
    await waitHarnessReady(cdp, 15000);
    let cache = null;
    const cacheDeadline = Date.now() + 8000;
    while (Date.now() < cacheDeadline) {
      cache = await cacheSnapshot();
      const urls = Object.values(cache.map).flat();
      const hasCalc = urls.some((u) => /scientific-calculator\.js/.test(u));
      const hasHarness = urls.some((u) => /calc-harness\.js/.test(u));
      const hasCases = urls.some((u) => /calc-cases\.js/.test(u));
      if (cache.controller && hasCalc && hasHarness && hasCases) break;
      await delay(200);
    }
    // 3. Go offline and reload; the service worker must serve the harness and calculator modules from cache.
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0
    });
    await cdp.send('Page.reload');
    await waitHarnessReady(cdp, 15000);
    const offlineInfo = await evalValue(
      cdp,
      `(async () => {
        const results = {};
        let cacheMap = {};
        try {
          for (const k of await caches.keys()) {
            const c = await caches.open(k);
            cacheMap[k] = (await c.keys()).map((r) => r.url);
          }
        } catch (_) {}
        for (const model of ${JSON.stringify(models)}) {
          try {
            results[model] = await window.CalcHarness.offlineSmoke(model);
          } catch (e) {
            results[model] = { ok: false, error: String(e && e.stack || e) };
          }
        }
        return {
          ready: Boolean(window.CalcHarness && window.CalcHarness.ready),
          controlled: Boolean(navigator.serviceWorker && navigator.serviceWorker.controller),
          onLine: navigator.onLine,
          harnessError: window.__calcHarnessError || '',
          cacheMap,
          results
        };
      })()`,
      { awaitPromise: true }
    );
    const allUrls = Object.values(offlineInfo.cacheMap || {}).flat();
    const precachedVersioned = allUrls.some((u) => /\/js\/features\/scientific-calculator\.js\?v=/.test(u));
    for (const model of models) {
      const r = (offlineInfo.results && offlineInfo.results[model]) || { ok: false, error: 'no result' };
      const ok = Boolean(offlineInfo.ready && offlineInfo.controlled && r.ok && precachedVersioned);
      out[model] = ok
        ? { status: 'PASS', detail: '' }
        : {
            status: 'FAIL',
            detail: `ready=${offlineInfo.ready} controlled=${offlineInfo.controlled} onLine=${offlineInfo.onLine} result=${JSON.stringify(r)} harnessError=${offlineInfo.harnessError} cachedCalc=${allUrls.some((u) => /scientific-calculator\.js/.test(u))} precachedVersioned=${precachedVersioned}`
          };
    }
    if (process.env.CALC_OFFLINE_DEBUG) {
      const diag = {
        reg,
        cachedCalcUrls: allUrls.filter((u) => /scientific-calculator|calc-harness|calc-cases/.test(u)),
        offlineInfo: { ...offlineInfo, cacheMap: undefined }
      };
      console.error('offline diag', JSON.stringify(diag, null, 2));
    }
  } catch (err) {
    const detail = `offline orchestration failed: ${err && err.message ? err.message : err}`;
    for (const model of models) out[model] = { status: 'FAIL', detail };
  } finally {
    try {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1
      });
    } catch (_) {}
    try {
      await cdp.send('Page.reload');
      await waitHarnessReady(cdp, 12000);
    } catch (_) {}
  }
  return out;
}

function printModuleResult(result) {
  const title = `${result.module} ${result.title || ''}`.trim();
  console.log(title);
  let totalPass = 0;
  let totalFail = 0;
  let totalTodo = 0;
  let totalPending = 0;
  let totalQuery = 0;
  for (const model of Object.keys(result.models)) {
    const b = result.models[model];
    totalPass += b.pass;
    totalFail += b.fail;
    totalTodo += b.todo;
    totalPending += b.pending;
    totalQuery += b.query;
    const extra = [];
    if (b.todo) extra.push(`${b.todo} TODO`);
    if (b.pending) extra.push(`${b.pending} PENDING`);
    if (b.query) extra.push(`${b.query} QUERY`);
    if (b.skip) extra.push(`${b.skip} SKIP`);
    console.log(`  ${model}: ${b.pass} passed, ${b.fail} failed${extra.length ? ', ' + extra.join(', ') : ''}`);
    for (const f of b.failures) {
      console.log(`  FAIL ${f.id} [${model}] ${f.title} — ${f.detail}`);
    }
    for (const p of b.pendingList) {
      console.log(`  PENDING ${p.id} [${model}] ${p.title}${p.detail ? ' — ' + p.detail : ''}`);
    }
    for (const q of b.queries) {
      console.log(`  QUERY ${q.id} [${model}] ${q.title}${q.detail ? ' — ' + q.detail : ''}`);
    }
  }
  if (Object.keys(result.models).length > 1) {
    console.log(`  TOTAL: ${totalPass} passed, ${totalFail} failed${totalTodo ? `, ${totalTodo} TODO` : ''}${totalPending ? `, ${totalPending} PENDING` : ''}${totalQuery ? `, ${totalQuery} QUERY` : ''}`);
  }
  return totalFail;
}

let server;
let chrome;
let chromeProfile;
let ws;
let exitCode = 0;

try {
  server = await startStaticServer();
  const appPort = server.address().port;
  const debugPort = await freePort();
  const chromePath = findChrome();
  chromeProfile = await fsp.mkdtemp(path.join(os.tmpdir(), 'omni-calc-harness-'));
  chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-sync',
      '--disable-component-update',
      '--window-size=1280,900',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${chromeProfile}`,
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  await waitForJson(`http://127.0.0.1:${debugPort}/json/version`);
  const harnessUrl = `http://127.0.0.1:${appPort}/tests/calc-harness.html`;
  let target = null;
  try {
    const res = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(harnessUrl)}`, { method: 'PUT' });
    target = await res.json();
  } catch (_) {
    target = null;
  }
  if (!target || !target.webSocketDebuggerUrl) {
    const list = await waitForJson(`http://127.0.0.1:${debugPort}/json/list`);
    target = list.find((t) => t.type === 'page') || list[0];
  }
  if (!target || !target.webSocketDebuggerUrl) throw new Error('No debuggable page target');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('WebSocket connect failed')), { once: true });
  });
  const cdp = new CDP(ws);
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await installCdpBridge(cdp);

  // Wait until the harness module (and its calculator import) is ready.
  await waitHarnessReady(cdp, 20000);

  if (moduleId === 'M0') {
    const showKeys = args.includes('--keys');
    const diag = args.includes('--diag');
    const r = await cdp.send('Runtime.evaluate', {
      expression: diag ? `window.CalcHarness.diagKeys()` : `window.CalcHarness.smoke(${showKeys})`,
      awaitPromise: true,
      returnByValue: true
    });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
    if (diag) {
      for (const [model, data] of Object.entries(r.result.value)) {
        console.log(`=== ${model} normal key response ===`);
        for (const n of data.normal) {
          console.log(`${n.i} [${n.main}] act=${n.act} changed=${n.changed}`);
        }
        console.log(`=== ${model} SHIFT effects ===`);
        for (const s of data.shifted) {
          console.log(`${s.i} [${s.main}] shift=[${s.label}] -> ${s.target} changed=${s.changed} input=[${s.input}] hist=${s.hist} app=${s.app} flags=${JSON.stringify(s.flags)} body=[${s.body}]`);
        }
        console.log(`=== ${model} ALPHA effects ===`);
        for (const a of data.alpha) {
          console.log(`${a.i} [${a.main}] alpha=[${a.label}] -> ${a.target} changed=${a.changed} input=[${a.input}] hist=${a.hist} app=${a.app} body=[${a.body}]`);
        }
      }
    } else {
      console.log('Harness smoke (2+3, EXE through on-screen clicks):');
      console.log(JSON.stringify(r.result.value, null, 2));
    }
  } else {
    const skipIds = moduleId === 'M10' ? ['M10.13'] : [];
    const expr = `window.CalcHarness.runModule(${JSON.stringify(moduleId)}, ${JSON.stringify(models)}, ${JSON.stringify({ skipIds })}).catch(e => ({ __error: String(e && e.stack || e) }))`;
    const r = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
    }
    const value = r.result?.value;
    if (!value || value.__error) throw new Error(value && value.__error ? value.__error : 'No result from harness');
    if (moduleId === 'M10') {
      // M10.13 reloads the page while offline, which destroys page-side promises, so
      // the Node runner orchestrates it after the regular cases finish.
      const offline = await runOfflineCase(cdp, models);
      const title = 'Offline after reload (SW caches calculator assets)';
      value.cases['M10.13'] = {};
      for (const model of models) {
        const res = offline[model] || { status: 'FAIL', detail: 'offline orchestration returned nothing' };
        value.cases['M10.13'][model] = res;
        const bucket = value.models[model];
        if (!bucket) continue;
        if (res.status === 'PASS') bucket.pass += 1;
        else {
          bucket.fail += 1;
          bucket.failures.push({ id: 'M10.13', title, detail: res.detail });
        }
      }
    }
    exitCode = printModuleResult(value) > 0 ? 1 : 0;
  }
} catch (err) {
  console.error(`Runner error: ${err && err.stack ? err.stack : err}`);
  exitCode = 2;
} finally {
  try { ws?.close(); } catch (_) {}
  try { chrome?.kill(); } catch (_) {}
  try { server?.close(); } catch (_) {}
  if (chromeProfile) {
    for (let i = 0; i < 5; i++) {
      try {
        await fsp.rm(chromeProfile, { recursive: true, force: true });
        break;
      } catch (_) {
        await delay(150);
      }
    }
  }
}
process.exit(exitCode);
