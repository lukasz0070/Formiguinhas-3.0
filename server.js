'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {
  createHash, randomBytes, scrypt, timingSafeEqual,
} = require('node:crypto');
const { promisify } = require('node:util');
const {
  pool, initializeDatabase, getMenu, withTransaction, restoreDefaultCatalog, closeDatabase,
} = require('./server/db');
const {
  cleanText, validId, requireCategoryName, parseProduct,
} = require('./server/validation');

const scryptAsync = promisify(scrypt);
const ADMIN_PASSWORD = process.env.FORMIGUINHAS_ADMIN_PASSWORD;
const SESSION_COOKIE = 'formiguinhas_admin';
const SESSION_HOURS = 8;
const PASSWORD_SALT = Buffer.from('formiguinhas-bistro-admin-password-v1', 'utf8');
const SESSION_TTL_MS = SESSION_HOURS * 60 * 60 * 1000;
const PASSWORD_DERIVE_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const PROJECT_DIR = __dirname;
const MAX_BODY_BYTES = 16 * 1024;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function publicRequestOrigin(req) {
  const originalHost = req.headers['x-original-host'];
  const forwardedHost = req.headers['x-forwarded-host'];
  let host;
  let protocol;

  if (typeof originalHost === 'string' && originalHost.trim()) {
    if (originalHost.includes(',')) return null;
    host = originalHost.trim();
    protocol = (req.headers['x-forwarded-proto'] || 'https').toString().split(',')[0].trim().toLowerCase();
  } else {
    host = (typeof forwardedHost === 'string' && forwardedHost.trim()
      ? forwardedHost.split(',')[0].trim()
      : String(req.headers.host || '').trim());
    protocol = String(req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http'))
      .split(',')[0].trim().toLowerCase();
  }

  if (!host || /[\s/@\\]/.test(host) || !['http', 'https'].includes(protocol)) return null;
  try {
    return new URL(`${protocol}://${host}`).origin;
  } catch {
    return null;
  }
}

function requestIsSecure(req) {
  if (typeof req.headers['x-original-host'] === 'string' && req.headers['x-original-host'].trim()) return true;
  const protocol = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return protocol === 'https' || Boolean(req.socket.encrypted);
}

function assertSameOrigin(req) {
  const expected = publicRequestOrigin(req);
  const supplied = req.headers.origin;
  if (!expected || typeof supplied !== 'string') throw new HttpError(403, 'A solicitação não foi autorizada.');
  try {
    if (new URL(supplied).origin !== expected) throw new HttpError(403, 'A solicitação não foi autorizada.');
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(403, 'A solicitação não foi autorizada.');
  }
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cache-Control', 'no-store');
}

function sendJson(res, status, value, additionalHeaders = {}) {
  const body = Buffer.from(JSON.stringify(value));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...additionalHeaders,
  });
  res.end(body);
}

function sendError(res, error) {
  if (error instanceof HttpError) return sendJson(res, error.status, { error: error.message });
  if (error?.status && error.status >= 400 && error.status < 500) {
    return sendJson(res, error.status, { error: error.message });
  }
  if (error?.code === 'ER_DUP_ENTRY') return sendJson(res, 409, { error: 'Já existe uma categoria com esse nome.' });
  if (error?.code === 'ER_NO_REFERENCED_ROW_2') return sendJson(res, 400, { error: 'Escolha uma categoria que ainda exista.' });
  if (error?.code === 'ER_ROW_IS_REFERENCED_2') return sendJson(res, 409, { error: 'Não foi possível remover essa categoria.' });
  return sendJson(res, 500, { error: 'Não foi possível concluir agora. Tente novamente em instantes.' });
}

async function readJson(req) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.startsWith('application/json')) throw new HttpError(415, 'Envie os dados em formato JSON.');
  const contentLength = Number(req.headers['content-length'] || 0);
  if (contentLength > MAX_BODY_BYTES) throw new HttpError(413, 'A solicitação é muito grande.');

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'A solicitação é muito grande.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid JSON object');
    return value;
  } catch {
    throw new HttpError(400, 'Os dados enviados são inválidos.');
  }
}

