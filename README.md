# Ei — marketplace (PT / 中文, Kwanza)

Next.js 15 (App Router) + Supabase. Interface em português e chinês, preços em Kwanza (AOA).

## Funcionalidades (MVP)
- **Comprador:** home com ofertas e categorias, busca com filtros (frete grátis, condição, ordenação, categoria), página de produto, carrinho, perguntas ao vendedor.
- **Contas:** cadastro e login por e-mail (Supabase Auth), perfil criado automaticamente.
- **Vendedor:** cadastro da loja (particular/empresa, NIF, província, IBAN), anunciar produto com fotos (Supabase Storage), painel "Meus anúncios" com pausar/ativar.
- **i18n:** rotas `/pt` e `/zh` (next-intl). Títulos e descrições dos produtos têm campos PT e ZH.

## Rodar localmente
```bash
cp .env.example .env.local   # preencha a URL e a publishable key do Supabase
npm install
npm run dev                  # http://localhost:3000/pt
```

## Banco de dados
As migrações estão em `supabase/migrations/` e **já foram aplicadas** no projeto Supabase `niela2-teste` (schema `public`).
O app existente no schema `niela` não foi alterado.

| Tabela | Uso | RLS |
|---|---|---|
| `profiles` | dados do usuário (nome, telefone, idioma) | só o próprio usuário |
| `sellers` | loja (nome, província, estado) | leitura pública; escrita do dono |
| `seller_private` | NIF, contato, IBAN | só o dono da loja |
| `categories` | categorias PT/ZH | leitura pública |
| `products` / `product_images` | anúncios e fotos | ativos são públicos; rascunhos/pausados só o dono |
| `cart_items` | carrinho | só o próprio usuário |
| `orders` / `order_items` | pedidos | comprador e vendedor envolvidos (criação via servidor — pendente) |
| `questions` | perguntas e respostas | leitura pública; pergunta autenticada; resposta do vendedor |

Fotos ficam no bucket público `product-images`, em `<user_id>/<product_id>/…` (a policy só deixa o dono gravar na própria pasta).

## Pendências conhecidas
- Checkout e criação de pedidos (RPC transacional com validação de estoque e preço) e integração de pagamento (Multicaixa / referência).
- Painel do vendedor: responder perguntas, editar anúncio, métricas.
- Moderação/aprovação de vendedores (`sellers.status`).
- Imagens atuais de demonstração são ilustrações próprias em `public/img/`.
