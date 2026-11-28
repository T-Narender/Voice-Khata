'use strict';

const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const { parseVoiceCommand } = require('./parser');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const LEDGER_FILE = path.join(DATA_DIR, 'ledger.json');
const MODE = 'Offline Multilingual Parser (Zero-Key Mode)';

const SEED_CUSTOMERS = [
  { id: 'ramesh', name: 'Ramesh garu', balance: 1200 },
  { id: 'sharma', name: 'Sharma ji', balance: 850 },
  { id: 'verma', name: 'Verma uncle', balance: 420 },
  { id: 'anitha', name: 'Anitha akka', balance: 0 },
  { id: 'raju', name: 'Raju bhai', balance: 175 }
];

app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function seedLedger() {
  return { customers: SEED_CUSTOMERS.map(c => ({ ...c })), transactions: [], updatedAt: new Date().toISOString() };
}

function ensureLedger() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(LEDGER_FILE)) saveLedger(seedLedger());
}

function loadLedger() {
  ensureLedger();
  try {
    const stored = JSON.parse(fs.readFileSync(LEDGER_FILE, 'utf8'));
    if (!Array.isArray(stored.customers) || !Array.isArray(stored.transactions)) throw new Error('Invalid ledger');
    return stored;
  } catch {
    const clean = seedLedger();
    saveLedger(clean);
    return clean;
  }
}

function saveLedger(ledger) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  ledger.updatedAt = new Date().toISOString();
  const temporary = `${LEDGER_FILE}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(ledger, null, 2));
  fs.renameSync(temporary, LEDGER_FILE);
}

function totalPending(ledger) {
  return ledger.customers.reduce((sum, customer) => sum + Math.max(0, Number(customer.balance) || 0), 0);
}

function addTransaction(ledger, details) {
  const transaction = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(), ...details
  };
  ledger.transactions.unshift(transaction);
  ledger.transactions = ledger.transactions.slice(0, 60);
  return transaction;
}

app.get('/api/status', (_request, response) => {
  const ledger = loadLedger();
  response.json({ mode: MODE, keys: { bhashini: Boolean(process.env.BHASHINI_API_KEY), llm: Boolean(process.env.LLM_API_KEY) }, totalPending: totalPending(ledger), customerCount: ledger.customers.length });
});

app.get('/api/ledger', (_request, response) => {
  const ledger = loadLedger();
  response.json({ customers: [...ledger.customers].sort((a, b) => b.balance - a.balance), transactions: ledger.transactions, totalPending: totalPending(ledger) });
});

app.post('/api/voice-command', (request, response) => {
  const ledger = loadLedger();
  const { transcript, lang = 'en-IN', confidence = 1, simulatedNoise = false } = request.body || {};
  const parsed = parseVoiceCommand(transcript, ledger.customers, { lang, confidence, simulatedNoise });
  let transaction = null;
  if (parsed.intent === 'CREATE_CUSTOMER' && parsed.status === 'CREATE_REQUEST' && parsed.customer) {
    const duplicate = ledger.customers.find(c => c.name.toLowerCase() === parsed.customer.toLowerCase());
    if (duplicate) {
      parsed.status = 'CUSTOMER_EXISTS';
      parsed.speechResponse = `${duplicate.name} is already in the customer khata.`;
      parsed.customer = duplicate.name;
    } else {
      const customer = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: parsed.customer,
        balance: parsed.amount || 0
      };
      ledger.customers.push(customer);
      if (customer.balance > 0) {
        transaction = addTransaction(ledger, {
          type: 'credit', customerId: customer.id, customerName: customer.name,
          amount: customer.balance, before: 0, after: customer.balance, items: parsed.items, transcript
        });
      }
      parsed.status = 'OK';
      saveLedger(ledger);
    }
  } else if (parsed.status === 'OK' && parsed.intent === 'ADD_CREDIT' && parsed.customer) {
    const customer = ledger.customers.find(c => c.name === parsed.customer);
    const before = Number(customer.balance) || 0;
    customer.balance = before + parsed.amount;
    transaction = addTransaction(ledger, { type: 'credit', customerId: customer.id, customerName: customer.name, amount: parsed.amount, before, after: customer.balance, items: parsed.items, transcript });
    saveLedger(ledger);
  } else if (parsed.status === 'OK' && parsed.intent === 'RECORD_PAYMENT' && parsed.customer) {
    const customer = ledger.customers.find(c => c.name === parsed.customer);
    const before = Number(customer.balance) || 0;
    customer.balance = Math.max(0, before - parsed.amount);
    transaction = addTransaction(ledger, { type: 'payment', customerId: customer.id, customerName: customer.name, amount: parsed.amount, before, after: customer.balance, transcript });
    saveLedger(ledger);
  } else if (parsed.intent === 'DELETE_RECORD' && parsed.status === 'DELETE_REQUEST' && parsed.customer) {
    const customer = ledger.customers.find(c => c.name === parsed.customer);
    const transactionIndex = customer
      ? ledger.transactions.findIndex(item => item.customerId === customer.id && ['credit', 'payment'].includes(item.type))
      : -1;
    if (transactionIndex >= 0) {
      const [removed] = ledger.transactions.splice(transactionIndex, 1);
      customer.balance = Number(removed.before) || 0;
      parsed.status = 'OK';
      transaction = { ...removed, deleted: true };
      saveLedger(ledger);
    } else {
      parsed.status = 'NOT_FOUND';
      parsed.speechResponse = parsed.notFoundResponse;
    }
  } else if (parsed.intent === 'CORRECT_LAST' && parsed.status === 'CORRECTION_REQUEST') {
    const last = ledger.transactions[0];
    if (last) {
      const customer = ledger.customers.find(c => c.id === last.customerId);
      if (customer) {
        if (parsed.amount == null) {
          customer.balance = last.before;
          ledger.transactions.shift();
          parsed.status = 'OK';
        } else if (last.type === 'credit') {
          customer.balance = Math.max(0, last.before + parsed.amount);
          last.amount = parsed.amount;
          last.after = customer.balance;
          last.transcript = transcript;
          parsed.status = 'OK';
        }
        saveLedger(ledger);
      }
    }
  } else if (parsed.intent === 'SEND_REMINDERS' && parsed.status === 'OK') {
    transaction = addTransaction(ledger, { type: 'reminder_demo', customerName: null, amount: 0, transcript, note: 'Simulated reminder; no message was sent.' });
    saveLedger(ledger);
  }
  response.json({ ...parsed, transaction, customers: [...ledger.customers].sort((a, b) => b.balance - a.balance), transactions: ledger.transactions, totalPending: totalPending(ledger) });
});

app.post('/api/reset', (_request, response) => {
  const ledger = seedLedger();
  saveLedger(ledger);
  response.json({ status: 'OK', customers: ledger.customers, transactions: ledger.transactions, totalPending: totalPending(ledger) });
});

app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));

app.listen(PORT, '0.0.0.0', () => {
  ensureLedger();
  console.log(`VaniLedger listening on port ${PORT}; open http://localhost:${PORT} (${MODE})`);
});

module.exports = { app, seedLedger, totalPending };
