'use strict';

const DEFAULT_CATEGORIES = Object.freeze([
  {
    id: 'default-hotdogs',
    slug: 'hot-dogs',
    name: 'Hot Dogs',
    description: 'Pães de 20cm preparados na hora. Disponíveis a partir das 19h.',
    icon: '🌭',
    isDefault: 1,
    sortOrder: 10,
  },
  {
    id: 'default-bebidas',
    slug: 'bebidas',
    name: 'Bebidas',
    description: 'Opções geladas para acompanhar o pedido.',
    icon: '🥤',
    isDefault: 1,
    sortOrder: 20,
  },
  {
    id: 'default-doceria',
    slug: 'doceria',
    name: 'Doceria e Café',
    description: 'Bolos, doces artesanais e cafés. Consulte a disponibilidade do dia.',
    icon: '🍰',
    isDefault: 1,
    sortOrder: 30,
  },
]);

const DEFAULT_PRODUCTS = Object.freeze([
  {
    id: 'dog-coliseu', name: 'Dog Coliseu', categoryId: 'default-hotdogs',
    priceCents: 2200,
    description: 'Pão de 20cm, salsicha, carne, cheddar, geleia, farofa, bacon, maionese caseira, queijo coalho e batata palha.',
    sortOrder: 10,
  },
  {
    id: 'dog-classico', name: 'Dog Clássico', categoryId: 'default-hotdogs',
    priceCents: 1800,
    description: 'Pão de 20cm, carne, salsicha, maionese caseira, palha e queijo coalho ralado.',
    sortOrder: 20,
  },
  {
    id: 'dog-matafome', name: 'Dog Matafome', categoryId: 'default-hotdogs',
    priceCents: 2000,
    description: 'Pão de 20cm, carne, salsicha, cebola caramelizada, farofa de bacon, batata palha e queijo coalho.',
    sortOrder: 30,
  },
  {
    id: 'refri-lata', name: 'Refrigerante Lata', categoryId: 'default-bebidas',
    priceCents: 700,
    description: 'Lata 350ml gelada.',
    sortOrder: 10,
  },
  {
    id: 'refri-1l', name: 'Refrigerante 1L', categoryId: 'default-bebidas',
    priceCents: 1200,
    description: 'Garrafa 1 litro gelada.',
    sortOrder: 20,
  },
  {
    id: 'suco', name: 'Suco', categoryId: 'default-bebidas',
    priceCents: 700,
    description: 'Suco gelado.',
    sortOrder: 30,
  },
  {
    id: 'agua', name: 'Água', categoryId: 'default-bebidas',
    priceCents: 300,
    description: 'Água mineral 500ml.',
    sortOrder: 40,
  },
  {
    id: 'cafe-cappuccino', name: 'Café / Cappuccino', categoryId: 'default-doceria',
    priceCents: 800,
    description: 'Café coado ou cappuccino cremoso.',
    sortOrder: 10,
  },
  {
    id: 'bolo-fatia', name: 'Fatia de Bolo', categoryId: 'default-doceria',
    priceCents: 1000,
    description: 'Bolos caseiros e tortas do dia (consulte sabores).',
    sortOrder: 20,
  },
  {
    id: 'doces-cookies', name: 'Cookies / Donuts / Brownie', categoryId: 'default-doceria',
    priceCents: 900,
    description: 'Doces artesanais variados (consulte disponibilidade).',
    sortOrder: 30,
  },
]);

module.exports = { DEFAULT_CATEGORIES, DEFAULT_PRODUCTS };
