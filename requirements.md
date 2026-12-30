# Requisitos do produto — Formiguinhas Bistrô e Doceria

## Objetivo
Manter o site responsivo do bistrô, com cardápio público simples para clientes e uma área administrativa protegida por senha compartilhada para a pessoa responsável gerenciar o cardápio sem precisar de uma conta Manus.

## Requisitos funcionais
- Preservar as seções, o conteúdo de cardápio disponível no código de origem, as categorias, o carrinho e o fluxo de envio do pedido pelo WhatsApp.
- Exibir a imagem original da logo fornecida pelo usuário nos pontos de marca do site; não redesenhar nem substituir a logo por SVG/texto.
- Os links para WhatsApp devem abrir uma conversa para o número informado pelo usuário: **(99) 8524-6300**, normalizado para o link internacional `+55 99 8524-6300` (somente dígitos na URL). Usar esse mesmo número em botões, rodapé e checkout.
- Os links para Instagram devem abrir o perfil oficial informado: `https://www.instagram.com/formiguinhasbistrodoceria/`.
- Apresentar a localização usando Google Maps. Reaproveitar o endereço já presente no código-base: Av. Tancredo Neves, próximo ao semáforo e Posto Campos, Presidente Dutra–MA. Não inventar coordenadas nem endereço mais preciso.
- Manter o layout utilizável em celular e desktop.
- Fazer elementos de rolagem reaparecerem ao entrar na tela durante rolagens em ambas as direções.
- Tornar as transições visuais mais suaves e evitar trabalho de layout desnecessário durante o scroll.
- Fazer a alternância entre modo claro e escuro ter uma transição visual suave, com alternativa consistente para navegadores sem View Transitions.
- Ao adicionar um item ao carrinho, exibir um aviso curto, animado e acessível; repetir a animação se novos itens forem adicionados enquanto o aviso está visível.
- Respeitar `prefers-reduced-motion`, reduzindo ou desativando animações para quem indicar essa preferência no dispositivo.
- Usar a logo original mais recente enviada pelo usuário em todos os pontos de marca, substituindo a cópia anterior sem recriá-la.
- Adicionar um painel administrativo de uso simples, aberto por botão visível e protegido por uma senha única configurada fora do código-fonte. Não usar credencial padrão como `admin123`.
- Permitir criar e remover categorias personalizadas; manter as categorias padrão Hot Dogs, Bebidas e Doceria protegidas.
- Permitir criar, editar e remover produtos em categorias disponíveis, com nome, descrição e preço.
- Fazer com que novos títulos de seção e links de navegação das categorias sejam gerados dinamicamente e abram as seções corretas.
- Persistir categorias e produtos em banco compartilhado, para que as alterações do painel se reflitam no cardápio de todos os visitantes e não apenas no navegador do administrador.
- Preservar os produtos iniciais como dados de início e oferecer ação para restaurar categorias e produtos originais, com confirmação explícita no painel e sem sobrescrever edições no início de cada sessão.
- Exigir sessão autenticada no servidor para toda operação administrativa e aplicar proteção básica contra tentativas repetidas de senha e requisições forjadas.

## Limites e premissas
- Não inventar novos itens ou preços do cardápio; preservar o conteúdo amostral que já existe no código compartilhado.
- O mapa é uma busca incorporada por endereço, sem chave/API e sem alegar que o ponto exato foi verificado.
- A senha administrativa é recebida por entrada protegida e configurada no ambiente; não deve ser impressa, commitada, devolvida por API ou pedida no chat.
- Não publicar o site sem pedido explícito; salvar uma versão/checkpoint do trabalho.
