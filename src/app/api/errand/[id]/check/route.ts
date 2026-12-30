import { ApiError, route } from '@/lib/api';
import { parseCheck } from '@/lib/quote';
import { get, lock, put, unlock, type Errand } from '@/lib/store';

/** Whether the booked shop came and what was paid. Sending again corrects it. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const check = parseCheck(await req.json().catch(() => null));
  if (!check) throw new ApiError(400, 'Say whether they came, and what you paid in whole rupees.');
  // Same lock as booking: both rewrite the errand.
  if (!(await lock(`book:${id}`))) throw new ApiError(409, 'Still saving. Please try again.');
  try {
    const errand = await get<Errand>(`errand:${id}`);
    if (!errand) throw new ApiError(404, 'This errand has expired.');
    if (!errand.bookedCallId) throw new ApiError(409, 'Book a shop first.');
    const kept = { ...check, at: Date.now() };
    await put(`errand:${id}`, { ...errand, kept });
    return { kept };
  } finally {
    await unlock(`book:${id}`);
  }
});
