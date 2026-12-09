/** Logo du back-office : croix de pharmacie + « MUZAYA Back-office ». `light` : sur la barre latérale foncée. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 22 22" aria-hidden="true">
        <rect width="22" height="22" rx="5" fill="#0f766e" />
        <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill="#ffffff" />
      </svg>
      <span className="leading-none">
        <span className={`block text-[14px] font-semibold ${light ? "text-white" : "text-ink"}`}>PharmaConnect</span>
        <span className={`mt-1 block text-[10px] font-medium tracking-[0.12em] uppercase ${light ? "text-slate-400" : "text-muted"}`}>Back-office MUZAYA</span>
      </span>
    </span>
  );
}
