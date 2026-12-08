// Small line icons (inline SVG) used instead of text symbols and emojis.
type P = { className?: string };
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export const IconCheck = ({ className = 'size-4' }: P) => <svg viewBox="0 0 24 24" className={className} {...base}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const IconArrowLeft = ({ className = 'size-4' }: P) => <svg viewBox="0 0 24 24" className={className} {...base}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>;
export const IconArrowRight = ({ className = 'size-4' }: P) => <svg viewBox="0 0 24 24" className={className} {...base}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const IconExternal = ({ className = 'size-3.5' }: P) => <svg viewBox="0 0 24 24" className={className} {...base}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>;
export const IconReply = ({ className = 'size-4' }: P) => <svg viewBox="0 0 24 24" className={className} {...base}><path d="M5 4v7a3 3 0 0 0 3 3h11M15 10l4 4-4 4" /></svg>;

const STAR = 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z';
/** Row of 5 stars filled up to `value` (rounded to the nearest half). */
export function Stars({ value, className = 'size-4', label }: { value: number; className?: string; label?: string }) {
  const v = Math.round(value * 2) / 2;
  return (
    <span className="inline-flex items-center gap-0.5 align-[-2px] text-ei-blue" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = v >= i + 1 ? 1 : v >= i + 0.5 ? 0.5 : 0;
        return (
          <svg key={i} viewBox="0 0 24 24" className={className} aria-hidden="true">
            <defs><linearGradient id={`s${i}-${fill}`}><stop offset={fill} stopColor="currentColor" /><stop offset={fill} stopColor="#d4d4d4" /></linearGradient></defs>
            <path d={STAR} fill={`url(#s${i}-${fill})`} />
          </svg>
        );
      })}
    </span>
  );
}
export const StarSmall = ({ className = 'size-3.5' }: P) => <svg viewBox="0 0 24 24" className={`${className} inline align-[-2px] text-ei-blue`} aria-hidden="true"><path d={STAR} fill="currentColor" /></svg>;
