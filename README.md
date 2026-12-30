# Validação do catálogo

`pnpm test` executa testes unitários de validação. Os testes HTTP em `e2e.test.js` criam e apagam registros; execute-os somente com `manus-webdev-test run --empty-db --server "node server.js" --health "/_app/health" --env "FORMIGUINHAS_ADMIN_PASSWORD=<senha descartável>" -- pnpm test:e2e`. Nunca execute esse teste no servidor Preview ou no banco gerenciado do projeto.
