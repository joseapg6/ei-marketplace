// Same palette as the website (colour decisions belong to the product owner).
export const C = {
  yellow: '#FFE600',
  blue: '#3483FA',
  blueSoft: '#E3EDFB',
  green: '#00A650',
  navy: '#2D3277',
  bg: '#EDEDED',
  ink: '#333333',
  muted: '#666666',
  line: '#E6E6E6',
  red: '#E5243B',
  white: '#FFFFFF',
};

export function kz(value: number | string | null | undefined): string {
  const n = Math.round(Number(value ?? 0));
  return 'Kz ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
