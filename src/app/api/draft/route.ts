import { ApiError, audioOrText, route, spend } from '@/lib/api';
import { draftErrand } from '@/lib/engine';
import { isLang } from '@/lib/languages';
import { transcribe } from '@/lib/sarvam';

export const POST = route(async (req) => {
  await spend(req);
  const { audio, text, before } = await audioOrText(req);
  const said = audio ? await transcribe(audio) : text;
  if (!said) throw new ApiError(422, 'I could not hear anything. Please try again.');
  const ui = new URL(req.url).searchParams.get('ui');
  return { said, ...(await draftErrand(before ? `${before}\nThen they added this correction: ${said}` : said, isLang(ui) ? ui : undefined)) };
});
