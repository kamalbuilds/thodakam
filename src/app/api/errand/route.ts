import { ApiError, route, spend } from '@/lib/api';
import { isLang } from '@/lib/languages';
import { newId, put, type Call, type Errand } from '@/lib/store';

export const POST = route(async (req) => {
  await spend(req);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const job = typeof b.job === 'string' ? b.job.trim().slice(0, 160) : '';
  const when = typeof b.when === 'string' ? b.when.trim().slice(0, 80) : '';
  const said = typeof b.said === 'string' ? b.said.trim().slice(0, 1000) : '';
  const limit = Math.round(Number(b.limit));
  const shops = Array.isArray(b.shops) ? (b.shops as Record<string, unknown>[]).slice(0, 3) : [];
  if (!job || !when) throw new ApiError(400, 'Say what you need and when.');
  if (!(limit >= 20 && limit <= 1_000_000)) throw new ApiError(400, 'Set the most you will pay, from ₹20.');
  if (!shops.length || !shops.every((s) => isLang(s.lang))) throw new ApiError(400, 'Pick a language for each shop.');

  const errand: Errand = { id: newId(), at: Date.now(), said, job, when, limit, callIds: [], bookedCallId: null, ...(isLang(b.lang) && { lang: b.lang }) };
  const calls = shops.map((s, slot): Call => ({
    id: newId(),
    errandId: errand.id,
    shop: (typeof s.name === 'string' && s.name.trim().slice(0, 60)) || `Shop ${slot + 1}`,
    lang: s.lang as Call['lang'],
    practice: false,
    slot,
    status: 'ringing',
    step: 0,
    pins: 0,
    turns: [],
    bids: [],
    outcome: null,
    price: null,
    time: null,
    booked: false,
  }));
  errand.callIds = calls.map((c) => c.id);
  await Promise.all([put(`errand:${errand.id}`, errand), ...calls.map((c) => put(`call:${c.id}`, c))]);
  return { id: errand.id };
});
