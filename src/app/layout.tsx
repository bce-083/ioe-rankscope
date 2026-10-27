import type { Metadata } from 'next';
import './globals.css';
import { SiteHeader } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'IOE RankScope - Know Your Rank. Explore Your Future.',
  description: 'Explore historical IOE admission cutoffs across the five constituent campuses and see which programs your entrance rank may reach. Estimates from historical data, not guarantees.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="mx-auto max-w-6xl border-t border-white/10 px-4 py-8 text-sm text-slate-400">
          IOE RankScope is an independent project and is not affiliated with Tribhuvan University or the Institute of Engineering. Confirm everything on{' '}
          <a href="https://admission.ioe.edu.np/" target="_blank" rel="noreferrer">admission.ioe.edu.np</a>.
        </footer>
      </body>
    </html>
  );
}
