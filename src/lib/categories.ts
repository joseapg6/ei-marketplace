// Category photos: real product photos from Unsplash (free Unsplash License), cropped square by the Unsplash CDN.
const PHOTO = (id: string) => `https://images.unsplash.com/photo-${id}?w=320&h=320&fit=crop&auto=format&q=70`;

export const CATEGORY_ICONS: Record<string, string> = {
  carros: PHOTO('1630332661797-9abe164a7141'),
  celulares: PHOTO('1692729928780-dc35089aaaa1'),
  eletrodomesticos: PHOTO('1626806787461-102c1bfaaea1'),
  ferramentas: PHOTO('1572981779307-38b8cabb2407'),
  'acessorios-veiculos': PHOTO('1444947295498-07f60c19a4ff'),
  moda: PHOTO('1600185365926-3a2ce3cdb9eb'),
  esportes: PHOTO('1638536532686-d610adfc8e5c'),
  beleza: PHOTO('1760920250029-36af9369a0bb'),
  casa: PHOTO('1567538096630-e0c55bd6374c'),
  informatica: PHOTO('1611186871348-b1ce696e52c9'),
  imoveis: PHOTO('1580587771525-78b9dba3b914'),
  audio: PHOTO('1505740420928-5e560c06d30e'),
  agro: PHOTO('1594771804886-a933bb2d609b'),
  'arte-papelaria': PHOTO('1513542789411-b6a5d4f31634'),
  construcao: PHOTO('1662309376159-b95fb193d96b'),
  games: PHOTO('1774103249154-32adc0bf71a7'),
  alimentos: PHOTO('1760445530338-d5cb6c5b2e74'),
  bebes: PHOTO('1714392512700-4cab9e51710b'),
  cameras: PHOTO('1563552744114-78ff178ac8de'),
  industria: PHOTO('1716191299980-a6e8827ba10b'),
  antiguidades: PHOTO('1509048191080-d2984bad6ae5'),
  brinquedos: PHOTO('1562040506-a9b32cb51b94'),
  festas: PHOTO('1757381133477-306ae6ccc640'),
  ingressos: PHOTO('1563841930606-67e2bce48b78'),
  instrumentos: PHOTO('1778154904340-1e99b32d0ac7'),
  'musica-filmes': PHOTO('1602848597941-0d3d3a2c1241'),
  servicos: PHOTO('1765518440022-10242cc86895'),
  'joias-relogios': PHOTO('1620625515032-6ed0c1790c75'),
  pet: PHOTO('1591946559594-8c6d3b7391eb'),
  televisores: PHOTO('1567690187548-f07b1d7bf5a9'),
  livros: PHOTO('1550399105-c4db5fb85c18'),
  saude: PHOTO('1655913197692-012897652d13'),
  mais: PHOTO('1760565030243-c92ed557e8da'),
};

/** Home carousel: 3 pages × 12 cards, same order as the reference layout ("mais" opens the full list). */
export const CAROUSEL_PAGES: string[][] = [
  ['carros', 'celulares', 'eletrodomesticos', 'ferramentas', 'acessorios-veiculos', 'moda', 'esportes', 'beleza', 'casa', 'informatica', 'imoveis', 'audio'],
  ['agro', 'arte-papelaria', 'construcao', 'games', 'alimentos', 'bebes', 'cameras', 'industria', 'antiguidades', 'brinquedos', 'festas', 'ingressos'],
  ['games', 'instrumentos', 'musica-filmes', 'servicos', 'industria', 'joias-relogios', 'pet', 'televisores', 'ingressos', 'livros', 'saude', 'mais'],
];
