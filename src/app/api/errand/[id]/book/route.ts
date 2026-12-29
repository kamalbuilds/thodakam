import { ApiError, loadCall, route } from '@/lib/api';
import { get, lock, put, unlock, type Errand } from '@/lib/store';

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const { callId } = (await req.json().catch(() => ({}))) as { callId?: string };
  if (!(await lock(`book:${id}`))) throw new ApiError(409, 'Already booking.');
  try {
    const errand = await get<Errand>(`errand:${id}`);
    if (!errand || !callId || !errand.callIds.includes(callId)) throw new ApiError(404, 'That quote was not found.');
    if (errand.bookedCallId) throw new ApiError(409, 'You already booked a shop for this.');
    const { call } = await loadCall(callId);
    if (call.status !== 'done' || !call.price || !call.time) throw new ApiError(409, 'That shop has not given a firm quote.');
    errand.bookedCallId = callId;
    await put(`errand:${id}`, errand);
    return { ok: true };
  } finally {
    await unlock(`book:${id}`);
  }
});
