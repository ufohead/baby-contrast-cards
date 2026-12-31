/* 以系統 Chrome 對本機 docs/ 做煙霧測試：篩選、搜尋、放大檢視鍵盤操作。 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const CHROME = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']
  .map((name) => {
    try {
      return fs.existsSync(`/usr/bin/${name}`) ? `/usr/bin/${name}` : null;
    } catch {
      return null;
    }
  })
  .find(Boolean) || (fs.existsSync('/usr/local/bin/google-chrome') ? '/usr/local/bin/google-chrome' : null);

if (!CHROME) {
  console.error('找不到 Chrome，略過煙霧測試');
  process.exit(0);
}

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

function startServer() {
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
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(fn, timeout = 8000) {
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
      const detail = result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'evaluate failed';
      throw new Error(detail);
    }
    return result.result.value;
  }
}

async function main() {
  const server = await startServer();
  const port = server.address().port;
  const userData = fs.mkdtempSync(path.join('/tmp', 'bcc-chrome-'));
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--remote-debugging-port=0',
    `--user-data-dir=${userData}`,
    'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let chromeLog = '';
  chrome.stdout.on('data', (chunk) => { chromeLog += chunk; });
  chrome.stderr.on('data', (chunk) => { chromeLog += chunk; });

  try {
    const debugPort = await waitFor(() => {
      const match = chromeLog.match(/DevTools listening on ws:\/\/(?:127\.0\.0\.1|localhost):(\d+)\//);
      return match ? match[1] : null;
    }, 30000);
    const targets = await waitFor(async () => {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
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
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
    await waitFor(() => cdp.eval(`return document.querySelectorAll('#grid .card').length === 168;`));

    await cdp.eval(`document.querySelector('#grid .card-img').click()`);
    await waitFor(() => cdp.eval(`return document.querySelector('#viewer').hidden === false;`));
    const title = await cdp.eval(`return document.querySelector('#viewerTitle').textContent;`);
    if (title !== '大圓點卡') throw new Error('放大檢視標題不符：' + title);
    await cdp.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`);
    const nextTitle = await cdp.eval(`return document.querySelector('#viewerTitle').textContent;`);
    if (nextTitle !== '靶心卡') throw new Error('方向鍵沒有切換到下一張：' + nextTitle);
    await cdp.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await waitFor(() => cdp.eval(`return document.querySelector('#viewer').hidden === true;`));

    const ageCount = await cdp.eval(`
      document.querySelector('#ageChips [data-age="0-2"]').click();
      return document.querySelector('#resultCount').textContent;
    `);
    if (ageCount !== '56') throw new Error('0-2 篩選應為 56，實際 ' + ageCount);

    await cdp.eval(`document.querySelector('#ageChips [data-age="all"]').click()`);
    await cdp.eval(`
      const input = document.querySelector('#search');
      input.value = '熊貓';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    `);
    await waitFor(() => cdp.eval(`return document.querySelector('#resultCount').textContent === '1';`));
    const panda = await cdp.eval(`return document.querySelector('#grid .card-title').textContent;`);
    if (panda !== '熊貓卡') throw new Error('搜尋結果不符：' + panda);

    await cdp.eval(`
      const input = document.querySelector('#search');
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#themeChips [data-theme="face"]').click();
    `);
    await waitFor(() => cdp.eval(`return document.querySelector('#resultCount').textContent === '12';`));

    await cdp.eval(`document.querySelector('#grid .icon-btn').click()`);
    const viewerHidden = await cdp.eval(`return document.querySelector('#viewer').hidden;`);
    if (viewerHidden !== true) throw new Error('點下載 PNG 不應打開放大檢視');

    console.log('smoke ok');
    ws.close();
  } finally {
    chrome.kill('SIGKILL');
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

