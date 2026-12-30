'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { slugify, validId, requireCategoryName, priceToCents, parseProduct } = require('../server/validation');

test('normaliza nomes de categorias com acentos para identificadores estáveis', () => {
  assert.equal(slugify('Doceria e Café'), 'doceria-e-cafe');
  assert.equal(requireCategoryName('Porções').slug, 'porcoes');
});

test('rejeita nomes vazios e identificadores fora do formato', () => {
  assert.throws(() => requireCategoryName(' '), { status: 400 });
  assert.equal(validId('../admin'), false);
  assert.equal(validId('categoria-1'), true);
});

test('interpreta preços com vírgula e centavos sem aceitar formato ambíguo', () => {
  assert.equal(priceToCents('12,50'), 1250);
  assert.equal(priceToCents(7), 700);
  assert.throws(() => priceToCents('1.250,00'), { status: 400 });
  assert.throws(() => priceToCents('-1'), { status: 400 });
});

test('valida campos de produtos e limita seus comprimentos', () => {
  assert.deepEqual(parseProduct({
    name: 'Suco', description: 'Suco gelado', categoryId: 'default-bebidas', price: '7,00',
  }), {
    name: 'Suco', description: 'Suco gelado', categoryId: 'default-bebidas', priceCents: 700,
  });
  assert.throws(() => parseProduct({ name: '', categoryId: 'default-bebidas', price: 7 }), { status: 400 });
});
