import { MARK, MARK_BOX, WORDMARK, WORDMARK_BOX } from "@/lib/brand";

export function Mark({ className }: { className?: string }) {
  return <svg viewBox={`0 0 ${MARK_BOX.w} ${MARK_BOX.h}`} className={className} fill="currentColor" aria-hidden><path d={MARK} /></svg>;
}
export function Wordmark({ className }: { className?: string }) {
  return <svg viewBox={`0 0 ${WORDMARK_BOX.w} ${WORDMARK_BOX.h}`} className={className} fill="currentColor" aria-hidden><path fillRule="evenodd" d={WORDMARK} /></svg>;
}
/** Structural horizontal lockup, same geometry as mechron-structural-horizontal.svg */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1487 158" className={className} fill="currentColor" role="img" aria-label="Mechron">
      <path d={MARK} />
      <g transform="translate(551.4 45.03) scale(2.0356554307116106)"><path fillRule="evenodd" d={WORDMARK} /></g>
    </svg>
  );
}
