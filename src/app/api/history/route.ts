import { route } from '@/lib/api';
import { loadErrand } from '@/lib/store';

/** The browser keeps its own list of errand ids, so history needs no account. */
export const GET = route(async (req) => {
  const ids = (new URL(req.url).searchParams.get('ids') ?? '').split(',').filter(Boolean).slice(0, 30);
  return { errands: (await Promise.all(ids.map(loadErrand))).filter((e) => e !== null) };
});
