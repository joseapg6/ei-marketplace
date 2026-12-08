'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';

const UUID = /^[0-9a-f-]{36}$/i;

export async function addToCart(formData: FormData) {
  const locale = await getLocale();
  const productId = String(formData.get('productId') ?? '');
  const qty = Math.min(99, Math.max(1, Number(formData.get('qty') ?? 1) || 1));
  const goCheckout = formData.get('intent') === 'buy';
  if (!UUID.test(productId)) return;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: `/entrar?next=/produto/${productId}`, locale });

  const { data: existing } = await supabase.from('cart_items').select('qty').eq('product_id', productId).maybeSingle();
  const newQty = Math.min(99, (existing?.qty ?? 0) + qty);
  const { error } = await supabase
    .from('cart_items')
    .upsert({ user_id: user!.id, product_id: productId, qty: newQty }, { onConflict: 'user_id,product_id' });
  if (error) console.error('[addToCart]', error.message);

  revalidatePath(`/${locale}/carrinho`);
  if (goCheckout) redirect({ href: '/checkout', locale });
  revalidatePath(`/${locale}/produto/${productId}`);
}

export async function askQuestion(formData: FormData) {
  const locale = await getLocale();
  const productId = String(formData.get('productId') ?? '');
  const question = String(formData.get('question') ?? '').trim().slice(0, 500);
  if (!UUID.test(productId) || question.length < 3) return;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: `/entrar?next=/produto/${productId}`, locale });
  const { error } = await supabase.from('questions').insert({ product_id: productId, asker_id: user!.id, question });
  if (error) console.error('[askQuestion]', error.message);
  revalidatePath(`/${locale}/produto/${productId}`);
}

export async function toggleFavorite(formData: FormData) {
  const locale = await getLocale();
  const productId = String(formData.get('productId') ?? '');
  if (!UUID.test(productId)) return;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: `/entrar?next=/produto/${productId}`, locale });
  if (formData.get('on') === '1') await supabase.from('favorites').delete().eq('product_id', productId);
  else await supabase.from('favorites').upsert({ user_id: user!.id, product_id: productId }, { onConflict: 'user_id,product_id' });
  revalidatePath(`/${locale}/produto/${productId}`);
  revalidatePath(`/${locale}/favoritos`);
}
