import Link from 'next/link';

const links = [
  { href: '/predict', label: 'Predict' },
  { href: '/explore', label: 'Explore cutoffs' },
  { href: '/data', label: 'Data & coverage' },
  { href: '/methodology', label: 'Method' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold text-white hover:text-white">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-sm">R</span>
          IOE RankScope
        </Link>
        <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-slate-300 hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
