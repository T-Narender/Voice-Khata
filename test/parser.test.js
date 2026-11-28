'use strict';

const assert = require('node:assert/strict');
const { parseVoiceCommand, matchCustomer, extractAmounts, parseNumberSequence } = require('../parser');

const customers = [
  { id: 'r', name: 'Ramesh garu', balance: 1200 },
  { id: 's', name: 'Sharma ji', balance: 850 },
  { id: 'v', name: 'Verma uncle', balance: 420 },
  { id: 'a', name: 'Anitha akka', balance: 0 },
  { id: 'b', name: 'Raju bhai', balance: 175 }
];

function test(name, run) {
  try { run(); console.log(`✓ ${name}`); }
  catch (error) { console.error(`✗ ${name}\n  ${error.message}`); process.exitCode = 1; }
}

test('English credit with item quantity and currency', () => {
  const result = parseVoiceCommand('Add 2 kg rice and oil to Sharma ji account, 340 rupees', customers, { lang: 'en-IN' });
  assert.equal(result.intent, 'ADD_CREDIT');
  assert.equal(result.customer, 'Sharma ji');
  assert.equal(result.amount, 340);
  assert.deepEqual(result.items, ['rice', 'oil']);
});

test('Telugu-English credit', () => {
  const result = parseVoiceCommand('Ramesh garu account lo 2 kilo biyyam 340 rupees rayi', customers, { lang: 'te-IN' });
  assert.equal(result.customer, 'Ramesh garu');
  assert.equal(result.amount, 340);
  assert.ok(result.speechResponse.includes('జమ'));
});

test('Native Telugu-script credit resolves customer, item, and amount', () => {
  const result = parseVoiceCommand('రమేష్ గారు అకౌంట్‌లో రెండు కిలో బియ్యం ₹340 రాయి.', customers, { lang: 'te-IN' });
  assert.equal(result.intent, 'ADD_CREDIT');
  assert.equal(result.customer, 'Ramesh garu');
  assert.equal(result.amount, 340);
  assert.ok(result.items.includes('rice'));
});

test('Hinglish payment', () => {
  const result = parseVoiceCommand('Verma uncle paid 500 rupees', customers, { lang: 'hi-IN' });
  assert.equal(result.intent, 'RECORD_PAYMENT');
  assert.equal(result.customer, 'Verma uncle');
  assert.equal(result.amount, 500);
});

test('Tamil-English credit', () => {
  const result = parseVoiceCommand('Anitha akka account la 2 kilo arisi 300 rupees ezhuthu', customers, { lang: 'ta-IN' });
  assert.equal(result.customer, 'Anitha akka');
  assert.equal(result.amount, 300);
  assert.ok(result.items.includes('rice'));
});

test('Number words in several languages', () => {
  assert.equal(parseNumberSequence(['rendu']), 2);
  assert.equal(parseNumberSequence(['teen']), 3);
  assert.equal(parseNumberSequence(['irupathu']), 20);
  assert.equal(parseNumberSequence(['two', 'hundred']), 200);
  const spokenAmount = parseVoiceCommand('Add rice to Sharma ji account two hundred rupees', customers);
  assert.equal(spokenAmount.amount, 200);
});

test('Quantity is not confused with the final rupee amount', () => {
  const amounts = extractAmounts('2 kilo rice and 340 rupees');
  assert.deepEqual(amounts.map(x => x.value), [340]);
});

test('Unknown phrasing asks what to do instead of silently adding credit', () => {
  const unclear = parseVoiceCommand('The new catalogue arrived with ₹500', customers);
  assert.equal(unclear.intent, 'UNKNOWN');
  assert.equal(unclear.status, 'NEEDS_CLARIFICATION');
  const shorthand = parseVoiceCommand('Sharma ji ₹340', customers);
  assert.equal(shorthand.intent, 'ADD_CREDIT');
  assert.equal(shorthand.amount, 340);
});

test('Phonetic fuzzy matching handles common STT variations', () => {
  assert.equal(matchCustomer('Sarma ji', customers).customer.name, 'Sharma ji');
  assert.equal(matchCustomer('Rames garu', customers).customer.name, 'Ramesh garu');
  const joinedHonorific = parseVoiceCommand('Add rice to Sharmaji account with the ₹340.', customers);
  assert.equal(joinedHonorific.customer, 'Sharma ji');
  assert.equal(joinedHonorific.amount, 340);
});

test('Ambiguous close names request clarification', () => {
  const close = [...customers, { id: 'r2', name: 'Ramesh garu', balance: 10 }];
  const result = parseVoiceCommand('Ramesh garu 200 rupees add', close, { lang: 'en-IN' });
  assert.equal(result.status, 'AMBIGUOUS_NAME');
  assert.equal(result.candidates.length, 2);
});

test('Balance query returns highest pending first', () => {
  const result = parseVoiceCommand('Who owes more than 500 rupees?', customers, { lang: 'en-IN' });
  assert.equal(result.intent, 'QUERY_BALANCE');
  assert.deepEqual(result.customers.map(c => c.name), ['Ramesh garu', 'Sharma ji']);
});

