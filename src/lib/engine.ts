import { claimsForCustomer, heardPrice, lineIsSafe, nextMove, numbersIn, spelledIn, type Move, type Position } from './bargain.ts';
import { isLang, LANGUAGES, type Lang } from './languages.ts';
import { readsSameNumbers, timeNow } from './tell.ts';
import { distinct } from './quote.ts';
import { chat, chatJson, decide, speak, toEnglish, toSpoken, type Message } from './sarvam.ts';
import type { Call, Errand, Message as Said } from './store.ts';

/** Prism must be at least this sure before a reply counts as a yes. */
const FIRM_AT = 0.8;
const MAX_TURNS = 24;

export type Draft = { job: string; when: string; limit: number | null; lang: Lang; jobRead: string; whenRead: string };

/** `readIn` is the language to read the job back in; without it, the one the customer used. */
export async function draftErrand(text: string, readIn?: Lang): Promise<Draft> {
  const codes = Object.entries(LANGUAGES).map(([k, l]) => `"${k}" ${l.name}`).join(', ');
  const j = await chatJson(
    `A customer in India said what they want a local shop or tradesperson to do:\n"""${text}"""\n\nAnswer only JSON: {"job": in English, a verb phrase for what the shop must do, with any useful detail, like "repair an AC that is not cooling" or "deliver two 20 litre water cans", "when": in English, when they want it or "as soon as possible", "limit": the most they will pay in rupees as a number or null if not said, "lang": the language of the customer's own words, one of ${codes}. An Indian language typed in English letters is still that language. Ignore the English phrase "Then they added this correction"}`,
  );
  const limit = Number(j.limit);
  const job = String(j.job ?? '').slice(0, 160);
  const when = String(j.when ?? 'as soon as possible').slice(0, 80);
  const lang = isLang(j.lang) ? j.lang : 'en';
  const to = readIn ?? lang;
  // The read-back is a translation of exactly what the shops will be told. One that changes a number is not shown.
  const r = to === 'en' ? {} : await chatJson(
    `Put these words into everyday spoken ${LANGUAGES[to].name}, the way a family says it at home. Write every word in the ${LANGUAGES[to].name} script, English words too, with no Latin letters. Keep digits as digits. Answer only JSON with the same two keys:\n${JSON.stringify({ job, when })}`,
  ).catch(() => ({}));
  const readBack = (v: unknown, en: string) => (typeof v === 'string' && readsSameNumbers(en, v) ? v.trim().slice(0, 200) : '');
  // By position: the model sometimes translates the key names as well.
  const [jobSaid, whenSaid] = Object.values(r);
  const jobRead = readBack(jobSaid, job);
  const whenRead = readBack(whenSaid, when);
  return { job, when, limit: Number.isFinite(limit) && limit > 0 ? Math.round(limit) : null, lang, jobRead, whenRead };
}

type Task = Pick<Errand, 'job' | 'when' | 'limit'>;
type Spoken = { text: string; en: string; audio: string };

async function voice(text: string, en: string | null, call: Call): Promise<Spoken> {
  const { code, caller } = LANGUAGES[call.lang];
  const [audio, english] = await Promise.all([speak(text, code, caller), en ?? toEnglish(text, code).catch(() => text)]);
  return { text, en: english, audio };
}

async function fixedLine(en: string, call: Call): Promise<Spoken> {
  return voice(await toSpoken(en, LANGUAGES[call.lang].code), en, call);
}

function say(call: Call, line: Spoken) {
  call.turns.push({ who: 'caller', text: line.text, en: line.en });
  return line;
}

export async function openCall(call: Call, task: Task): Promise<Spoken> {
  call.status = 'live';
  return say(
    call,
    await fixedLine(
      `Hello, I am an AI assistant calling for a customer. They need someone to ${task.job}, ${task.when}. They want to book one shop for this. What is the earliest time you can come, and what will you charge?`,
      call,
    ),
  );
}

