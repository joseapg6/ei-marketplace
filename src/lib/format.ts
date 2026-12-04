/** Formats a Kwanza amount as "Kz 45.900" (no decimals for whole values). */
export function kz(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  const hasCents = Math.round(n * 100) % 100 !== 0;
  const body = new Intl.NumberFormat('pt-AO', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
    useGrouping: true,
  })
    .format(n)
    .replace(/\s/g, '.');
  return `Kz ${body}`;
}

export function discountPct(price: number, old?: number | null): number | null {
  if (!old || old <= price) return null;
  return Math.round((1 - price / old) * 100);
}

export function installment(price: number, n: number): string {
  return `${n}x ${kz(Math.ceil(price / n))}`;
}
