#!/usr/bin/env node
/**
 * Runs the users API from the users-app-demo submodule in ./server, so this
 * repo works on its own:
 *
 *   npm run server        the API on port 9899 (and a CORS helper for the web build)
 *   npm run dev           the same, then Expo (extra arguments go to `expo start`)
 *   npm run server:update moves server/ to the latest users-app-demo main
 *
 * On first run it gets the API's code if server/ is empty, and installs its
 * packages; it installs again only when the API's package-lock.json changes.
 * In a git clone the code comes from the submodule. A zip download from GitHub
 * leaves submodules out and has no git, so then it downloads the same commit
 * from GitHub: package.json's usersApi.commit, kept in step with the submodule
 * by `npm run server:update`.
 *
 * Environment: API_PORT (default 9899), WEB_API_PORT (default 9898; 0 turns the
 * CORS helper off).
 */
const { spawn, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SERVER_DIR = path.join(ROOT, 'server');
const API_PORT = Number(process.env.API_PORT) || 9899;
const WEB_API_PORT = process.env.WEB_API_PORT === '0' ? 0 : Number(process.env.WEB_API_PORT) || 9898;
const INSTALL_MARKER = path.join(SERVER_DIR, 'node_modules', '.users-mobile-installed');
const isWindows = process.platform === 'win32';

const PACKAGE_JSON = path.join(ROOT, 'package.json');
// The users-app-demo commit this version of the app runs with
const { usersApi } = JSON.parse(fs.readFileSync(PACKAGE_JSON, 'utf8'));
// Says which commit a downloaded (not git) server/ holds
const DOWNLOAD_MARKER = path.join(SERVER_DIR, '.users-mobile-commit');

const args = process.argv.slice(2);
const withExpo = args[0] === '--expo';
const updating = args[0] === '--update';
const expoArgs = withExpo ? args.slice(1) : [];

const children = [];
let stopping = false;

function log(message) {
  console.log(`[server] ${message}`);
}

function fail(message) {
  console.error(`[server] ${message}`);
  stop(1);
}

function run(command, commandArgs, options) {
  const result = spawnSync(command, commandArgs, { stdio: 'inherit', shell: isWindows, ...options });
  return result.status === 0;
}

function git(gitArgs, cwd = ROOT) {
  const result = spawnSync('git', gitArgs, { cwd, encoding: 'utf8', shell: isWindows });
  return result.status === 0 ? result.stdout.trim() : null;
}

// A git clone of this repo (not a zip download, and git is installed)
function isGitClone() {
  const top = git(['rev-parse', '--show-toplevel']);
  return Boolean(top) && fs.realpathSync(top) === fs.realpathSync(ROOT);
}

const hasCode = () => fs.existsSync(path.join(SERVER_DIR, 'package.json'));

// 1. The API's code
async function ensureCode() {
  if (isGitClone()) {
    if (!hasCode()) {
      log('Fetching the API (users-app-demo submodule)…');
      if (!run('git', ['submodule', 'update', '--init', 'server'], { cwd: ROOT }) || !hasCode()) {
        fail("Couldn't fetch the API (see the git output above). Check your connection and run: git submodule update --init server");
      }
    }
    // After a plain `git pull` the submodule can be behind the commit this version pins
    const checkedOut = git(['rev-parse', 'HEAD'], SERVER_DIR);
    if (checkedOut && usersApi?.commit && checkedOut !== usersApi.commit) {
      log(
        `Note: server/ is at ${checkedOut.slice(0, 7)}, but this version of the app is pinned to ${usersApi.commit.slice(0, 7)}. ` +
          'To match it: git submodule update --init server',
      );
    }
    return;
  }
  // A zip download: no submodule and no git, so download the pinned commit
  if (hasCode()) {
    const downloaded = fs.existsSync(DOWNLOAD_MARKER) ? fs.readFileSync(DOWNLOAD_MARKER, 'utf8').trim() : null;
    if (!downloaded || downloaded === usersApi.commit) return;
    log(`server/ has ${downloaded.slice(0, 7)}; this version of the app is pinned to ${usersApi.commit.slice(0, 7)}. Downloading that…`);
  }
  await downloadApi();
}

async function downloadApi() {
  if (!usersApi?.repo || !usersApi?.commit) fail('package.json has no usersApi.repo and usersApi.commit, so the API can\'t be downloaded.');
  const url = `https://codeload.github.com/${usersApi.repo}/tar.gz/${usersApi.commit}`;
  log(`Downloading the API (${usersApi.repo} at ${usersApi.commit.slice(0, 7)})…`);
  let archive;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    archive = Buffer.from(await response.arrayBuffer());
  } catch (error) {
    fail(`Couldn't download the API from ${url}: ${error.message}. Check your connection, or clone the repo with git instead.`);
  }
  const archivePath = path.join(os.tmpdir(), `users-app-demo-${usersApi.commit}.tar.gz`);
  fs.writeFileSync(archivePath, archive);
  // Start clean: a half-finished earlier download must not mix with this one
  fs.rmSync(SERVER_DIR, { recursive: true, force: true });
  fs.mkdirSync(SERVER_DIR, { recursive: true });
  // tar comes with macOS, Linux and Windows 10 and later
  const unpacked = run('tar', ['-xzf', archivePath, '--strip-components=1', '-C', SERVER_DIR]);
  fs.rmSync(archivePath, { force: true });
  if (!unpacked || !hasCode()) fail("Couldn't unpack the API (see the tar output above).");
  fs.writeFileSync(DOWNLOAD_MARKER, `${usersApi.commit}\n`);
}

