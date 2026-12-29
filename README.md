# Molbhaav मोलभाव

**Say it once. It calls the shops and haggles.**

**Live: [molbhaav-calls.vercel.app](https://molbhaav-calls.vercel.app)**

Finding someone to fix the AC means calling three shops, explaining it three times and bargaining with each one. So people put it off. Molbhaav makes those calls: you say what you need in any Indian language, an AI assistant talks to three shops in theirs, bargains, and brings back firm quotes. You pick one and it confirms the booking.

Built for the Sarvam Year-End Hackathon, track: **Stop Procrastinating**.

## Try it

1. Tap **Try the example**, or **Speak** in your own language.
2. Check the job, the time and the most you will pay.
3. Tap **Hear a practice round**. AI plays three shopkeepers in Hindi, Kannada and Tamil, and the slips fill in live. Tap **Listen** on any call.
4. Book the best quote.

To play the shopkeeper yourself, copy a call link, open it on a phone and answer. The screen and the voice are in the shop's language. For a real errand, send each link to a shop on WhatsApp.

## How a call works

| Step | What happens | Sarvam model |
| --- | --- | --- |
| Hear | The reply is transcribed, with spoken numbers as digits: "साढ़े सात सौ" becomes 750 | Saaras v4 |
| Understand | Price, time and refusal are read from the call so far | Sarvam 105B |
| Judge | Is this a real yes, or "शायद, देखते हैं"? A quote needs 80% certainty | Sarvam Prism |
| Decide | Plain code picks the next offer | |
| Speak | The move is voiced in everyday speech, in a native voice for each language | Sarvam 105B, Mayura, Bulbul v4 Flash |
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
