'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { DEFAULT_CATEGORIES, DEFAULT_PRODUCTS } = require('./catalog');

function buildConnectionOptions() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL não configurada.');

  const url = new URL(raw);
  const host = url.hostname;
  const localHost = ['localhost', '127.0.0.1', '::1'].includes(host.toLowerCase());
  const sslRaw = url.searchParams.get('ssl');
  const sslMode = (url.searchParams.get('ssl-mode') || '').toUpperCase();
  let ssl;

  if (sslMode === 'DISABLED' || sslRaw === 'false' || sslRaw === '0') {
    ssl = undefined;
  } else if (sslRaw) {
    try {
      const parsed = JSON.parse(sslRaw);
      ssl = parsed && typeof parsed === 'object'
        ? { ...parsed, rejectUnauthorized: true }
        : { rejectUnauthorized: true };
    } catch {
      ssl = { rejectUnauthorized: true };
    }
  } else if (!localHost) {
    ssl = { rejectUnauthorized: true };
  }

  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!database || !url.hostname || !url.username) throw new Error('DATABASE_URL inválida.');

  return {
    host,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    ssl,
    waitForConnections: true,
    connectionLimit: 8,
    maxIdle: 4,
    idleTimeout: 240000,
    queueLimit: 0,
    connectTimeout: 10000,
    timezone: 'Z',
    enableKeepAlive: true,
    multipleStatements: false,
    charset: 'utf8mb4',
  };
}

const pool = mysql.createPool(buildConnectionOptions());

function splitSqlStatements(sql) {
  return sql.split(';').map((statement) => statement.trim()).filter(Boolean);
}

async function applyMigrations() {
  await pool.execute(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(128) NOT NULL PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  const directory = path.join(__dirname, 'migrations');
  const files = (await fs.readdir(directory)).filter((file) => /^\d+_.+\.sql$/.test(file)).sort();

  for (const file of files) {
    const version = file.replace(/\.sql$/, '');
    const [rows] = await pool.execute('SELECT version FROM schema_migrations WHERE version = ?', [version]);
    if (rows.length) continue;

    const sql = await fs.readFile(path.join(directory, file), 'utf8');
    for (const statement of splitSqlStatements(sql)) await pool.query(statement);
    await pool.execute('INSERT INTO schema_migrations (version) VALUES (?)', [version]);
  }
}

async function insertDefaultCatalog(connection) {
  for (const category of DEFAULT_CATEGORIES) {
    await connection.execute(
      `INSERT IGNORE INTO categories
       (id, slug, name, description, icon, is_default, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [category.id, category.slug, category.name, category.description, category.icon, category.isDefault, category.sortOrder],
    );
  }

  for (const product of DEFAULT_PRODUCTS) {
    await connection.execute(
      `INSERT IGNORE INTO products
       (id, category_id, name, description, price_cents, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [product.id, product.categoryId, product.name, product.description, product.priceCents, product.sortOrder],
    );
  }
}

async function seedCatalogOnce() {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      "INSERT IGNORE INTO app_meta (meta_key, meta_value) VALUES ('menu_seed_version', NULL)",
    );
    const [rows] = await connection.execute(
      "SELECT meta_value FROM app_meta WHERE meta_key = 'menu_seed_version' FOR UPDATE",
    );
    if (!rows[0]?.meta_value) {
      await insertDefaultCatalog(connection);
      await connection.execute(
        "UPDATE app_meta SET meta_value = '1', updated_at = UTC_TIMESTAMP() WHERE meta_key = 'menu_seed_version'",
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function initializeDatabase() {
  await applyMigrations();
  await seedCatalogOnce();
}

async function getMenu(connection = pool) {
  const [categories] = await connection.query(
    `SELECT id, slug, name, description, icon, is_default AS isDefault, sort_order AS sortOrder
     FROM categories ORDER BY sort_order, name`,
  );
  const [products] = await connection.query(
    `SELECT id, category_id AS categoryId, name, description,
            price_cents AS priceCents, sort_order AS sortOrder
     FROM products ORDER BY category_id, sort_order, name`,
  );
  return { categories, products };
}

async function withTransaction(operation) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function restoreDefaultCatalog(connection) {
  await connection.query('DELETE FROM categories');
  await insertDefaultCatalog(connection);
  await connection.execute(
    "UPDATE app_meta SET meta_value = '1', updated_at = UTC_TIMESTAMP() WHERE meta_key = 'menu_seed_version'",
  );
}

async function closeDatabase() {
  await pool.end();
}

module.exports = {
  pool,
  initializeDatabase,
  getMenu,
  withTransaction,
  restoreDefaultCatalog,
  closeDatabase,
};
