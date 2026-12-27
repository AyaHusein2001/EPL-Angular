// Runs a scenario against the production build and a private in-memory API. See SKILL.md.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../../../server/app.ts';
import { createSeed, DEMO_PASSWORD } from '../../../server/seed.ts';

const [scenarioFile, outDir = '.'] = process.argv.slice(2);
if (!scenarioFile) throw new Error('Usage: browser.mjs <scenario.mjs> [screenshot folder]');
const scenario = (await import(pathToFileURL(resolve(scenarioFile)).href)).default;

const dist = resolve(import.meta.dirname, '../../../dist/epl-angular/browser');
if (!existsSync(join(dist, 'index.html'))) throw new Error('No build found. Run the checks first.');

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// The production build calls the API at /api, so one server can provide both.
const api = createApp({
  data: createSeed(new Date()),
  jwtSecret: randomBytes(32).toString('hex'),
});
const server = createServer((request, response) => {
  if (request.url.startsWith('/api/')) {
    request.url = request.url.slice('/api'.length);
    api(request, response);
    return;
  }
  let file = join(dist, new URL(request.url, 'http://localhost').pathname);
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
  response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
  response.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;

// A new profile every time, so no session is left over from an earlier run.
const profile = mkdtempSync(join(tmpdir(), 'epl-chrome-'));
const chrome = spawn(
  process.env.CHROME ?? 'google-chrome',
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    'about:blank',
  ],
  { stdio: 'ignore' },
);
const chromeClosed = new Promise((done) => chrome.once('close', done).once('error', done));

async function cleanUp() {
  chrome.kill();
  await Promise.race([chromeClosed, sleep(3000)]);
  server.close();
  server.closeAllConnections();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
const guard = setTimeout(async () => {
  console.error('TIMEOUT: stopped after 60 seconds.');
  await cleanUp();
  process.exit(1);
}, 60_000);

/** Lists text whose contrast is below WCAG AA for normal text. Runs in the page. */
function lowContrast() {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (colour) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    return canvas.getImageData(0, 0, 1, 1).data;
  };
  const luminance = ([r, g, b]) => {
    const [x, y, z] = [r, g, b].map((v) =>
      v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const found = [];
  for (const element of document.querySelectorAll('body *')) {
    const text = [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.data.trim())
      .join('');
    if (!text || !element.getClientRects().length || element.closest('[disabled]')) continue;
    let background = [255, 255, 255];
    for (let parent = element; parent; parent = parent.parentElement) {
      const colour = rgba(getComputedStyle(parent).backgroundColor);
      if (colour[3] === 255) {
        background = colour;
        break;
      }
    }
    const [dark, light] = [
      luminance(rgba(getComputedStyle(element).color)),
      luminance(background),
    ].sort((a, b) => a - b);
    const ratio = (light + 0.05) / (dark + 0.05);
    if (ratio < 4.5) found.push(`${text.slice(0, 40)}: ${ratio.toFixed(2)}`);
  }
  return found;
}

let exitCode = 0;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 80 && !existsSync(portFile); i++) await sleep(100);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(targets.find(({ type }) => type === 'page').webSocketDebuggerUrl);
  await new Promise((done) => (socket.onopen = done));

  let lastId = 0;
  const pending = new Map();
  socket.onmessage = ({ data }) => {
    const { id, method, params, result, error } = JSON.parse(data);
    if (id) {
      if (error) pending.get(id).reject(new Error(error.message));
      else pending.get(id).resolve(result);
      pending.delete(id);
    } else if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = params.exceptionDetails;
      console.log('PAGE ERROR', exception?.description ?? text);
    } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
      console.log('PAGE ERROR', params.entry.text, params.entry.url ?? '');
    }
  };
  const send = (method, params = {}) =>
    new Promise((done, reject) => {
      pending.set(++lastId, { resolve: done, reject });
      socket.send(JSON.stringify({ id: lastId, method, params }));
    });

  /** Evaluates JavaScript in the page and returns the result. */
  const ev = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
    return result.value;
  };
  const go = async (path, width = 1280, height = 800) => {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send('Page.navigate', { url: base + path });
    await sleep(900);
  };
  const shot = async (name) => {
    const { data } = await send('Page.captureScreenshot');
    writeFileSync(join(outDir, name), Buffer.from(data, 'base64'));
  };
  const signIn = async (username) => {
    await go('/');
    await ev('localStorage.clear()');
    if (!username) return;
    const response = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: DEMO_PASSWORD }),
    });
    if (!response.ok) throw new Error(`Could not sign in as ${username}: ${response.status}`);
    const { token, user } = await response.json();
    const { id, firstName, lastName, role } = user;
    const session = { token, user: { id, username: user.username, firstName, lastName, role } };
    await ev(`localStorage.setItem('epl.session', ${JSON.stringify(JSON.stringify(session))})`);
  };
  const contrast = () => ev(`(${lowContrast})()`);

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await scenario({ go, ev, shot, signIn, contrast, send, sleep, base });
  socket.close();
} catch (error) {
  console.error(error);
  exitCode = 1;
}
clearTimeout(guard);
await cleanUp();
process.exit(exitCode);
