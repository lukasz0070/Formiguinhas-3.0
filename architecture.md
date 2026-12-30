# Arquitetura e direção visual

## Base técnica
Aplicação web leve com interface vanilla e servidor Node.js que serve o site e uma API JSON. `mysql2` conecta ao banco MySQL gerenciado do projeto. Persistir categorias, produtos, sessões administrativas e controles de tentativas no banco compartilhado. Criar migração/repositório idempotente que insere os dados iniciais uma única vez e preserva personalizações após reinícios. O código da API valida sessão em cada solicitação de escrita/leitura administrativa. A senha única do painel é entregue como segredo `FORMIGUINHAS_ADMIN_PASSWORD` e nunca armazenada em arquivos do projeto. `logo.png` será substituída pela imagem original mais recente enviada. `manus-routes.json` descreverá `/` e, se aplicável, `/admin`.

## Autenticação administrativa
Vitrine pública sem login; painel em rota/diálogo próprio com campo de senha simples. Validar senha no servidor usando derivação de chave resistente a força bruta e comparação em tempo constante; registrar tentativas em janela com bloqueio progressivo compartilhado pelo banco. Após autenticação, emitir cookie opaco `HttpOnly; Secure; SameSite=None` em HTTPS e guardar apenas o hash do token com expiração no banco; verificar origem nas rotas mutáveis. Não oferecer conta Manus nem senha predefinida. Não ecoar senha, sessão, DSN ou cabeçalhos de autenticação em logs.

## Dados do cardápio
Tabelas gerenciadas para categorias, produtos, sessão administrativa e limitação de tentativas. IDs de categoria estáveis, títulos normalizados e itens com preço armazenado em unidade monetária inteira de centavos. As categorias padrão têm proteção contra remoção; CRUD administrativo transacional mantém consistência de produtos/menus. Restaurar padrões requer confirmação no painel.

## Identidade e layout
- **Movimento visual:** bistrô artesanal de inspiração clássica, com acabamento editorial de cafeteria.
- **Princípios:** preservar a identidade já escolhida; destacar a marca e as chamadas práticas; manter leitura clara em telas pequenas; limitar efeitos para priorizar desempenho.
- **Paleta:** fundo escuro e superfícies em café para contraste com a tipografia marfim; dourado/caramelo como cor de destaque que remete à logo e à confeitaria.
- **Layout:** navegação lateral em desktop, navegação compacta em telas menores, capa de marca e seções de cardápio, localização e contato.
- **Motivos da marca:** moldura dourada e superfícies de café; a própria imagem fornecida da logo, sem redesenho.
- **Interações:** ações de pedido e redes sociais claramente reconhecíveis; carrinho e navegação preservados; gerenciamento do menu acessível para o proprietário por fluxo curto com senha.
- **Animação:** transições suaves sobretudo por `transform` e `opacity`; revelar seções reversivelmente durante a rolagem; alternar temas com revelação circular suave e fallback de transição de cores; apresentar feedback do carrinho em um toast legível, acessível e reanimável; reduzir efeitos para `prefers-reduced-motion`.
- **Tipografia:** preservar Playfair Display para títulos e Poppins para interface/corpo.
- **Essência da marca:** bistrô e doceria de bairro com atendimento acessível para quem quer pedir ou conhecer o cardápio; acolhedora, artesanal e elegante.
- **Voz:** CTAs diretos em português brasileiro; exemplos: “Ver cardápio” e “Abrir conversa no WhatsApp”.
- **Logo/wordmark:** usar a imagem fornecida da logo em sua forma original; texto do nome da casa pode continuar ao lado/em títulos sem substituir a imagem.
- **Cor de assinatura:** dourado/caramelo da marca.

## Links e mapa
Normalizar o telefone digitado pelo usuário, (99) 8524-6300, para a URL `https://wa.me/559985246300` e manter o perfil oficial do Instagram. Usar Google Maps via URL de busca e iframe de mapa baseado no endereço já registrado pelo código compartilhado: Av. Tancredo Neves, próximo ao semáforo e Posto Campos, Presidente Dutra–MA. Sem coordenadas presumidas.
