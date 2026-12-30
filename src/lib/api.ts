import { get, put, lock, underCap, unlock, type Call, type Errand } from './store.ts';
import { timeNow } from './tell.ts';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Wraps a route: known errors keep their message, the rest are logged and hidden. */
export function route<C>(fn: (req: Request, ctx: C) => Promise<object>) {
  return async (req: Request, ctx: C) => {
    try {
      return Response.json(await fn(req, ctx));
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: 'The line dropped. Please try again.' }, { status: 502 });
    }
  };
}

/** Every request here spends Sarvam credits, so each visitor and the whole site are capped. */
export async function spend(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  if (!(await underCap(`ip:${ip}`, 200)) || !(await underCap('all', 1500)))
    throw new ApiError(429, 'Too many calls right now. Please try again in an hour.');
}

export async function loadCall(id: string) {
  const call = await get<Call>(`call:${id}`);
  const errand = call && (await get<Errand>(`errand:${call.errandId}`));
  if (!call || !errand) throw new ApiError(404, 'This call link has expired.');
  return { call, errand };
}

export const saveCall = (call: Call) => put(`call:${call.id}`, call);

/** One turn at a time per call. */
export async function withCall<T>(id: string, fn: (c: { call: Call; errand: Errand }) => Promise<T>): Promise<T> {
  if (!(await lock(id))) throw new ApiError(409, 'Still working on the last thing you said.');
  try {
    const c = await loadCall(id);
    const out = await fn(c);
    await saveCall(c.call);
    return out;
  } finally {
    await unlock(id);
  }
}

/** What the shop may see. The customer's limit and errand id stay on the server. */
export function shopView(call: Call, errand: Errand) {
  return {
    id: call.id,
    shop: call.shop,
    lang: call.lang,
    practice: call.practice,
    status: call.status,
    outcome: call.outcome,
    price: call.price,
    time: call.time && timeNow(call.time, call.agreedAt),
    turns: call.turns.map(({ who, text }) => ({ who, text })),
    job: errand.job,
    when: errand.when,
    booked: errand.bookedCallId === call.id,
    taken: errand.bookedCallId !== null && errand.bookedCallId !== call.id,
    confirmed: call.booked,
  };
}
export type ShopView = ReturnType<typeof shopView>;

export async function audioOrText(req: Request): Promise<{ audio: Blob | null; text: string; before: string }> {
  if (req.headers.get('content-type')?.includes('multipart/form-data')) {
    const form = await req.formData();
    const f = form.get('audio');
    if (!(f instanceof Blob) || f.size === 0 || f.size > 3_000_000) throw new ApiError(400, 'That recording could not be used.');
    return { audio: f, text: '', before: String(form.get('before') ?? '').slice(0, 1000) };
  }
  const body = (await req.json().catch(() => ({}))) as { text?: unknown; before?: unknown };
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 500) : '';
  if (!text) throw new ApiError(400, 'Say or type something first.');
  return { audio: null, text, before: typeof body.before === 'string' ? body.before.slice(0, 1000) : '' };
}