async function readShop(call: Call, reply: string, english: Promise<string>): Promise<Position> {
  const said = call.turns.map((t) => `${t.who === 'shop' ? 'SHOP' : 'CALLER'}: ${t.text}`).join('\n');
  const asked = call.turns.findLast((t) => t.who === 'caller')?.text ?? '';
  const [en, j, sure] = await Promise.all([
    english,
    chatJson(
      `Phone call transcript:\n${said}\n\nGive the SHOP's position after its LAST message. Answer only JSON: {"price": total rupees the shop now asks or accepts, or null if unclear. For a range like "500 to 600" it is the higher figure. A part or charge that is needed as well is added in, "firm": true only for a definite yes to doing the job, not maybe or "we'll see", "time": the specific time the shop agreed to, written in English like "tomorrow 10 AM", or null, "hedged": true only if the SHOP's LAST message puts off committing, like maybe, we will see, will try, cannot say or call later; false for a clear yes, a clear no or a price it insists on, "refused": true only if the shop will not do this job at all or it is a wrong number}`,
    ),
    decide(
      `Caller: ${asked}\nShop: ${reply}`,
      'Did the shop make a definite commitment to do the job?',
      'The shop definitely commits, with no hedge or condition',
      'The shop hedges, says maybe, we will see, will try, will ask someone, call later, or adds a condition',
    ),
  ]);
  call.sure = sure;
  const price = Number(j.price);
  // A price counts only if someone in this call said it, in figures or in words.
  const amounts = (t: { text: string; en: string }) => [...numbersIn(t.text), ...numbersIn(t.en), ...spelledIn(t.en)];
  const turns = [...call.turns.slice(0, -1), { who: 'shop', text: reply, en }];
  const named = j.price !== null && Number.isFinite(price) && price > 0;
  const heard = named ? heardPrice(price, en, turns.flatMap(amounts), turns.filter((t) => t.who === 'shop').flatMap(amounts)) : null;
  const lastAsk = call.bids.findLast((b) => b.by === 'shop')?.price ?? 0;
  const offered = call.bids.findLast((b) => b.by === 'us')?.price ?? 0;
  return {
    // "Not even for 800" names no new price, so the shop's last ask above our offer still stands.
    price: heard ?? (lastAsk > offered ? lastAsk : null),
    unheard: named && heard === null,
    firm: j.firm === true && sure >= FIRM_AT,
    time: typeof j.time === 'string' && j.time.trim() ? j.time.trim().slice(0, 60) : null,
    refused: j.refused === true,
    hedged: j.hedged === true,
  };
}

async function bargainLine(call: Call, task: Task, move: Extract<Move, { price: number; kind: 'offer' | 'pin' }>, time: string | null): Promise<Spoken> {
  const lang = LANGUAGES[call.lang];
  const instruction =
    move.kind === 'offer'
      ? `Bargain politely. Offer ${move.price} rupees and ask ${time ? 'if they can do it at that price' : 'what time they can do it'}.`
      : `Ask for a clear yes at ${move.price} rupees and an exact time.`;
  const messages: Message[] = [
    {
      role: 'system',
      content: `You are an AI assistant on a phone call to a shop for a customer. Speak only everyday spoken ${lang.name} in its own script, one or two short sentences. Write prices as digits. Job: ${task.job}, ${task.when}. The customer has agreed to nothing yet. Say nothing about what the customer said, agreed to, wants to pay or can afford. Use no price except the one in the instruction. If the shop asks something you do not know, say you will check with the customer. INSTRUCTION FOR THIS TURN: ${instruction}`,
    },
    { role: 'user', content: '(shop picks up)' },
    ...call.turns.map((t): Message => ({ role: t.who === 'caller' ? 'assistant' : 'user', content: t.text })),
  ];
  const allowed = [move.price, ...call.bids.filter((b) => b.by === 'shop').map((b) => b.price), ...numbersIn(`${task.job} ${task.when} ${time ?? ''}`)];
  for (let i = 0; i < 2; i++) {
    const text = await chat(messages, { temperature: 0.3 + i * 0.3 });
    if (!lineIsSafe(text, allowed) || !numbersIn(text).includes(move.price)) continue;
    // A line we cannot read back in English is not spoken.
    const en = await toEnglish(text, lang.code).catch(() => null);
    if (en && !claimsForCustomer(en)) return voice(text, en, call);
  }
  return fixedLine(
    move.kind === 'offer'
      ? `Can you do it for ${move.price} rupees? What time can you do it?`
      : `Please tell me clearly: is ${move.price} rupees confirmed, and at what exact time?`,
    call,
  );
}

