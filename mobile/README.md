# Ei — app (iOS / Android)

Expo SDK 58 + Expo Router. Usa o mesmo Supabase do site e as rotas de pagamento do Next.js (`/api/payments/*`), por isso as credenciais da AppyPay nunca ficam no app.

```bash
cd mobile
cp .env.example .env   # preencher a chave publicável e o URL do site
npm install
npx expo start
```

Telas: Início, Categorias/busca, Carrinho, Compras, Mais (conta, idioma PT/中文, vender), Produto, Checkout, Pagamento (Multicaixa Express / referência), Entrar/Criar conta, Painel da loja (vendas a preparar e repasses).

Regra de paridade: tudo o que existe no app existe no site desktop.

Builds (ainda não publicados): `npx eas-cli@latest build --profile preview` (APK interno) · `--profile production` para as lojas. Bundle/package: `ao.ei.marketplace` (confirmar antes de publicar).
