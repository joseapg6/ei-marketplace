-- Full category tree in the same order as the home carousel (Mercado Livre-style list).
update public.categories set name_pt = 'Celulares e Telefones', name_zh = '手机与电话', position = 2 where slug = 'celulares';
update public.categories set name_pt = 'Eletrodomésticos', name_zh = '家用电器', position = 3 where slug = 'eletrodomesticos';
update public.categories set name_pt = 'Ferramentas', name_zh = '工具', position = 4 where slug = 'ferramentas';
update public.categories set name_pt = 'Calçados, Roupas e Bolsas', name_zh = '鞋服箱包', position = 6 where slug = 'moda';
update public.categories set name_pt = 'Esportes e Fitness', name_zh = '运动健身', position = 7 where slug = 'esportes';
update public.categories set name_pt = 'Beleza e Cuidado Pessoal', name_zh = '美妆个护', position = 8 where slug = 'beleza';
update public.categories set name_pt = 'Casa, Móveis e Decoração', name_zh = '家居家具装饰', position = 9 where slug = 'casa';
update public.categories set name_pt = 'Informática', name_zh = '电脑办公', position = 10 where slug = 'informatica';
update public.categories set name_pt = 'Eletrônicos, Áudio e Vídeo', name_zh = '电子影音', position = 12 where slug = 'audio';
update public.categories set name_pt = 'Games', name_zh = '游戏', position = 16 where slug = 'games';
update public.categories set name_pt = 'Bebês', name_zh = '母婴', position = 18 where slug = 'bebes';
update public.categories set name_pt = 'Pet Shop', name_zh = '宠物用品', position = 27 where slug = 'pet';

insert into public.categories (slug, name_pt, name_zh, position) values
  ('carros', 'Carros, Motos e Outros', '汽车摩托', 1),
  ('acessorios-veiculos', 'Acessórios para Veículos', '汽车配件', 5),
  ('imoveis', 'Imóveis', '房产', 11),
  ('agro', 'Agro', '农业', 13),
  ('arte-papelaria', 'Arte, Papelaria e Armarinho', '文具美术', 14),
  ('construcao', 'Construção', '建材', 15),
  ('alimentos', 'Alimentos e Bebidas', '食品饮料', 17),
  ('cameras', 'Câmeras e Acessórios', '相机配件', 19),
  ('industria', 'Indústria e Comércio', '工业商用', 20),
  ('antiguidades', 'Antiguidades e Coleções', '古董收藏', 21),
  ('brinquedos', 'Brinquedos e Hobbies', '玩具爱好', 22),
  ('festas', 'Festas e Lembrancinhas', '派对礼品', 23),
  ('ingressos', 'Ingressos', '门票', 24),
  ('instrumentos', 'Instrumentos Musicais', '乐器', 25),
  ('musica-filmes', 'Música, Filmes e Seriados', '音乐影视', 26),
  ('servicos', 'Serviços', '服务', 28),
  ('joias-relogios', 'Joias e Relógios', '珠宝手表', 29),
  ('televisores', 'Televisores', '电视', 30),
  ('livros', 'Livros, Revistas e Comics', '图书杂志', 31),
  ('saude', 'Saúde', '健康', 32)
on conflict (slug) do nothing;

-- TVs get their own category.
update public.products set category_id = (select id from public.categories where slug = 'televisores')
 where title_pt ilike 'Smart TV%' and category_id = (select id from public.categories where slug = 'informatica');
