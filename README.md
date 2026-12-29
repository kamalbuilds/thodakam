# Thoda Kam थोड़ा कम

**Say it once. It calls the shops and haggles.**

**Live: [thodakam.vercel.app](https://thodakam.vercel.app)**

Finding someone to fix the AC means calling three shops, explaining it three times and bargaining with each one. So people put it off. Thoda Kam makes those calls: you say what you need in any Indian language, an AI assistant talks to three shops in theirs, bargains, and brings back firm quotes. You pick one and it confirms the booking.

Built for the Sarvam Year-End Hackathon, track: **Stop Procrastinating**.

*Thoda kam* means "a little less". It is what everyone says to a shopkeeper.

## Try it

1. Say or type what you have been putting off, or tap one of the three examples. Correct it by chatting: "make it 900 at most".
2. Tap **Yes, call these shops**, then **Hear a practice round**. AI plays three shopkeepers, each in a different language, and the slips fill in live.
3. See who agreed, for how much, when they can come and what else they said, such as what costs extra.
4. Open any shop to read the whole conversation in English and in the shop's own script.
5. Ask about the calls: "who can come earliest?"
6. Book a shop. **Results** keeps every call: who agreed, who did not and why, and who is coming when.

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

**It always says it is an AI**, in the first sentence of every call.

Works in 11 languages: Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and English.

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
