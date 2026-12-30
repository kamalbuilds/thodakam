'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef } from 'react';
import type { ErrandData } from '@/lib/store';
import { useFloor } from './floor/lines';
import { doing } from './floor/row';
import { agreed, over, summary, upper, useHistory } from './history';
import { Chart, Menu, Plus } from './icons';
import { rupees } from './slip';

function Shops({ data }: { data: ErrandData }) {
  const open = useSearchParams().get('shop');
  const { lines } = useFloor();
  return (
    <ul className="mt-1 mb-2 ml-3 border-l border-white/35 pl-2">
      {data.calls.map((c) => (
        <li key={c.id}>
          <Link href={`/e/${data.errand.id}?shop=${c.id}`} aria-current={open === c.id ? 'true' : undefined} className="side-link flex min-h-10 items-center justify-between gap-2 text-[15px]">
            <span className="truncate">{c.shop}</span>
            <span className="shrink-0 text-sm">{agreed(c) ? rupees(c.price!) : over(c) ? 'No' : c.status === 'live' || lines[c.id] ? doing(c, lines[c.id]).text : ''}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Book() {
  const path = usePathname();
  const { errands } = useHistory();
  const { lines } = useFloor();
  return (
    <div className="cloth flex h-full flex-col overflow-y-auto px-4 pt-5 pr-7 pb-6 text-white">
      <Link href="/" className="px-2 font-hand text-[30px] leading-none font-bold">Thoda Kam</Link>
      <p className="mt-1 px-2 text-sm">Three shops. One price in writing.</p>
      <Link href="/" className="btn mt-5 bg-white text-ink hover:bg-copy-3"><Plus /> New errand</Link>
      <Link href="/results" aria-current={path === '/results' ? 'page' : undefined} className="side-link mt-3 flex min-h-11 items-center gap-2 font-semibold"><Chart /> Results</Link>
      <h2 className="mt-6 px-2 text-sm">Your errands</h2>
      {errands?.length === 0 && <p className="mt-1 px-2">Nothing yet. Every call you start is kept here.</p>}
      <ul className="mt-1 space-y-0.5">
        {errands?.map((d) => {
          const here = path === `/e/${d.errand.id}`;
          return (
            <li key={d.errand.id}>
              <Link href={`/e/${d.errand.id}`} aria-current={here ? 'page' : undefined} className="side-link block py-2">
                <span className="block truncate font-semibold">{upper(d.errand.job)}</span>
                <span className="block truncate text-sm">{summary(d, lines)}</span>
              </Link>
              {here && <Suspense><Shops data={d} /></Suspense>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The sidebar is a bahi khata: the red cloth account book with white stitching that shops keep. */
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => drawer.current?.close(), [path]);
  return (
    <div className="lg:grid lg:grid-cols-[288px_minmax(0,1fr)]">
      <nav aria-label="Errands" className="sticky top-0 hidden h-dvh lg:block"><Book /></nav>
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-serial px-2 py-1 text-white lg:hidden">
        <button className="grid size-12 cursor-pointer place-items-center" aria-label="Open your errands" onClick={() => drawer.current?.showModal()}><Menu /></button>
        <Link href="/" className="font-hand text-2xl font-bold">Thoda Kam</Link>
      </header>
      <dialog
        ref={drawer}
        aria-label="Errands"
        className="m-0 h-dvh max-h-none w-[300px] max-w-[85vw] backdrop:bg-ink/60"
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).closest('a')) drawer.current?.close();
        }}
      >
        <Book />
      </dialog>
      <main className="min-w-0">{children}</main>
    </div>
  );
}
