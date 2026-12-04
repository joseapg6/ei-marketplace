/**
 * Angola reference data.
 * Provinces follow the Lei n.º 14/24, de 5 de Setembro (Divisão Político-Administrativa): 21 provinces.
 * Municipalities (326 after the reform) are captured as free text until an official list is loaded.
 */
export const PROVINCES = [
  { name: 'Bengo', capital: 'Caxito' },
  { name: 'Benguela', capital: 'Benguela' },
  { name: 'Bié', capital: 'Cuíto' },
  { name: 'Cabinda', capital: 'Cabinda' },
  { name: 'Cuando', capital: 'Mavinga' },
  { name: 'Cubango', capital: 'Menongue' },
  { name: 'Cuanza Norte', capital: "N'dalatando" },
  { name: 'Cuanza Sul', capital: 'Sumbe' },
  { name: 'Cunene', capital: 'Ondjiva' },
  { name: 'Huambo', capital: 'Huambo' },
  { name: 'Huíla', capital: 'Lubango' },
  { name: 'Icolo e Bengo', capital: 'Catete' },
  { name: 'Luanda', capital: 'Luanda' },
  { name: 'Lunda Norte', capital: 'Dundo' },
  { name: 'Lunda Sul', capital: 'Saurimo' },
  { name: 'Malanje', capital: 'Malanje' },
  { name: 'Moxico', capital: 'Luena' },
  { name: 'Moxico Leste', capital: 'Cazombo' },
  { name: 'Namibe', capital: 'Moçâmedes' },
  { name: 'Uíge', capital: 'Uíge' },
  { name: 'Zaire', capital: "M'banza Kongo" },
] as const;

export const PROVINCE_NAMES: readonly string[] = PROVINCES.map((p) => p.name);

/** Banks for payouts. "Outro" lets the seller type any other BNA-licensed bank. */
export const BANKS = [
  'BAI — Banco Angolano de Investimentos',
  'BFA — Banco de Fomento Angola',
  'Banco BIC',
  'BPC — Banco de Poupança e Crédito',
  'Banco Millennium Atlântico',
  'Standard Bank Angola',
  'Banco Sol',
  'BNI — Banco de Negócios Internacional',
  'Banco Keve',
  'BCI — Banco de Comércio e Indústria',
  'Banco Económico',
  'Outro',
] as const;

/**
 * NIF: angolan individuals use their BI number (9 digits + 2 letters + 3 digits, e.g. 007005506LA040);
 * companies and foreigners receive a 10-digit sequential number from the AGT.
 */
export const NIF_REGEX = /^([0-9]{9}[A-Z]{2}[0-9]{3}|[0-9]{10})$/;
export const BI_REGEX = /^[0-9]{9}[A-Z]{2}[0-9]{3}$/;
export const IBAN_REGEX = /^AO[0-9]{2}[0-9 ]{21,30}$/;
export const PHONE_PREFIX = '+244';

export function normalizeNif(v: string): string {
  return v.toUpperCase().replace(/[\s.-]/g, '');
}
export function normalizeIban(v: string): string {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})/g, '$1 ').trim();
}

export type SellerKind = 'individual' | 'sole_trader' | 'company';
export type DocType = 'bi' | 'nif_proof' | 'commercial_registry' | 'commercial_license' | 'statutes' | 'iban_proof' | 'other';

/** Must match private.required_seller_docs() in the database. */
export const REQUIRED_DOCS: Record<SellerKind, DocType[]> = {
  company: ['nif_proof', 'commercial_registry', 'commercial_license', 'bi', 'iban_proof'],
  sole_trader: ['bi', 'nif_proof', 'commercial_registry', 'iban_proof'],
  individual: ['bi', 'nif_proof', 'iban_proof'],
};
export const OPTIONAL_DOCS: Record<SellerKind, DocType[]> = {
  company: ['statutes', 'other'],
  sole_trader: ['commercial_license', 'other'],
  individual: ['other'],
};
