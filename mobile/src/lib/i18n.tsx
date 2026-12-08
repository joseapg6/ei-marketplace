import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const pt = {
  imageSearch: { title: 'Busca por imagem', camera: 'Tirar foto', gallery: 'Escolher da galeria', intro: 'Fotografe o produto ou escolha uma imagem. Mostramos produtos iguais ou parecidos.', denied: 'Sem permissão para usar a câmara ou as fotos.' },
  tabs: { home: 'Início', cats: 'Categorias', cart: 'Carrinho', orders: 'Compras', more: 'Mais' },
  home: { search: 'Buscar no Ei', address: 'Enviar para Luanda', promo: 'Primeira compra com até 40% OFF', icons: ['Ofertas', 'Cupons', 'Lojas', 'Cidade da China', 'Fábricas', 'Mercado'], flash: 'OFERTAS RELÂMPAGO', best: 'MAIS VENDIDO', empty: 'Ainda não há produtos publicados.', addCart: 'Adicionar ao carrinho' },
  ship: { moto: 'Entrega de moto', car: 'Entrega de carro', rule: 'Moto Kz 7.000 · carro Kz 30.000 · grátis acima de Kz 300.000' },
  product: { qty: 'Quantidade', buy: 'Comprar agora', add: 'Adicionar ao carrinho', added: 'Adicionado ao carrinho', desc: 'Descrição', store: 'Vendedor verificado', loginFirst: 'Entre na sua conta para comprar.' },
  cart: { title: 'Carrinho', empty: 'O seu carrinho está vazio.', products: 'Produtos', ship: 'Entrega', shipCalc: 'Calculada no checkout', go: 'Continuar a compra', remove: 'Excluir' },
  checkout: { title: 'Finalizar compra', address: 'Endereço de entrega', province: 'Província', municipality: 'Município', street: 'Bairro, rua e número', landmark: 'Ponto de referência', recipient: 'Quem recebe', delivery: 'Forma de entrega', moto: 'Entrega de moto', car: 'Entrega de carro', pickup: 'Retirar na loja', motoBlocked: 'Indisponível: há artigos de grande volume', pickupBlocked: 'Só para compras de uma loja', payment: 'Pagamento', gpo: 'Multicaixa Express', gpoD: 'Pedido enviado para o seu telemóvel', ref: 'Referência', refD: 'ATM, Multicaixa Express ou banco', phone: 'Número do Multicaixa Express', free: 'Grátis', total: 'Total', pay: 'Pagar', secure: 'Um único pagamento ao Ei, processado pela AppyPay.',
    errors: { bulky_requires_car: 'Há artigos de grande volume: escolha entrega de carro.', address_incomplete: 'Preencha o endereço de entrega.', invalid_phone: 'Número inválido. Use 9 dígitos, começando por 9.', pickup_single_store_only: 'Retirar na loja só com produtos de uma loja.', cart_empty: 'O seu carrinho está vazio.', item_unavailable: 'Um produto já não está disponível.', generic: 'Não foi possível criar o pedido.' } },
  payment: { title: 'Pagamento do pedido', gpoWait: 'Confirme no Multicaixa Express', gpoD: 'Enviámos o pedido de pagamento para o seu telemóvel. Aprove na app em até 60 segundos.', resend: 'Reenviar pedido', refTitle: 'Pague com esta referência', entity: 'Entidade', reference: 'Referência', amount: 'Montante', due: 'Pagar até', refHelp: 'No Multicaixa Express e no banco, a referência fica disponível 5 minutos depois de gerada.', copy: 'Copiar referência', copied: 'Copiado', paid: 'Pagamento confirmado!', paidD: 'A loja já está a preparar o seu pedido.', failed: 'O pagamento não foi concluído.', retry: 'Tentar novamente', expired: 'O prazo terminou e o pedido foi cancelado.', checking: 'A aguardar confirmação da AppyPay…', orders: 'Ver as minhas compras' },
  orders: { title: 'As minhas compras', empty: 'Ainda não fez compras.', total: 'Total', pay: 'Pagar', see: 'Ver pagamento', status: { pending_payment: 'A aguardar pagamento', paid: 'Pago · em preparação', delivered: 'Entregue', cancelled: 'Cancelado', expired: 'Expirado', refunded: 'Reembolsado' } as Record<string, string> },
  more: { hello: 'Olá', guest: 'Entre na sua conta', login: 'Entrar', logout: 'Sair', shopping: 'Compras', myOrders: 'As minhas compras', sell: 'Vender no Ei', openStore: 'Abrir a minha loja (inscrição grátis)', panel: 'Painel da loja', language: 'Idioma', help: 'Ajuda' },
  auth: { title: 'Entrar no Ei', email: 'E-mail', password: 'Senha', login: 'Entrar', signup: 'Criar conta', name: 'Nome completo', toSignup: 'Não tem conta? Crie agora', toLogin: 'Já tem conta? Entre', error: 'E-mail ou senha inválidos.', check: 'Confirme o e-mail que enviámos para ativar a conta.' },
  seller: { title: 'Painel da loja', prep: 'Vendas a preparar', prepNote: 'Prepare só pedidos pagos. Quando estiver pronto, marque-o: o motoqueiro Ei vem recolher.', markReady: 'Pronto para recolha', net: 'Você recebe', payouts: 'Repasses', toReceive: 'A receber', received: 'Já transferido', empty: 'Ainda não tem vendas pagas.', noStore: 'Ainda não tem loja. Abra a sua loja no site Ei (inscrição grátis).', status: { paid: 'Pago · preparar', ready: 'Aguarda motoqueiro', collected: 'Recolhido', delivered: 'Entregue', cancelled: 'Cancelado' } as Record<string, string> },
};

