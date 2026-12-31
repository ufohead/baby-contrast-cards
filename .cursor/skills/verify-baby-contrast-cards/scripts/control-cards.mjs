#!/usr/bin/env node
/* Drive the static baby contrast cards site for verification. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const DOCS = path.join(ROOT, 'docs');
const STATE = process.env.BCC_VERIFY_STATE || '/tmp/bcc-verify/state.json';
const EVIDENCE = process.env.BCC_VERIFY_EVIDENCE || '/tmp/bcc-verify/evidence';
const CHROME = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/local/bin/google-chrome'].find((p) => fs.existsSync(p));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
};

function readState() {
  if (!fs.existsSync(STATE)) return null;
  return JSON.parse(fs.readFileSync(STATE, 'utf8'));
}

function writeState(state) {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
}

function startServer(port) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = url === '/' ? '/index.html' : url;
    const file = path.normalize(path.join(DOCS, rel));
    if (!file.startsWith(DOCS)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(fn, timeout = 10000) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    last = await fn();
    if (last) return last;
    await sleep(100);
  }
  throw new Error('timeout: ' + JSON.stringify(last));
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async eval(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression: `(() => { ${expression} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'evaluate failed');
    }
    return result.result.value;
  }
}

async function withPage(fn) {
  const state = readState();
  if (!state?.debugPort) throw new Error('no verification instance; run launch first');
  const targets = await waitFor(async () => {
    const res = await fetch(`http://127.0.0.1:${state.debugPort}/json/list`);
    const list = await res.json();
    return list.find((item) => item.type === 'page') || null;
  });
  const ws = new WebSocket(targets.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });
  const cdp = new Cdp(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  try {
    return await fn(cdp, state);
  } finally {
    ws.close();
  }
}

async function launch(port) {
  if (!CHROME) throw new Error('google-chrome not found');
  const existing = readState();
  if (existing?.serverPid) throw new Error('verification instance already recorded; run cleanup first');
  fs.mkdirSync(EVIDENCE, { recursive: true });
  const userData = fs.mkdtempSync('/tmp/bcc-verify-chrome-');
  const chromeLogPath = path.join(userData, 'chrome.log');
  const chromeLogFd = fs.openSync(chromeLogPath, 'w');
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=0',
    `--user-data-dir=${userData}`, 'about:blank',
  ], { stdio: ['ignore', chromeLogFd, chromeLogFd], detached: true });
  chrome.unref();
  const debugPort = await waitFor(() => {
    const chromeLog = fs.readFileSync(chromeLogPath, 'utf8');
    const match = chromeLog.match(/DevTools listening on ws:\/\/(?:127\.0\.0\.1|localhost):(\d+)\//);
    return match ? match[1] : null;
  }, 30000);
  fs.closeSync(chromeLogFd);
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: DOCS, stdio: 'ignore', detached: true,
  });
  server.unref();
  await waitFor(async () => {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/data/cards.json`);
      return res.ok;
    } catch {
      return false;
    }
  });
  writeState({
    port, serverPid: server.pid, chromePid: chrome.pid, debugPort: Number(debugPort), userData,
    url: `http://127.0.0.1:${port}/`,
  });
  await withPage(async (cdp, state) => {
    await cdp.send('Page.navigate', { url: state.url });
    await waitFor(() => cdp.eval('return document.querySelectorAll("#grid .card").length === 168;'));
  });
  console.log(JSON.stringify({ ok: true, url: `http://127.0.0.1:${port}/`, cards: 168 }));
}

async function doctor() {
  const state = readState();
  if (!state) {
    console.log(JSON.stringify({ ok: false, reason: 'no state file' }));
    process.exit(1);
  }
  const alive = (pid) => {
    try { process.kill(pid, 0); return true; } catch { return false; }
  };
  const res = await fetch(`http://127.0.0.1:${state.port}/data/cards.json`);
  const manifest = await res.json();
  const report = {
    ok: alive(state.serverPid) && alive(state.chromePid) && res.ok && manifest.total === 168,
    url: state.url,
    serverPid: state.serverPid,
    chromePid: state.chromePid,
    total: manifest.total,
  };
  console.log(JSON.stringify(report));
  if (!report.ok) process.exit(1);
}

async function search(query) {
  const result = await withPage(async (cdp) => {
    await cdp.eval(`
      const input = document.querySelector('#search');
      input.value = ${JSON.stringify(query)};
      input.dispatchEvent(new Event('input', { bubbles: true }));
    `);
    await waitFor(() => cdp.eval(`return document.querySelector('#search').value === ${JSON.stringify(query)};`));
    await new Promise((resolve) => setTimeout(resolve, 250));
    return cdp.eval(`
      return {
        count: document.querySelector('#resultCount').textContent,
        titles: [...document.querySelectorAll('#grid .card-title')].map((el) => el.textContent),
        emptyHidden: document.querySelector('#emptyState').hidden,
      };
    `);
  });
  console.log(JSON.stringify(result));
}

async function screenshot(file) {
  const dest = path.resolve(file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const data = await withPage(async (cdp) => {
    await cdp.eval(`document.querySelector('#cards').scrollIntoView();`);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    return shot.data;
  });
  fs.writeFileSync(dest, Buffer.from(data, 'base64'));
  console.log(dest);
}

function cleanup() {
  const state = readState();
  if (state?.chromePid) {
    try { process.kill(state.chromePid, 'SIGKILL'); } catch {}
  }
  if (state?.serverPid) {
    try { process.kill(state.serverPid, 'SIGTERM'); } catch {}
  }
  if (state?.userData) fs.rmSync(state.userData, { recursive: true, force: true });
  fs.rmSync(STATE, { force: true });
  console.log(JSON.stringify({ ok: true, evidence: EVIDENCE, evidenceExists: fs.existsSync(EVIDENCE) }));
}

const [cmd, ...args] = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};

if (cmd === 'launch') await launch(Number(flag('--port', '8777')));
else if (cmd === 'doctor') await doctor();
else if (cmd === 'search') await search(flag('--query', ''));
else if (cmd === 'screenshot') await screenshot(flag('--path', path.join(EVIDENCE, 'screen.png')));
else if (cmd === 'cleanup') cleanup();
else {
  console.error('usage: control-cards.mjs launch|doctor|search|screenshot|cleanup');
  process.exit(2);
}
