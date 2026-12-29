import { ApiError, audioOrText, route, shopView, spend, withCall } from '@/lib/api';
import { hearShop } from '@/lib/engine';
import { transcribe } from '@/lib/sarvam';

export const maxDuration = 60;

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await spend(req);
  const { audio, text } = await audioOrText(req);
  return withCall((await ctx.params).id, async ({ call, errand }) => {
    if (call.status !== 'live') throw new ApiError(409, 'This call has ended.');
    const said = audio ? await transcribe(audio) : text;
    if (!said) throw new ApiError(422, 'I could not hear that. Please say it again.');
    const line = await hearShop(call, errand, said);
    return { audio: line.audio, view: shopView(call, errand) };
  });
});