type Dict = typeof pt;

const zh: Dict = {
  imageSearch: { title: '以图搜物', camera: '拍照', gallery: '从相册选择', intro: '拍摄商品或选择图片，我们为您找到相同或相似的商品。', denied: '没有使用相机或相册的权限。' },
  tabs: { home: '首页', cats: '分类', cart: '购物车', orders: '订单', more: '更多' },
  home: { search: '在 Ei 搜索', address: '配送至罗安达', promo: '首单最高立减 40%', icons: ['优惠', '优惠券', '店铺', '中国城', '工厂', '超市'], flash: '限时秒杀', best: '热销', empty: '暂无已发布商品。', addCart: '加入购物车' },
  ship: { moto: '摩托配送', car: '汽车配送', rule: '摩托 Kz 7.000 · 汽车 Kz 30.000 · 满 Kz 300.000 免运费' },
  product: { qty: '数量', buy: '立即购买', add: '加入购物车', added: '已加入购物车', desc: '商品描述', store: '认证卖家', loginFirst: '请先登录再购买。' },
  cart: { title: '购物车', empty: '购物车是空的。', products: '商品', ship: '配送', shipCalc: '结算时计算', go: '去结算', remove: '删除' },
  checkout: { title: '确认订单', address: '收货地址', province: '省份', municipality: '市', street: '街区、街道和门牌', landmark: '参考地标', recipient: '收货人', delivery: '配送方式', moto: '摩托配送', car: '汽车配送', pickup: '到店自提', motoBlocked: '不可用：含大件商品', pickupBlocked: '仅限单一店铺订单', payment: '支付', gpo: 'Multicaixa Express', gpoD: '付款请求将发送到您的手机', ref: '参考号', refD: 'ATM、Multicaixa Express 或网银', phone: 'Multicaixa Express 手机号', free: '免费', total: '合计', pay: '支付', secure: '只需向 Ei 支付一次，由 AppyPay 处理。',
    errors: { bulky_requires_car: '订单含大件商品：请选择汽车配送。', address_incomplete: '请填写收货地址。', invalid_phone: '号码无效。请输入以 9 开头的 9 位数字。', pickup_single_store_only: '仅单一店铺的订单可到店自提。', cart_empty: '购物车是空的。', item_unavailable: '有商品已不可售。', generic: '无法创建订单。' } },
  payment: { title: '订单付款', gpoWait: '请在 Multicaixa Express 中确认', gpoD: '付款请求已发送到您的手机，请在 60 秒内在 App 中确认。', resend: '重新发送', refTitle: '请使用以下参考号付款', entity: '实体号', reference: '参考号', amount: '金额', due: '付款截止', refHelp: '在 Multicaixa Express 和网银中，参考号生成 5 分钟后可用。', copy: '复制参考号', copied: '已复制', paid: '付款成功！', paidD: '店铺正在为您备货。', failed: '付款未完成。', retry: '重试', expired: '付款已超时，订单已取消。', checking: '正在等待 AppyPay 确认…', orders: '查看我的订单' },
  orders: { title: '我的订单', empty: '您还没有订单。', total: '合计', pay: '去付款', see: '查看付款', status: { pending_payment: '待付款', paid: '已付款 · 备货中', delivered: '已送达', cancelled: '已取消', expired: '已过期', refunded: '已退款' } },
  more: { hello: '你好', guest: '登录您的账户', login: '登录', logout: '退出', shopping: '购物', myOrders: '我的订单', sell: '在 Ei 开店', openStore: '开店（免费入驻）', panel: '店铺后台', language: '语言', help: '帮助' },
  auth: { title: '登录 Ei', email: '邮箱', password: '密码', login: '登录', signup: '注册', name: '姓名', toSignup: '没有账户？立即注册', toLogin: '已有账户？登录', error: '邮箱或密码错误。', check: '请查收确认邮件以激活账户。' },
  seller: { title: '店铺后台', prep: '待备货订单', prepNote: '只需准备已付款订单。备好后请标记，Ei 骑手将上门取货。', markReady: '标记为待取货', net: '您实收', payouts: '结算', toReceive: '待结算', received: '已转账', empty: '暂无已付款订单。', noStore: '您还没有店铺。请在 Ei 网站免费开店。', status: { paid: '已付款 · 待备货', ready: '等待骑手', collected: '已取货', delivered: '已送达', cancelled: '已取消' } },
};

export type Lang = 'pt' | 'zh';
const DICTS: Record<Lang, Dict> = { pt, zh };
const Ctx = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void }>({ lang: 'pt', t: pt, setLang: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getLocales()[0]?.languageCode === 'zh' ? 'zh' : 'pt');
  useEffect(() => { AsyncStorage.getItem('lang').then((v) => { if (v === 'pt' || v === 'zh') setLangState(v); }).catch(() => {}); }, []);
  const value = useMemo(() => ({ lang, t: DICTS[lang], setLang: (l: Lang) => { setLangState(l); AsyncStorage.setItem('lang', l).catch(() => {}); } }), [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
