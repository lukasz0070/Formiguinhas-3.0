'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const baseUrl = process.env.MANUS_WEBDEV_TEST_BASE_URL;
const password = process.env.FORMIGUINHAS_ADMIN_PASSWORD;

async function request(path, { method = 'GET', body, cookie, origin = baseUrl } = {}) {
  const headers = { Origin: origin };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test('fluxo administrativo completo funciona no banco isolado', { timeout: 30000 }, async (t) => {
  if (!baseUrl || !password) return t.skip('Execute somente em manus-webdev-test com senha temporária.');

  const health = await fetch(`${baseUrl}/_app/health`);
  assert.equal(health.status, 200);

  const publicResponse = await fetch(`${baseUrl}/api/menu`);
  assert.equal(publicResponse.status, 200);
  const initialMenu = await publicResponse.json();
  assert.equal(initialMenu.categories.length, 3);
  assert.equal(initialMenu.products.length, 10);

  const unauthorized = await request('/api/admin/menu');
  assert.equal(unauthorized.status, 401);

  const badPassword = await request('/api/admin/login', {
    method: 'POST', body: { password: 'senha-incorreta-para-o-teste' },
  });
  assert.equal(badPassword.status, 401);

  const login = await request('/api/admin/login', { method: 'POST', body: { password } });
  assert.equal(login.status, 200);
  const cookies = login.headers.getSetCookie?.() || [login.headers.get('set-cookie')];
  const cookie = cookies[0]?.split(';')[0];
  assert.ok(cookie?.startsWith('formiguinhas_admin='));
  assert.match(cookies[0], /HttpOnly/i);

  const authenticated = await request('/api/admin/menu', { cookie });
  assert.equal(authenticated.status, 200);
  const defaults = await authenticated.json();

  const protectedCategory = await request('/api/admin/categories/default-hotdogs', { method: 'DELETE', cookie });
  assert.equal(protectedCategory.status, 403);

  const categoryResponse = await request('/api/admin/categories', {
    method: 'POST', cookie, body: { name: 'Categoria Temporária' },
  });
  assert.equal(categoryResponse.status, 201);
  const category = await categoryResponse.json();

  const productResponse = await request('/api/admin/products', {
    method: 'POST', cookie,
    body: { name: 'Produto de teste', description: 'Exclusivo do teste isolado', categoryId: category.id, price: '12,50' },
  });
  assert.equal(productResponse.status, 201);
  const product = await productResponse.json();
  assert.equal(product.priceCents, 1250);

  let updated = await request(`/api/admin/products/${product.id}`, {
    method: 'PUT', cookie,
    body: { name: 'Produto atualizado', description: 'Descrição revisada', categoryId: category.id, price: '13,00' },
  });
  assert.equal(updated.status, 200);

  const visibleMenu = await (await fetch(`${baseUrl}/api/menu`)).json();
  assert.ok(visibleMenu.categories.some((entry) => entry.id === category.id));
  assert.ok(visibleMenu.products.some((entry) => entry.id === product.id && entry.price === 13));

  const deletedProduct = await request(`/api/admin/products/${product.id}`, { method: 'DELETE', cookie });
  assert.equal(deletedProduct.status, 200);
  const deletedCategory = await request(`/api/admin/categories/${category.id}`, { method: 'DELETE', cookie });
  assert.equal(deletedCategory.status, 200);

  const noCsrf = await request('/api/admin/categories', {
    method: 'POST', cookie, origin: 'https://outro-site.example', body: { name: 'Bloqueada' },
  });
  assert.equal(noCsrf.status, 403);

  const restore = await request('/api/admin/restore', {
    method: 'POST', cookie, body: { confirm: 'RESTAURAR_CARDAPIO_ORIGINAL' },
  });
  assert.equal(restore.status, 200);
  const restoredMenu = await (await fetch(`${baseUrl}/api/menu`)).json();
  assert.equal(restoredMenu.categories.length, defaults.categories.length);
  assert.equal(restoredMenu.products.length, 10);

  const logout = await request('/api/admin/logout', { method: 'POST', cookie });
  assert.equal(logout.status, 200);
  const afterLogout = await request('/api/admin/menu', { cookie });
  assert.equal(afterLogout.status, 401);
});