function closingLine(m: Extract<Move, { kind: 'close' }>): string {
  if (m.outcome === 'quote')
    return `Thank you. I have noted ${m.price} rupees, ${m.time}. The customer has to confirm next, so please wait for that before you come.`;
  if (m.outcome === 'over_limit') return 'Thank you for telling me your price. I will let the customer know. Goodbye.';
  if (m.outcome === 'refused') return 'No problem, thank you for your time. Goodbye.';
  return 'No problem. It is not confirmed yet, and I will tell the customer that. Thank you for your time, goodbye.';
}

/** What else the shop told us. A note with a number nobody said is dropped. */
async function shopNotes(call: Call): Promise<string[]> {
  const j = await chatJson(
    `Phone call between a caller and a shop:\n${call.turns.map((t) => `${t.who === 'shop' ? 'SHOP' : 'CALLER'}: ${t.en}`).join('\n')}\n\nList what the SHOP said that the customer should know, apart from the job's price and the arrival time: extra charges, parts, guarantee, what is included, conditions, why their work costs more. Each note must be a different fact. Leave out the job's price, the arrival time and remarks about our offers. Use only what the shop said. Answer only JSON: {"notes": up to 3 short English phrases of at most 14 words, or an empty list}`,
  );
  const heard = new Set(call.turns.filter((t) => t.who === 'shop').flatMap((t) => [...numbersIn(t.en), ...numbersIn(t.text)]));
  const notes = (Array.isArray(j.notes) ? j.notes : []).filter((n): n is string => typeof n === 'string' && n.trim() !== '' && numbersIn(n).every((x) => heard.has(x)));
  return distinct(notes)
    .slice(0, 3)
    .map((n) => n.trim().replace(/\.+$/, '').slice(0, 140));
}

/** Answers the customer's question from what the shops said, and nothing else. */
export async function askAbout(errand: Errand, calls: Call[], chatSoFar: Said[], question: string): Promise<string> {
  const record = calls
    .map((c) => {
      const result =
        c.outcome === 'quote' ? `AGREED at ${c.price} rupees, coming ${c.time}` : c.status === 'done' ? `DID NOT AGREE (${c.outcome}), last price ${c.price ?? 'none'}` : `call is ${c.status}`;
      return `## ${c.shop} (${LANGUAGES[c.lang].name}): ${result}${errand.bookedCallId === c.id ? ', BOOKED by the customer' : ''}\n${c.turns.map((t) => `${t.who === 'shop' ? 'SHOP' : 'OUR CALLER'}: ${t.en}`).join('\n')}`;
    })
    .join('\n\n');
  return chat(
    [
      {
        role: 'system',
        content: `You are the assistant that called shops for this customer. Job: ${errand.job}, ${errand.when}. The customer's own limit is ${errand.limit} rupees.\n\nCALL RECORDS:\n${record}\n\nAnswer the customer's question from these records only, in the language they ask in, in one to three short plain sentences with no markdown. Name the shop. If no shop said it, say that no shop mentioned it. You cannot book or call from here; the customer books with the button on the slip.`,
      },
      ...chatSoFar.slice(-6).map((m): Message => ({ role: m.who === 'you' ? 'user' : 'assistant', content: m.text })),
      { role: 'user', content: question },
    ],
    { temperature: 0.2, maxTokens: 260 },
  );
}

