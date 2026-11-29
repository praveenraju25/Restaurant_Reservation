import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(frontendRoot, '..');
const backendRoot = path.join(projectRoot, 'backend');
const testDatabaseName = 'restaurant_reservation_e2e_test';
const children = [];
const backendRequire = createRequire(path.join(backendRoot, 'package.json'));
const { MongoMemoryServer } = backendRequire('mongodb-memory-server');

if (process.env.NODE_ENV && process.env.NODE_ENV !== 'test') {
  throw new Error('E2E tests require NODE_ENV=test; refusing to run in another environment.');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

function launch(commandArgs, cwd, env) {
  const [command, ...args] = commandArgs;
  const child = spawn(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.output = '';
  child.stdout.on('data', (chunk) => { child.output += chunk.toString(); process.stdout.write(chunk); });
  child.stderr.on('data', (chunk) => { child.output += chunk.toString(); process.stderr.write(chunk); });
  children.push(child);
  return child;
}

function waitForExit(child) {
  if (child.exitCode !== null) return Promise.resolve(child.exitCode);
  return new Promise((resolve) => child.once('exit', (code) => resolve(code ?? 1)));
}

async function waitForUrl(url, child, description) {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`${description} exited before becoming ready (code ${child.exitCode}).\n${child.output}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${description} at ${url}.\n${child.output}`);
}

let mongoServer;
let resultCode = 1;
try {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri(testDatabaseName);
  const parsedUri = new URL(mongoUri);
  if (!['127.0.0.1', 'localhost', '::1'].includes(parsedUri.hostname)
    || decodeURIComponent(parsedUri.pathname.slice(1)) !== testDatabaseName) {
    throw new Error('Refusing to start E2E tests with a non-isolated MongoDB URI.');
  }

  const [backendPort, frontendPort] = await Promise.all([getFreePort(), getFreePort()]);
  const testEnv = {
    ...process.env,
    NODE_ENV: 'test',
    MONGODB_URI: mongoUri,
    JWT_SECRET: randomBytes(32).toString('hex'),
    CLIENT_ORIGIN: `http://127.0.0.1:${frontendPort}`,
    PORT: String(backendPort),
    VITE_API_URL: `http://127.0.0.1:${backendPort}/api`,
    E2E_BASE_URL: `http://127.0.0.1:${frontendPort}`,
    E2E_ADMIN_EMAIL: 'e2e-admin@example.test',
    E2E_ADMIN_PASSWORD: randomBytes(24).toString('base64url')
  };

  const seed = launch([process.execPath, path.join(backendRoot, 'scripts', 'seed-e2e.js')], backendRoot, testEnv);
  resultCode = await waitForExit(seed);
  if (resultCode !== 0) throw new Error(`E2E fixture setup failed (code ${resultCode}).\n${seed.output}`);

  const backend = launch([process.execPath, 'src/server.js'], backendRoot, testEnv);
  const frontend = launch([
    process.execPath,
    path.join(frontendRoot, 'node_modules', 'vite', 'bin', 'vite.js'),
    '--host', '127.0.0.1',
    '--port', String(frontendPort),
    '--strictPort'
  ], frontendRoot, testEnv);
  await Promise.all([
    waitForUrl(`http://127.0.0.1:${backendPort}/api/health`, backend, 'test API'),
    waitForUrl(`http://127.0.0.1:${frontendPort}`, frontend, 'test frontend')
  ]);

  const playwright = launch([
    process.execPath,
    path.join(frontendRoot, 'node_modules', '@playwright', 'test', 'cli.js'),
    'test',
    '--config',
    path.join(frontendRoot, 'playwright.config.js')
  ], frontendRoot, testEnv);
  resultCode = await waitForExit(playwright);
} catch (error) {
  console.error(error);
  resultCode = 1;
} finally {
  for (const child of children.reverse()) {
    if (child.exitCode === null) child.kill();
  }
  await Promise.all(children.map(waitForExit));
  await mongoServer?.stop();
}

process.exitCode = resultCode;
