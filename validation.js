'use strict';

const { randomUUID } = require('node:crypto');

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

function slugify(value) {
  return cleanText(value, 100)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function validId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(value);
}

function requireCategoryName(value) {
  const name = cleanText(value, 100);
  if (name.length < 2) throw Object.assign(new Error('Informe um nome de categoria com pelo menos 2 caracteres.'), { status: 400 });
  const slug = slugify(name);
  if (!slug) throw Object.assign(new Error('Use letras ou números no nome da categoria.'), { status: 400 });
  return { id: randomUUID(), name, slug };
}

function priceToCents(value) {
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw Object.assign(new Error('Informe um preço válido.'), { status: 400 });
  }
  const raw = String(value).trim().replace(',', '.');
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)) {
    throw Object.assign(new Error('Use um preço válido, por exemplo 12,50.'), { status: 400 });
  }
  const amount = Number(raw);
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > 100000000) {
    throw Object.assign(new Error('O preço está fora do limite permitido.'), { status: 400 });
  }
  return cents;
}

function parseProduct(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw Object.assign(new Error('Os dados do produto são inválidos.'), { status: 400 });
  }
  const name = cleanText(value.name, 120);
  const description = cleanText(value.description, 500);
  const categoryId = cleanText(value.categoryId, 64);
  if (name.length < 2) throw Object.assign(new Error('Informe o nome do produto.'), { status: 400 });
  if (!validId(categoryId)) throw Object.assign(new Error('Escolha uma categoria válida.'), { status: 400 });
  return { name, description, categoryId, priceCents: priceToCents(value.price) };
}

module.exports = { cleanText, slugify, validId, requireCategoryName, priceToCents, parseProduct };