function parseCookies(header) {
  const cookies = Object.create(null);
  for (const pair of String(header || '').split(';')) {
    const index = pair.indexOf('=');
    if (index < 1) continue;
    const name = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (name && value) cookies[name] = value;
  }
  return cookies;
}

async function currentAdminSession(req) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const [rows] = await pool.execute(
    'SELECT token_hash FROM admin_sessions WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP() LIMIT 1',
    [hash(token)],
  );
  return rows[0] || null;
}

async function requireAdmin(req) {
  const session = await currentAdminSession(req);
  if (!session) throw new HttpError(401, 'Sua sessão terminou. Digite a senha novamente.');
  return session;
}

function clientFingerprint(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const client = (typeof forwarded === 'string' && forwarded.trim()
    ? forwarded.split(',')[0].trim()
    : req.socket.remoteAddress || 'unknown').slice(0, 128);
  return hash(client || 'unknown');
}

async function derivePassword(value) {
  return scryptAsync(Buffer.from(value, 'utf8'), PASSWORD_SALT, 64, PASSWORD_DERIVE_OPTIONS);
}

let expectedPasswordHash;
async function verifyPassword(candidate) {
  const normalized = typeof candidate === 'string' && candidate.length <= 512 ? candidate : '';
  const submittedHash = await derivePassword(normalized);
  const validFormat = typeof candidate === 'string' && candidate.length > 0 && candidate.length <= 512;
  return validFormat && timingSafeEqual(expectedPasswordHash, submittedHash);
}

