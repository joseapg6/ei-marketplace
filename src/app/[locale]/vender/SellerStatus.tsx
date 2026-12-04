import { getTranslations } from 'next-intl/server';

const STYLE: Record<string, string> = {
  draft: 'bg-neutral-100 text-neutral-700',
  pending_review: 'bg-[#FFF3B0] text-[#6B5600]',
  active: 'bg-[#E6F7EE] text-ei-green',
  rejected: 'bg-red-50 text-red-700',
  suspended: 'bg-red-50 text-red-700',
};

export async function SellerStatus({ status, notes }: { status: string; notes?: string | null }) {
  const t = await getTranslations('seller');
  return (
    <div role="status" className={`rounded-md px-4 py-3 text-sm font-semibold ${STYLE[status] ?? STYLE.draft}`}>
      {t(`st_${status}` as 'st_draft')}
      {notes && status === 'rejected' && <p className="mt-1 font-normal">{t('reviewNotes')}: {notes}</p>}
    </div>
  );
}
