import { ApiError, route, shopView, spend, withCall } from '@/lib/api';
import { confirmLine } from '@/lib/engine';

export const maxDuration = 60;

/** The shop's page asks for this once the customer has booked. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await spend(req);
  return withCall((await ctx.params).id, async ({ call, errand }) => {
    if (errand.bookedCallId !== call.id) throw new ApiError(409, 'The customer has not confirmed yet.');
    if (call.booked) return { audio: null, view: shopView(call, errand) };
    const line = await confirmLine(call);
    call.booked = true;
    return { audio: line.audio, view: shopView(call, errand) };
  });
});