test('Total pending query returns a sum rather than a debtor list', () => {
  const result = parseVoiceCommand('What is the total pending should I get from Katha books?', customers, { lang: 'en-IN' });
  assert.equal(result.intent, 'QUERY_BALANCE');
  assert.equal(result.totalPending, 2645);
  assert.match(result.speechResponse, /₹2645/);
  assert.deepEqual(result.customers, []);
});

test('Balance query with a customer name is scoped to that khata', () => {
  const result = parseVoiceCommand('Raju bhai ke khate mein kitna paise baki hai?', customers, { lang: 'hi-IN' });
  assert.equal(result.customer, 'Raju bhai');
  assert.deepEqual(result.customers, [{ name: 'Raju bhai', balance: 175 }]);
  const english = parseVoiceCommand("What is the balance of Sharmaji's account currently?", customers, { lang: 'en-IN' });
  assert.equal(english.customer, 'Sharma ji');
  assert.deepEqual(english.customers, [{ name: 'Sharma ji', balance: 850 }]);
  const nativeCustomer = parseVoiceCommand('Ramukhi khate Mein kitna paise baki hai.', [{ id: 'r', name: 'रामू', balance: 500 }], { lang: 'hi-IN' });
  assert.equal(nativeCustomer.customer, 'रामू');
  assert.equal(nativeCustomer.speechResponse, 'रामू के खाते में ₹500 बाकी हैं।');
  const missing = parseVoiceCommand('Ramukhi khate Mein kitna paise baki hai.', customers, { lang: 'hi-IN' });
  assert.equal(missing.status, 'CUSTOMER_NOT_FOUND');
});

test('Undo and correction intents are recognized', () => {
  assert.equal(parseVoiceCommand('Undo last entry', customers).intent, 'CORRECT_LAST');
  const correction = parseVoiceCommand('Mistake make it 430 instead of 340', customers);
  assert.equal(correction.intent, 'CORRECT_LAST');
  assert.equal(correction.amount, 430);
});

test('Settled wording is a payment and delete-record wording never defaults to credit', () => {
  const settled = parseVoiceCommand('Raju Bhaai cleared his amount of ₹175', customers);
  assert.equal(settled.intent, 'RECORD_PAYMENT');
  const deletion = parseVoiceCommand('Raju Bhaai cleared his amount of ₹175. Delete his record.', customers);
  assert.equal(deletion.intent, 'DELETE_RECORD');
  assert.equal(deletion.status, 'DELETE_REQUEST');
  assert.equal(deletion.customer, 'Raju bhai');
});

test('Creates a new customer with opening balance from Telugu script and English', () => {
  const telugu = parseVoiceCommand('ఖాతా బుక్‌లో కొత్త కస్టమర్ కేర్ రాసుకో. ఆయన పేరొచ్చేసి రాము విత్ ₹500.', customers, { lang: 'te-IN' });
  assert.equal(telugu.intent, 'CREATE_CUSTOMER');
  assert.equal(telugu.status, 'CREATE_REQUEST');
  assert.equal(telugu.customer, 'రాము');
  assert.equal(telugu.amount, 500);
  const teluguNameOnly = parseVoiceCommand('ఖాతా బుక్‌లో కొత్త పేరు పద్మ అని ₹5000 రాసుకో.', customers, { lang: 'te-IN' });
  assert.equal(teluguNameOnly.intent, 'CREATE_CUSTOMER');
  assert.equal(teluguNameOnly.customer, 'పద్మ');
  assert.equal(teluguNameOnly.amount, 5000);
  const english = parseVoiceCommand('Add new customer Meena with ₹200', customers, { lang: 'en-IN' });
  assert.equal(english.customer, 'Meena');
  assert.equal(english.amount, 200);
  const hindi = parseVoiceCommand('खाता बुक में नया कस्टमर का नाम रामू बोलके लिखो उसके नाम पे।', customers, { lang: 'hi-IN' });
  assert.equal(hindi.intent, 'CREATE_CUSTOMER');
  assert.equal(hindi.status, 'CREATE_REQUEST');
  assert.equal(hindi.customer, 'रामू');
  assert.equal(hindi.amount, 0);
  const spokenFiller = parseVoiceCommand('There is a new customer name Ramu Had is into Katha book with ₹500.', customers);
  assert.equal(spokenFiller.customer, 'Ramu');
  assert.equal(spokenFiller.amount, 500);
});

test('Noise and low confidence never produce a ledger mutation intent', () => {
  const noisy = parseVoiceCommand('Ramesh garu 300 rupees', customers, { simulatedNoise: true });
  const unsure = parseVoiceCommand('Ramesh garu 300 rupees', customers, { confidence: 0.3, lang: 'te-IN' });
  assert.equal(noisy.status, 'LOW_CONFIDENCE');
  assert.equal(unsure.status, 'LOW_CONFIDENCE');
  assert.equal(noisy.customer, null);
});

test('Reminder intent is simulated and localized', () => {
  const result = parseVoiceCommand('Send WhatsApp reminders', customers, { lang: 'en-IN' });
  assert.equal(result.intent, 'SEND_REMINDERS');
  assert.match(result.speechResponse, /Demo WhatsApp/);
});