async function login(req, res) {
  assertSameOrigin(req);
  const body = await readJson(req);
  const connection = await pool.getConnection();
  let valid;

  try {
    await connection.beginTransaction();
    const clientHash = clientFingerprint(req);
    await connection.execute(
      `INSERT IGNORE INTO admin_login_attempts
       (client_hash, failed_count, blocked_until, last_attempt)
       VALUES (?, 0, NULL, UTC_TIMESTAMP())`,
      [clientHash],
    );
    const [rows] = await connection.execute(
      'SELECT failed_count, blocked_until, last_attempt FROM admin_login_attempts WHERE client_hash = ? FOR UPDATE',
      [clientHash],
    );
    const attempt = rows[0];
    const lastAttempt = new Date(attempt.last_attempt).getTime();
    let failures = Number(attempt.failed_count) || 0;
    if (Number.isFinite(lastAttempt) && Date.now() - lastAttempt > 24 * 60 * 60 * 1000) failures = 0;

    const blockedUntil = attempt.blocked_until ? new Date(attempt.blocked_until).getTime() : 0;
    if (Number.isFinite(blockedUntil) && blockedUntil > Date.now()) {
      await connection.commit();
      throw new HttpError(429, 'Muitas tentativas. Aguarde um pouco e tente novamente.');
    }

    valid = await verifyPassword(body.password);
    if (!valid) {
      failures += 1;
      const delaySeconds = failures < 5 ? 0 : Math.min(3600, 30 * (2 ** Math.floor((failures - 5) / 5)));
      const nextBlocked = delaySeconds ? new Date(Date.now() + delaySeconds * 1000) : null;
      await connection.execute(
        `UPDATE admin_login_attempts
         SET failed_count = ?, blocked_until = ?, last_attempt = UTC_TIMESTAMP()
         WHERE client_hash = ?`,
        [failures, nextBlocked, clientHash],
      );
      await connection.commit();
      throw new HttpError(401, 'Senha incorreta. Tente novamente.');
    }

    await connection.execute(
      `UPDATE admin_login_attempts SET failed_count = 0, blocked_until = NULL, last_attempt = UTC_TIMESTAMP()
       WHERE client_hash = ?`,
      [clientHash],
    );
    const token = randomBytes(32).toString('base64url');
    await connection.execute(
      'INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)',
      [hash(token), new Date(Date.now() + SESSION_TTL_MS)],
    );
    await connection.commit();

    const secure = requestIsSecure(req);
    const cookie = `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Max-Age=${SESSION_HOURS * 60 * 60}; SameSite=${secure ? 'None' : 'Lax'}${secure ? '; Secure' : ''}`;
    sendJson(res, 200, { authenticated: true, expiresIn: SESSION_HOURS * 60 * 60 }, { 'Set-Cookie': cookie });
  } catch (error) {
    if (connection.connection?.inTransaction) await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

function idFromPath(pathname, pattern) {
  const match = pathname.match(pattern);
  const id = match?.[1];
  if (!validId(id)) throw new HttpError(404, 'Este item não foi encontrado.');
  return id;
}

async function adminApi(req, res, url) {
  const { pathname } = url;
  if (req.method === 'GET' && pathname === '/api/admin/session') {
    const session = await currentAdminSession(req);
    return sendJson(res, 200, { authenticated: Boolean(session) });
  }
  if (req.method === 'POST' && pathname === '/api/admin/login') return login(req, res);

  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') assertSameOrigin(req);

  if (req.method === 'POST' && pathname === '/api/admin/logout') {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (token) await pool.execute('DELETE FROM admin_sessions WHERE token_hash = ?', [hash(token)]);
    return sendJson(res, 200, { authenticated: false }, {
      'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=${requestIsSecure(req) ? 'None; Secure' : 'Lax'}`,
    });
  }

  await requireAdmin(req);

  if (req.method === 'GET' && pathname === '/api/admin/menu') {
    const menu = await getMenu();
    return sendJson(res, 200, menu);
  }

  if (req.method === 'POST' && pathname === '/api/admin/categories') {
    const body = await readJson(req);
    const { id, name, slug } = requireCategoryName(body.name);
    const [existing] = await pool.execute('SELECT id FROM categories WHERE slug = ? LIMIT 1', [slug]);
    if (existing.length) throw new HttpError(409, 'Já existe uma categoria com esse nome.');
    const [last] = await pool.query('SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM categories');
    await pool.execute(
      `INSERT INTO categories (id, slug, name, description, icon, is_default, sort_order)
       VALUES (?, ?, ?, ?, '🍴', 0, ?)`,
      [id, slug, name, 'Produtos disponíveis nesta categoria.', Number(last[0].maxOrder) + 10],
    );
    return sendJson(res, 201, { id, slug, name, description: 'Produtos disponíveis nesta categoria.', icon: '🍴', isDefault: 0 });
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/admin/categories/')) {
    const id = idFromPath(pathname, /^\/api\/admin\/categories\/([^/]+)$/);
    const [rows] = await pool.execute('SELECT is_default FROM categories WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) throw new HttpError(404, 'Esta categoria não foi encontrada.');
    if (Number(rows[0].is_default) === 1) throw new HttpError(403, 'As categorias originais não podem ser removidas.');
    await pool.execute('DELETE FROM categories WHERE id = ?', [id]);
    return sendJson(res, 200, { deleted: true });
  }

  if (req.method === 'POST' && pathname === '/api/admin/products') {
    const body = await readJson(req);
    const product = parseProduct(body);
    const [categories] = await pool.execute('SELECT id FROM categories WHERE id = ? LIMIT 1', [product.categoryId]);
    if (!categories.length) throw new HttpError(400, 'Escolha uma categoria que ainda exista.');
    const id = randomBytes(16).toString('hex');
    const [last] = await pool.execute('SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM products WHERE category_id = ?', [product.categoryId]);
    await pool.execute(
      `INSERT INTO products (id, category_id, name, description, price_cents, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, product.categoryId, product.name, product.description, product.priceCents, Number(last[0].maxOrder) + 10],
    );
    return sendJson(res, 201, { id, ...product, price: product.priceCents / 100 });
  }

  if (req.method === 'PUT' && pathname.startsWith('/api/admin/products/')) {
    const id = idFromPath(pathname, /^\/api\/admin\/products\/([^/]+)$/);
    const product = parseProduct(await readJson(req));
    const [categories] = await pool.execute('SELECT id FROM categories WHERE id = ? LIMIT 1', [product.categoryId]);
    if (!categories.length) throw new HttpError(400, 'Escolha uma categoria que ainda exista.');
    const [result] = await pool.execute(
      `UPDATE products SET category_id = ?, name = ?, description = ?, price_cents = ? WHERE id = ?`,
      [product.categoryId, product.name, product.description, product.priceCents, id],
    );
    if (!result.affectedRows) throw new HttpError(404, 'Este produto não foi encontrado.');
    return sendJson(res, 200, { id, ...product, price: product.priceCents / 100 });
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/admin/products/')) {
    const id = idFromPath(pathname, /^\/api\/admin\/products\/([^/]+)$/);
    const [result] = await pool.execute('DELETE FROM products WHERE id = ?', [id]);
    if (!result.affectedRows) throw new HttpError(404, 'Este produto não foi encontrado.');
    return sendJson(res, 200, { deleted: true });
  }

  if (req.method === 'POST' && pathname === '/api/admin/restore') {
    const body = await readJson(req);
    if (body.confirm !== 'RESTAURAR_CARDAPIO_ORIGINAL') {
      throw new HttpError(400, 'Confirme a restauração do cardápio original.');
    }
    await withTransaction(restoreDefaultCatalog);
    return sendJson(res, 200, { restored: true });
  }

  throw new HttpError(404, 'Este recurso não foi encontrado.');
}

async function serveStatic(req, res, pathname) {
  const files = {
    '/': ['index.html', 'text/html; charset=utf-8', 'no-cache'],
    '/logo.png': ['logo.png', 'image/png', 'public, max-age=3600'],
    '/app.js': ['app.js', 'text/javascript; charset=utf-8', 'no-cache'],
    '/manus-routes.json': ['manus-routes.json', 'application/json; charset=utf-8', 'no-cache'],
  };
  const entry = files[pathname];
  if (!entry) throw new HttpError(404, 'Página não encontrada.');
  const [filename, type, cacheControl] = entry;
  const body = await fs.readFile(path.join(PROJECT_DIR, filename));
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': body.length,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

async function handleRequest(req, res) {
  setSecurityHeaders(res);
  try {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === '/_app/health' && (req.method === 'GET' || req.method === 'HEAD')) {
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/menu' && req.method === 'GET') {
      const menu = await getMenu();
      const publicMenu = {
        categories: menu.categories.map(({ id, slug, name, description, icon, sortOrder }) => ({ id, slug, name, description, icon, sortOrder })),
        products: menu.products.map(({ id, categoryId, name, description, priceCents, sortOrder }) => ({
          id, categoryId, name, description, priceCents: Number(priceCents), price: Number(priceCents) / 100, sortOrder,
        })),
      };
      return sendJson(res, 200, publicMenu, { 'Cache-Control': 'no-store' });
    }

    if (pathname.startsWith('/api/admin/')) return await adminApi(req, res, url);
    if ((req.method === 'GET' || req.method === 'HEAD') && !pathname.startsWith('/api/')) {
      return await serveStatic(req, res, pathname);
    }
    throw new HttpError(404, 'Este recurso não foi encontrado.');
  } catch (error) {
    return sendError(res, error);
  }
}

async function start() {
  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length > 512) throw new Error('Segredo FORMIGUINHAS_ADMIN_PASSWORD ausente ou inválido.');
  expectedPasswordHash = await derivePassword(ADMIN_PASSWORD);
  await initializeDatabase();

  if (process.argv.includes('--migrate')) {
    await closeDatabase();
    return;
  }

  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('PORT inválida.');
  const server = http.createServer((req, res) => { void handleRequest(req, res); });
  server.requestTimeout = 15000;
  server.headersTimeout = 20000;
  server.keepAliveTimeout = 5000;
  server.maxRequestsPerSocket = 1000;

  server.listen(port, '0.0.0.0');
  server.on('error', async () => {
    await closeDatabase().catch(() => {});
    process.exitCode = 1;
  });
  const shutdown = async () => {
    server.close(async () => {
      await closeDatabase().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

start().catch(async (error) => {
  const safeCode = typeof error?.code === 'string' ? error.code : 'startup_error';
  console.error(`Servidor não iniciado (${safeCode}).`);
  await closeDatabase().catch(() => {});
  process.exitCode = 1;
});