/** One full turn: read the shop's reply, let code choose the move, voice it. */
export async function hearShop(call: Call, task: Task, reply: string): Promise<Spoken> {
  const english = toEnglish(reply, LANGUAGES[call.lang].code).catch(() => reply);
  call.turns.push({ who: 'shop', text: reply, en: reply });
  const [en, pos] = await Promise.all([english, readShop(call, reply, english)]);
  call.turns[call.turns.length - 1].en = en;
  if (pos.price !== null && call.bids.findLast((b) => b.by === 'shop')?.price !== pos.price) call.bids.push({ by: 'shop', price: pos.price });

  let move = nextMove(task.limit, call.step, call.pins, pos, call.turns.filter((t) => t.who === 'shop').length === 1);
  if ((move.kind === 'price' && call.askedPrice) || (move.kind !== 'close' && call.turns.length >= MAX_TURNS))
    move = { kind: 'close', outcome: 'not_firm', price: pos.price, time: null };

  if (move.kind === 'close') {
    Object.assign(call, { status: 'done', outcome: move.outcome, price: move.price, time: move.time });
    if (move.outcome === 'quote') call.agreedAt = Date.now();
    const [line, notes] = await Promise.all([fixedLine(closingLine(move), call), shopNotes(call).catch(() => [])]);
    call.notes = notes;
    return say(call, line);
  }
  if (move.kind === 'price') {
    call.askedPrice = true;
    return say(call, await fixedLine('Sorry, please tell me the price once more. How many rupees in total?', call));
  }
  if (move.kind === 'time') return say(call, await fixedLine('What is the earliest time you can come?', call));
  if (move.kind === 'offer') {
    call.step = move.step;
    call.bids.push({ by: 'us', price: move.price });
  } else {
    call.pins++;
    // Pinning a dodging shop can name a price of ours for the first time.
    if (!call.bids.some((b) => b.price === move.price)) call.bids.push({ by: 'us', price: move.price });
  }
  return say(call, await bargainLine(call, task, move, pos.time));
}

export async function confirmLine(call: Call): Promise<Spoken> {
  return say(call, await fixedLine(`Good news. The customer has confirmed: ${call.price} rupees, ${timeNow(call.time!, call.agreedAt)}. Thank you, see you then.`, call));
}

const PERSONAS = [
  (limit: number) => `Ask ${round(limit * 1.25)} rupees first, and in your first answer also say one exact time you can come. You accept ${round(limit * 0.9)} or more if they bargain. When you agree, say a clear yes with the price and one exact time, and in the same sentence mention one useful thing about this job, such as a part that costs extra or a guarantee, without any number.`,
  (limit: number) => `Your price is ${round(limit * 1.4)} rupees. You never go below ${round(limit * 1.2)}: if they offer less, say no and repeat ${round(limit * 1.2)}, however often they ask. You are busy but can give an exact time, and you say it with your price in your first answer. Once you have named a lower price, never go back up. Say once why your work costs more, without any number.`,
  (limit: number) => `You are too polite to refuse. Never give a definite yes, never fix a time. Say you will see, maybe it will happen, call again tomorrow, roughly ${round(limit * 0.9)} or ${round(limit)}, and name no other price.`,
];
const round = (n: number) => Math.round(n / 10) * 10;

/** An AI plays the shopkeeper, so one person can hear a whole call. */
export async function practiceReply(call: Call, task: Task): Promise<{ text: string; audio: string }> {
  const lang = LANGUAGES[call.lang];
  const text = await chat(
    [
      {
        role: 'system',
        content: `You run a small local shop in India and answer the phone in everyday spoken ${lang.name}, in its own script. The work you do: ${task.job}. ${PERSONAS[call.slot % PERSONAS.length](task.limit)} One short sentence per turn. Write prices as digits.`,
      },
      ...call.turns.map((t): Message => ({ role: t.who === 'caller' ? 'user' : 'assistant', content: t.text })),
    ],
    { temperature: 0.5, maxTokens: 120 },
  );
  return { text, audio: await speak(text, lang.code, lang.shop) };
}
