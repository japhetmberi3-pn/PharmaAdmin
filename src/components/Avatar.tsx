/* eslint-disable @next/next/no-img-element -- photos servies par le backend (autre origine) */
export function Avatar({ name, src, size = 36 }: { name: string; src?: string | null; size?: number }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return src ? (
    <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-chip text-xs font-semibold text-ink/70" style={{ width: size, height: size }} aria-hidden>
      {initials}
    </span>
  );
}
