# VaniLedger

VaniLedger is a voice-first credit ledger prototype for Indian neighborhood shops. The demo runs without API keys and uses a deterministic multilingual parser, browser speech tools, and a JSON-backed ledger.

## Run it

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). To run locally, install Node.js 18+, run `npm install`, then `npm start`. No `.env` file is needed. `.env.example` lists optional future integration variables. Ledger data is persisted to `data/ledger.json` and the Compose volume keeps it across container rebuilds.

## Voice input

Select a language and press the microphone. Live recognition uses the browser Web Speech API, which depends on browser support and network access. The transcript is sent to the local Express API. If mic recognition is unavailable, use a one-click voice preset or type a phrase into the simulator; those paths exercise the same backend and work offline. The browser's speech synthesis speaks confirmations where voices are installed.

The parser recognizes sample English, Telugu-English, Hinglish, and Tamil-English credit/payment phrases, basic grocery items, customer names, balance queries, undo/correction, demo reminder requests, and new customer creation with an optional opening balance. Telugu-script customer creation is supported. It rejects simulated shop noise and low-confidence input without changing balances. WhatsApp reminders are simulated; no external message is sent.

## API

- `GET /api/status`: mode, optional key flags, total outstanding credit, and customer count.
- `GET /api/ledger`: customers sorted by balance and recent transactions.
- `POST /api/voice-command`: `{ "transcript": "...", "lang": "en-IN", "confidence": 1, "simulatedNoise": false }`.
- `POST /api/reset`: restore the seeded demo ledger.

## Tests

```sh
npm test
```

## Dependencies and next stage

Round 2 uses the Web Speech API and the custom parser with zero service keys. Browser speech recognition quality and availability vary. For production, evaluate Bhashini or Sarvam AI for regional speech recognition and speech output, with local Vosk/Whisper as an offline fallback. Those integrations are not enabled in this prototype.
