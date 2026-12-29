import { ApiError, audioOrText, route, spend } from '@/lib/api';
import { askAbout } from '@/lib/engine';
import { transcribe } from '@/lib/sarvam';
import { loadErrand, lock, put, unlock } from '@/lib/store';

export const maxDuration = 60;

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await spend(req);
  const { id } = await ctx.params;
  const { audio, text } = await audioOrText(req);
  if (!(await lock(`ask:${id}`))) throw new ApiError(409, 'Still answering your last question.');
  try {
    const found = await loadErrand(id);
    if (!found) throw new ApiError(404, 'This errand has expired.');
    const question = audio ? await transcribe(audio) : text;
    if (!question) throw new ApiError(422, 'I could not hear anything. Please try again.');
    const answer = await askAbout(found.errand, found.calls, found.chat, question);
    const chat = [...found.chat, { who: 'you' as const, text: question }, { who: 'agent' as const, text: answer }].slice(-40);
    await put(`chat:${id}`, chat);
    return { chat };
  } finally {
    await unlock(`ask:${id}`);
  }
});
