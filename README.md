# Thoda Kam थोड़ा कम

**Say it once. Three shops answer, and you get the price in writing.**

**Live: [thodakam.vercel.app](https://thodakam.vercel.app)**

Getting a geyser fixed, a blood test at home or two cans of water means asking three shops, explaining it three times, and hoping the price at the door is the price you heard. So people put it off. Thoda Kam has those conversations: you say what you need in your language, an AI assistant asks three shops in theirs when they can come and what they charge, bargains fairly, and brings back firm quotes in writing. You pick one, it confirms the booking, and after the job it records whether the price held.

Built for the Sarvam Year-End Hackathon, track: **Stop Procrastinating**.

*Thoda kam* means "a little less". It is what everyone says to a shopkeeper.

## Try it

1. Pick your language, then say or type what you need, or tap one of the three examples. It reads the job back in your language. Correct it by chatting: "make it 900 at most".
2. Tap **Yes, call these shops**, then **Hear a practice round**. AI plays three shopkeepers, each in a different language, and the slips fill in live.
3. See who agreed, for how much, when they can come and what else they said, such as what costs extra.
4. Open any shop to read the whole conversation in English and in the shop's own script.
5. Tap **Hear what happened** for a spoken summary in your language, or ask: "who can come earliest?"
6. Open the **written quote**: shop, job, price, time and the date it was agreed, in the shop's language and English, ready to forward on WhatsApp.
7. Book a shop. After the job, say whether they came and what you paid. **Results** keeps the count of shops that kept their price, and "Same again" or a calendar reminder starts the next one.

To play the shopkeeper yourself, copy a call link, open it on a phone and answer. The screen and the voice are in the shop's language. For a real errand, send each link to a shop on WhatsApp.

## How a call works

| Step | What happens | Sarvam model |
| --- | --- | --- |
| Hear | The reply is transcribed, with spoken numbers as digits: "साढ़े सात सौ" becomes 750 | Saaras v4 |
| Understand | Price, time and refusal are read from the call so far | Sarvam 105B |
| Judge | Is this a real yes, or "शायद, देखते हैं"? A quote needs 80% certainty | Sarvam Prism |
| Decide | Plain code picks the next offer | |
| Speak | The move is voiced in everyday speech, in a native voice for each language | Sarvam 105B, Mayura, Bulbul v4 Flash |
| Note | Extra charges, guarantees and conditions are pulled from the call. A note with a number nobody said is dropped | Sarvam 105B |
| Answer | Questions about the calls are answered from the transcripts, in the language you ask in | Sarvam 105B |
| Report | The customer reads every line in English, refusals and doubts intact | Sarvam Translate |

**The price is never up to the model.** [`src/lib/bargain.ts`](src/lib/bargain.ts) chooses every offer and only hands the model the one it may say now. A line that mentions a budget or any other figure is thrown away before it is spoken. The customer's limit stays on the server and is absent from the shop's page.

**The slot comes first and the offer is fair.** The first question asks when the shop can come. There are at most two offers, and the first is never below 90% of the customer's limit.

**It always says it is an AI**, in the first sentence of every call.

Both sides work in 11 languages: Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and English.

## Run it

Needs Node 24 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```bash
npm install
cp .env.example .env    # add SARVAM_API_KEY
npm run dev             # http://localhost:3000
```

If your shell already exports `SARVAM_API_KEY`, that value wins over `.env`.

## Checks

```bash
npm test                                                      # bargaining rules
node --env-file=.env scripts/live-calls.ts hi ta kn           # whole calls against live Sarvam
node --env-file=.env scripts/voice-e2e.ts http://localhost:3000   # speaks a shopkeeper into the running app, needs ffmpeg
```

## Stack

Next.js on Vercel, Upstash Redis for call state, Sarvam for speech, language and decisions.