// npm run server:update: the submodule to the latest main, and package.json's pin with it
function updateApi() {
  if (!isGitClone()) fail('Updating the API needs a git clone of this repo.');
  log('Moving server/ to the latest users-app-demo main…');
  if (!run('git', ['submodule', 'update', '--init', '--remote', 'server'], { cwd: ROOT })) fail("Couldn't update server/ (see the git output above).");
  const commit = git(['rev-parse', 'HEAD'], SERVER_DIR);
  const subject = git(['log', '-1', '--format=%s'], SERVER_DIR);
  const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON, 'utf8'));
  pkg.usersApi = { ...pkg.usersApi, commit };
  fs.writeFileSync(PACKAGE_JSON, `${JSON.stringify(pkg, null, 2)}\n`);
  log(`Now at ${commit.slice(0, 7)} ${subject}`);
  log('To pin it for everyone: git add server package.json && git commit -m "Update the users API" && git push');
}

// 2. Its packages: installed again only when its lock file changes
function ensurePackages() {
  const lockPath = path.join(SERVER_DIR, 'package-lock.json');
  const lock = fs.existsSync(lockPath) ? fs.readFileSync(lockPath) : Buffer.from('');
  const hash = crypto.createHash('sha256').update(lock).digest('hex');
  const installed = fs.existsSync(INSTALL_MARKER) ? fs.readFileSync(INSTALL_MARKER, 'utf8').trim() : null;
  if (installed === hash) return;
  log("Installing the API's packages…");
  const command = fs.existsSync(lockPath) ? 'ci' : 'install';
  if (!run('npm', [command, '--omit=dev', '--no-audit', '--no-fund'], { cwd: SERVER_DIR })) {
    fail("Couldn't install the API's packages (see the npm output above).");
  }
  fs.writeFileSync(INSTALL_MARKER, `${hash}\n`);
}

function getHealth(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/api/health', timeout: 2000 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

function portInUse(port) {
  return new Promise((resolve) => {
    const probe = http.createServer();
    probe.once('error', () => resolve(true));
    probe.once('listening', () => probe.close(() => resolve(false)));
    probe.listen(port);
  });
}

// Prefixes a child's output so the API's lines stand out from Expo's
function pipeWithPrefix(stream, prefix, target) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) target.write(`${prefix} ${line}\n`);
  });
  stream.on('end', () => buffer && target.write(`${prefix} ${buffer}\n`));
}

// 3. The API itself
async function startApi() {
  if (await portInUse(API_PORT)) {
    if (await getHealth(API_PORT)) {
      log(`An API is already running on port ${API_PORT}; using it.`);
      return;
    }
    fail(`Port ${API_PORT} is used by another program. Stop it, or run on another port: API_PORT=9900 npm run server`);
  }
  const api = spawn(process.execPath, ['index.js'], {
    cwd: SERVER_DIR,
    env: { ...process.env, PORT: String(API_PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(api);
  pipeWithPrefix(api.stdout, '[api]', process.stdout);
  pipeWithPrefix(api.stderr, '[api]', process.stderr);
  api.on('exit', (code) => {
    if (!stopping) fail(`The API stopped (exit code ${code}).`);
  });
  for (let i = 0; i < 60; i++) {
    if (await getHealth(API_PORT)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  fail(`The API didn't answer on port ${API_PORT} within 15 seconds.`);
}

// 4. The API sends no CORS headers, so a browser page on another port (the Expo
// web build) can't call it. This forwards WEB_API_PORT to the API and adds them.
// Phones, simulators and emulators don't need it.
async function startCorsHelper() {
  if (!WEB_API_PORT) return;
  if (await portInUse(WEB_API_PORT)) {
    log(`Port ${WEB_API_PORT} is in use, so the web build's CORS helper isn't running (set WEB_API_PORT to move it).`);
    return;
  }
  const helper = http.createServer((req, res) => {
    const cors = {
      'Access-Control-Allow-Origin': req.headers.origin || '*',
      'Access-Control-Allow-Headers': 'content-type,x-api-key,x-workspace,x-delay,x-chaos,accept',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Expose-Headers': 'X-Total-Count,X-Page,X-Limit,X-Total-Pages,x-workspace,Content-Disposition',
    };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      res.end();
      return;
    }
    const upstream = http.request(
      { host: '127.0.0.1', port: API_PORT, path: req.url, method: req.method, headers: { ...req.headers, host: `localhost:${API_PORT}` } },
      (up) => {
        res.writeHead(up.statusCode, { ...up.headers, ...cors });
        up.pipe(res);
      },
    );
    upstream.on('error', () => {
      res.writeHead(502, cors);
      res.end();
    });
    req.pipe(upstream);
  });
  await new Promise((resolve) => helper.listen(WEB_API_PORT, resolve));
  children.push({ kill: () => helper.close() });
}

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exit(code);
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

(async () => {
  if (updating) {
    updateApi();
    return;
  }
  await ensureCode();
  ensurePackages();
  await startApi();
  await startCorsHelper();
  log(`API ready: http://localhost:${API_PORT}  (Swagger: http://localhost:${API_PORT}/api-docs)`);
  if (WEB_API_PORT) log(`For the web build: http://localhost:${WEB_API_PORT} (the same API, with CORS headers)`);

  if (!withExpo) {
    log('Press Ctrl+C to stop.');
    return;
  }
  const expo = spawn('npx', ['expo', 'start', ...expoArgs], { cwd: ROOT, stdio: 'inherit', shell: isWindows });
  children.push(expo);
  expo.on('exit', (code) => stop(code ?? 0));
})();
