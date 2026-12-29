import { ErrandForm } from '@/components/errand-form';
import { Prices } from '@/components/slip';

export default function Home() {
  return (
    <>
      <header className="bg-serial text-white">
        <p className="mx-auto flex max-w-6xl items-baseline gap-3 px-5 py-3 text-xl font-semibold">
          Molbhaav <span lang="hi" className="text-base font-normal">मोलभाव</span>
        </p>
      </header>
      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16 lg:py-14">
        <div>
          <h1 className="max-w-[18ch] text-[34px] leading-[1.08] font-semibold text-balance sm:text-[44px]">Say it once. It calls the shops and haggles.</h1>
          <p className="mt-3 max-w-[56ch] text-lg text-soft">Speak in any Indian language. Three shops get a call in theirs, and you pick the best price.</p>
          <ErrandForm />
        </div>
        <aside aria-label="Example quote" className="lg:pt-3">
          <div className="slip lg:rotate-1" style={{ '--copy': 'var(--color-copy-2)' } as React.CSSProperties}>
            <div className="mb-3 flex items-baseline justify-between">
              <p className="font-semibold">AC repair, tomorrow morning</p>
              <p className="font-hand text-serial">No. 1</p>
            </div>
            <Prices
              bids={[
                { by: 'shop', price: 1000 },
                { by: 'us', price: 600 },
                { by: 'us', price: 680 },
                { by: 'shop', price: 720 },
              ]}
              final={720}
            />
            <p className="mt-3 font-hand text-[34px] leading-tight">₹720, 10 AM</p>
            <p className="mt-1 text-sm text-soft">From a practice call in Tamil, with AI as the shopkeeper. The customer’s limit was ₹800, and the shop never heard it.</p>
          </div>
        </aside>
      </main>
    </>
  );
}
