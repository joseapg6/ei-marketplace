# Ei — marketplace (PT / 中文, Kwanza)

Next.js 15 (App Router) + Supabase. Interface em português e chinês, preços em Kwanza (AOA).

## Funcionalidades (MVP)
- **Comprador:** home com ofertas e categorias, busca com filtros (frete grátis, condição, ordenação, categoria), página de produto, carrinho, perguntas ao vendedor.
- **Contas:** cadastro e login por e-mail (Supabase Auth), perfil criado automaticamente.
- **Vendedor:** cadastro da loja com dados de Angola (particular, empresário em nome individual ou empresa; NIF obrigatório; 21 províncias da Lei 14/24; banco e IBAN), anexo de documentos (bucket privado) e **envio para análise**. Só lojas **aprovadas** publicam anúncios; antes disso, os anúncios ficam como rascunho.
- **Admin:** `/pt/admin/vendedores` lista lojas em análise com dados e documentos (links temporários) para aprovar ou recusar com observações.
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

## Aprovação de lojas
Estados: `draft` → `pending_review` → `active` | `rejected` (→ reenvio). Regras garantidas no banco (triggers + RLS):
- o vendedor não consegue se autoaprovar nem mudar `verified`;
- só envia para análise com NIF válido e todos os documentos obrigatórios do seu tipo;
- produto só fica `active` se a loja estiver aprovada; o catálogo público só mostra lojas aprovadas;
- documentos ficam no bucket privado `seller-documents` (só o dono e admins leem).

| Tipo | Documentos obrigatórios |
|---|---|
| Particular | BI, comprovativo de NIF, comprovativo de IBAN |
| Empresário em nome individual | BI, comprovativo de NIF, certidão do registo comercial, comprovativo de IBAN |
| Empresa | Comprovativo de NIF, certidão do registo comercial, alvará/licença comercial, BI do representante, comprovativo de IBAN |

**Tornar alguém admin** (SQL Editor do Supabase):
```sql
insert into public.admins (user_id) select id from auth.users where email = 'seu-email@exemplo.com';
```

## Pendências conhecidas
- Checkout e criação de pedidos (RPC transacional com validação de estoque e preço) e integração de pagamento (Multicaixa / referência).
- Painel do vendedor: responder perguntas, editar anúncio, métricas.
- Lista oficial dos 326 municípios (hoje o município é texto livre) e envio de e-mail ao vendedor quando a análise termina.
- Imagens atuais de demonstração são ilustrações próprias em `public/img/`.

## Pedidos, pagamentos e repasses (ADR-001)

Modelo: comissão por venda, inscrição grátis. O cliente paga **uma vez ao Ei** (AppyPay); o Ei fica com a comissão e o frete e repassa o resto a cada loja depois de o motoqueiro Ei recolher o pedido.

| Tabela | Função |
|---|---|
| `platform_settings` | comissão padrão (10%, exemplo), taxa de inscrição (0), frete moto/carro, entrega grátis a partir de Kz 300.000, prazo de pagamento |
| `orders` / `order_items` | pedido do cliente (número `EI-10001`), subtotal + frete = total |
| `order_sellers` | sub-pedido por loja: comissão, valor líquido, estado (pago → pronto → recolhido → entregue) |
| `payments` / `payment_events` | cobranças AppyPay (GPO / referência) e log idempotente do webhook |
| `payouts` / `ledger_entries` | repasses às lojas (IBAN congelado) e razão contabilístico |

Fluxo:
1. `rpc('create_order')` cria o pedido a partir do carrinho, valida stock e preços, calcula frete e comissão e reserva o stock.
2. `POST /api/payments/start` cria a cobrança na AppyPay (GPO assíncrono, referência síncrona).
3. A AppyPay chama `POST /api/webhooks/appypay?token=…`; a cobrança é relida na AppyPay e `payment_succeeded` marca o pedido pago e lança o razão.
4. A loja marca **pronto** (`/vender/vendas`); a operação marca **recolhido/entregue** (`/admin/pedidos`).
5. `/admin/repasses` gera os repasses dos pedidos recolhidos e regista a referência da transferência.
6. `pg_cron` expira pedidos não pagos a cada 10 min e devolve o stock.

App móvel: usa as mesmas RPCs e as rotas `/api/payments/*` com `Authorization: Bearer <jwt>`.

Por confirmar com a AppyPay: endpoint `GET /charges/{id}` usado para validar o webhook, split/sub-merchants e prazos de liquidação.

## Deploy

Hospedado na Vercel (projeto `ei-marketplace`); cada push no `main` publica em produção. Variáveis secretas (`SUPABASE_SERVICE_ROLE_KEY`, `APPYPAY_*`) ficam só nas Environment Variables da Vercel.
