// Category icons: Microsoft Fluent Emoji 3D (MIT licence), served by jsDelivr.
const ICON = (name: string) =>
  `https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/${encodeURIComponent(name)}/3D/${name.toLowerCase().replace(/ /g, '_')}_3d.png`;

export const CATEGORY_ICONS: Record<string, string> = {
  carros: ICON('Automobile'),
  celulares: ICON('Mobile phone'),
  eletrodomesticos: ICON('Teapot'),
  ferramentas: ICON('Toolbox'),
  'acessorios-veiculos': ICON('Wheel'),
  moda: ICON('Dress'),
  esportes: ICON('Soccer ball'),
  beleza: ICON('Lipstick'),
  casa: ICON('Couch and lamp'),
  informatica: ICON('Laptop'),
  imoveis: ICON('House'),
  audio: ICON('Headphone'),
  agro: ICON('Tractor'),
  'arte-papelaria': ICON('Paintbrush'),
  construcao: ICON('Building construction'),
  games: ICON('Video game'),
  alimentos: ICON('Peanuts'),
  bebes: ICON('Baby bottle'),
  cameras: ICON('Camera'),
  industria: ICON('Factory'),
  antiguidades: ICON('Mantelpiece clock'),
  brinquedos: ICON('Teddy bear'),
  festas: ICON('Balloon'),
  ingressos: ICON('Admission tickets'),
  instrumentos: ICON('Drum'),
  'musica-filmes': ICON('Film frames'),
  servicos: ICON('Briefcase'),
  'joias-relogios': ICON('Watch'),
  pet: ICON('Dog face'),
  televisores: ICON('Television'),
  livros: ICON('Books'),
  saude: ICON('Stethoscope'),
  mais: ICON('Card index dividers'),
};

/** Home carousel: 3 pages × 12 cards, same order as the reference layout ("mais" opens the full list). */
export const CAROUSEL_PAGES: string[][] = [
  ['carros', 'celulares', 'eletrodomesticos', 'ferramentas', 'acessorios-veiculos', 'moda', 'esportes', 'beleza', 'casa', 'informatica', 'imoveis', 'audio'],
  ['agro', 'arte-papelaria', 'construcao', 'games', 'alimentos', 'bebes', 'cameras', 'industria', 'antiguidades', 'brinquedos', 'festas', 'ingressos'],
  ['games', 'instrumentos', 'musica-filmes', 'servicos', 'industria', 'joias-relogios', 'pet', 'televisores', 'ingressos', 'livros', 'saude', 'mais'],
];
