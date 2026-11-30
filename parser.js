'use strict';

// Deterministic, key-free parser for the small set of shop-floor intents used
// in the prototype. Keep rules explicit so a shopkeeper can predict behavior.

const LANGUAGES = ['en-IN', 'te-IN', 'hi-IN', 'ta-IN'];

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, twenty: 20, fifty: 50,
  hundred: 100, thousand: 1000,
  okati: 1, rendu: 2, moodu: 3, nalugu: 4, aidu: 5, padi: 10, iravai: 20,
  yabhai: 50, vanda: 100, vandalu: 100, veyi: 1000, velu: 1000,
  ek: 1, do: 2, teen: 3, chaar: 4, char: 4, paanch: 5, panch: 5, das: 10,
  bees: 20, pachaas: 50, pachhas: 50, sau: 100, hazaar: 1000,
  onnu: 1, moonu: 3, naalu: 4, anju: 5, pathu: 10, irupathu: 20,
  ambathu: 50, nooru: 100, aayiram: 1000
};

const ITEMS = {
  rice: ['rice', 'biyyam', 'chawal', 'arisi', 'బియ్యం'],
  oil: ['oil', 'nune', 'tel', 'ennai'],
  flour: ['atta', 'pindi', 'flour'],
  milk: ['milk', 'paalu', 'doodh', 'paal'],
  sugar: ['sugar', 'cheeni', 'chakkera'],
  lentils: ['dal', 'pappu'],
  bread: ['bread'],
  biscuit: ['biscuit', 'biscuits'],
  soap: ['soap', 'sabun']
};

const HONORIFICS = ['garu', 'ji', 'uncle', 'aunty', 'anna', 'akka', 'bhai', 'sahab', 'sir', 'madam'];
const INTENT_WORDS = {
  add: ['add', 'credit', 'udhaar', 'udhar', 'appu', 'rayi', 'likh', 'likho', 'ezhuthu', 'write', 'రాయి', 'రాయ్', 'రాసుకో', 'వ్రాయి', 'జమచేయి'],
  payment: ['paid', 'pay', 'received', 'cleared', 'settled', 'jama', 'icharu', 'iccharu', 'ichanu', 'diye', 'diya', 'kattaru', 'wapas', 'చెల్లించాడు', 'చెల్లించింది', 'ఇచ్చారు', 'ఇచ్చాడు'],
  query: ['who', 'money', 'less', 'under', 'below', 'owe', 'owes', 'own', 'owns', 'owed', 'owing', 'due', 'debtor', 'debtors', 'pending', 'balance', 'baaki', 'baki', 'evaru', 'kiske', 'yaar', 'kitna', 'entha', 'బాకీ', 'ఎంత'],
  correction: ['undo', 'mistake', 'galat', 'tappu', 'thappu', 'change', 'correct', 'instead'],
  reminders: ['whatsapp', 'reminder', 'reminders', 'send', 'bhej', 'pampu', 'annalu', 'annuppu', 'anuppu']
};

const SPEECH = {
  'en-IN': {
    low: 'The command was unclear. Please repeat it.',
    ambiguous: n => `I found more than one matching customer: ${n}. Which one did you mean?`,
    added: (name, amount, balance) => `Added ₹${amount} to ${name}'s account. New balance ₹${balance}.`,
    paid: (name, amount, balance) => `Recorded ₹${amount} from ${name}. Remaining balance ₹${balance}.`,
    query: rows => rows.length ? `Pending balances: ${rows.map(x => `${x.name}, ₹${x.balance}`).join('; ')}.` : 'No pending balances.',
    oneBalance: (name, balance) => `${name}'s pending balance is ₹${balance}.`,
    totalBalance: amount => `Total pending credit across the khata is ₹${amount}.`,
    customerNotFound: name => `I could not find ${name} in the khata. Add the customer first or repeat the name.`,
    undo: 'Undid the last ledger entry.', correction: 'Updated the last entry.', reminders: 'Demo WhatsApp reminders are ready to send.',
    deleteEntry: name => `Removed ${name}'s latest ledger entry. The customer account remains.`,
    noEntry: name => `There is no recent ledger entry for ${name}.`,
    customerCreated: (name, amount) => amount ? `Added ${name} to the khata with an opening balance of ₹${amount}.` : `Added ${name} to the khata with a zero balance.`,
    customerExists: name => `${name} is already in the customer khata.`,
    customerName: 'Please repeat the new customer name.',
    unknown: 'I could not identify the action. Say add credit, record a payment, add a customer, or ask for a balance.'
  },
  'te-IN': {
    low: 'మాట స్పష్టంగా వినిపించలేదు. దయచేసి మళ్లీ చెప్పండి.',
    ambiguous: n => `${n} పేర్లలో ఏది కావాలో చెప్పండి.`,
    added: (name, amount, balance) => `${name} ఖాతాలో ₹${amount} జమ చేశాను. కొత్త బాకీ ₹${balance}.`,
    paid: (name, amount, balance) => `${name} నుంచి ₹${amount} అందింది. మిగిలిన బాకీ ₹${balance}.`,
    query: rows => rows.length ? `బాకీ ఉన్నవారు: ${rows.map(x => `${x.name} ₹${x.balance}`).join(', ')}.` : 'బాకీ ఏమీ లేదు.',
    oneBalance: (name, balance) => `${name} బాకీ ₹${balance}.`,
    totalBalance: amount => `ఖాతా పుస్తకంలో మొత్తం బాకీ ₹${amount}.`,
    customerNotFound: name => `${name} ఖాతా కనిపించలేదు. ముందుగా కస్టమర్‌ను జోడించండి లేదా పేరును మళ్లీ చెప్పండి.`,
    undo: 'చివరి నమోదు రద్దు చేశాను.', correction: 'చివరి నమోదును మార్చాను.', reminders: 'డెమో WhatsApp రిమైండర్లు సిద్ధంగా ఉన్నాయి.',
    deleteEntry: name => `${name} చివరి ఖాతా నమోదును తీసివేశాను. కస్టమర్ ఖాతా అలాగే ఉంది.`, noEntry: name => `${name} కోసం ఇటీవలి నమోదు లేదు.`,
    customerCreated: (name, amount) => amount ? `${name} పేరుతో కొత్త ఖాతా తెరిచాను. ప్రారంభ బాకీ ₹${amount}.` : `${name} పేరుతో కొత్త ఖాతా తెరిచాను.`,
    customerExists: name => `${name} పేరు ఇప్పటికే ఖాతాలో ఉంది.`, customerName: 'కొత్త కస్టమర్ పేరు మళ్లీ చెప్పండి.', unknown: 'ఏ పని చేయాలో అర్థం కాలేదు. బాకీ జోడించండి, చెల్లింపు నమోదు చేయండి, కొత్త కస్టమర్‌ను జోడించండి లేదా బాకీ అడగండి.'
  },
  'hi-IN': {
    low: 'बात साफ़ सुनाई नहीं दी। कृपया फिर से बताएं।',
    ambiguous: n => `एक से ज़्यादा ग्राहक मिले: ${n}। कृपया सही नाम बताएं।`,
    added: (name, amount, balance) => `${name} के खाते में ₹${amount} जोड़ दिए। नया बाकी ₹${balance}।`,
    paid: (name, amount, balance) => `${name} से ₹${amount} मिले। बाकी ₹${balance}।`,
    query: rows => rows.length ? `बाकी वाले ग्राहक: ${rows.map(x => `${x.name} ₹${x.balance}`).join(', ')}।` : 'कोई बाकी नहीं है।',
    oneBalance: (name, balance) => `${name} के खाते में ₹${balance} बाकी हैं।`,
    totalBalance: amount => `खाता बही में कुल बाकी ₹${amount} है।`,
    customerNotFound: name => `${name} ग्राहक खाता नहीं मिला। पहले ग्राहक जोड़ें या नाम फिर से बताएं।`,
    undo: 'पिछली एंट्री वापस कर दी।', correction: 'पिछली एंट्री बदल दी।', reminders: 'डेमो WhatsApp रिमाइंडर भेजने के लिए तैयार हैं।',
    deleteEntry: name => `${name} की पिछली खाता एंट्री हटाई। ग्राहक का खाता बना रहेगा।`, noEntry: name => `${name} की कोई हाल की एंट्री नहीं है।`,
    customerCreated: (name, amount) => amount ? `${name} का नया खाता खोला। शुरुआती बाकी ₹${amount}।` : `${name} का नया खाता खोला।`,
    customerExists: name => `${name} पहले से ग्राहक खाते में हैं।`, customerName: 'नए ग्राहक का नाम फिर से बताएं।', unknown: 'काम समझ नहीं आया। उधार जोड़ें, भुगतान दर्ज करें, नया ग्राहक जोड़ें या बाकी पूछें।'
  },
  'ta-IN': {
    low: 'பேச்சு தெளிவாகக் கேட்கவில்லை. மீண்டும் சொல்லுங்கள்.',
    ambiguous: n => `ஒன்றுக்கு மேற்பட்ட வாடிக்கையாளர்கள்: ${n}. சரியான பெயரைச் சொல்லுங்கள்.`,
    added: (name, amount, balance) => `${name} கணக்கில் ₹${amount} சேர்த்தேன். புதிய நிலுவை ₹${balance}.`,
    paid: (name, amount, balance) => `${name} ₹${amount} செலுத்தினார். மீதம் ₹${balance}.`,
    query: rows => rows.length ? `நிலுவை உள்ளவர்கள்: ${rows.map(x => `${x.name} ₹${x.balance}`).join(', ')}.` : 'நிலுவை இல்லை.',
    oneBalance: (name, balance) => `${name} கணக்கில் ₹${balance} நிலுவை.`,
    totalBalance: amount => `கணக்கு புத்தகத்தில் மொத்த நிலுவை ₹${amount}.`,
    customerNotFound: name => `${name} வாடிக்கையாளர் கணக்கு கிடைக்கவில்லை. முதலில் சேர்க்கவும் அல்லது பெயரை மீண்டும் சொல்லவும்.`,
    undo: 'கடைசி பதிவை நீக்கினேன்.', correction: 'கடைசி பதிவை மாற்றினேன்.', reminders: 'டெமோ WhatsApp நினைவூட்டல்கள் தயார்.',
    deleteEntry: name => `${name} கடைசி கணக்கு பதிவை நீக்கினேன். வாடிக்கையாளர் கணக்கு தொடரும்.`, noEntry: name => `${name}க்கு சமீபத்திய பதிவு இல்லை.`,
    customerCreated: (name, amount) => amount ? `${name} பெயரில் புதிய கணக்கு தொடங்கியது. தொடக்க நிலுவை ₹${amount}.` : `${name} பெயரில் புதிய கணக்கு தொடங்கியது.`,
    customerExists: name => `${name} ஏற்கனவே வாடிக்கையாளர் கணக்கில் உள்ளார்.`, customerName: 'புதிய வாடிக்கையாளர் பெயரை மீண்டும் சொல்லுங்கள்.', unknown: 'எந்த செயல் என்று புரியவில்லை. கடன் சேர்க்கவும், பணம் பெற்றதைப் பதிவு செய்யவும், புதிய வாடிக்கையாளரைச் சேர்க்கவும் அல்லது நிலுவையைக் கேட்கவும்.'
  }
};

function normalizeText(value) {
  // NFC preserves native-script vowel signs (NFKD would drop/split them and
  // make Telugu or Tamil transcripts impossible to match).
  return String(value || '').toLowerCase().normalize('NFC')
    .replace(/₹/g, ' inr ').replace(/,/g, ' ').replace(/[^\p{L}\p{M}\p{N}\s.-]/gu, ' ')
    .replace(/\s+/g, ' ').trim();
}

function canonicalName(value) {
  const normalized = normalizeText(value).replace(/\b(garu|ji|uncle|aunty|anna|akka|bhai|sahab|sir|madam)\b/g, '')
    .replace(/(?:గారు|జీ)$/u, '').trim();
  const commonNativeNames = {
    'रामू': 'ramu', 'रमू': 'ramu', 'రాము': 'ramu', 'రమేష్': 'ramesh',
    'రాజు': 'raju', 'రాజు భాయ్': 'raju', 'అనిత': 'anitha'
  };
  return commonNativeNames[normalized] || normalized;
}

function levenshtein(a, b) {
  const left = canonicalName(a);
  const right = canonicalName(b);
  const row = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (left[i - 1] === right[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[right.length];
}

function phoneticForm(value) {
  return canonicalName(value).replace(/sh/g, 's').replace(/v/g, 'w')
    .replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/[aeiou]+$/g, '');
}

function similarityDistance(a, b) {
  const direct = levenshtein(a, b);
  return Math.min(direct, levenshtein(phoneticForm(a), phoneticForm(b)));
}

function matchCustomer(name, customers) {
  if (!name || !Array.isArray(customers)) return { customer: null, candidates: [] };
  const wanted = canonicalName(name);
  const ranked = customers.map(customer => {
    const target = canonicalName(customer.name);
    let distance = similarityDistance(wanted, target);
    // Short names such as Ramu and Raju can differ by one real phoneme, so only
    // accept an exact or explicitly normalized phonetic match below five chars.
    if (Math.min(wanted.length, target.length) < 5 && wanted !== target && phoneticForm(wanted) !== phoneticForm(target)) distance = Infinity;
    return { customer, distance };
  })
    .sort((a, b) => a.distance - b.distance);
  if (!ranked.length || ranked[0].distance > 2) return { customer: null, candidates: [] };
  const closest = ranked.filter(x => x.distance === ranked[0].distance);
  if (closest.length > 1) return { customer: null, candidates: closest.map(x => x.customer) };
  return { customer: ranked[0].customer, candidates: [] };
}

function numberTokenValue(token) {
  const cleaned = String(token).replace(/[.,;!?]+$/g, '');
  if (/^\d+(?:\.\d+)?$/.test(cleaned)) return Number(cleaned);
  return NUMBER_WORDS[cleaned];
}

function parseNumberSequence(tokens) {
  let total = 0;
  let group = 0;
  let found = false;
  for (const token of tokens) {
    const value = numberTokenValue(token);
    if (value === undefined) continue;
    found = true;
    if (value === 1000) { total += (group || 1) * 1000; group = 0; }
    else if (value === 100) group = (group || 1) * 100;
    else if (value >= 20 && value < 100) group += value;
    else group += value;
  }
  return found ? total + group : null;
}

function extractAmounts(text) {
  const tokens = normalizeText(text).split(' ');
  const itemAliases = new Set(Object.values(ITEMS).flat());
  const unitWords = new Set(['kg', 'kilo', 'kilos', 'liter', 'litre', 'liters', 'litres', 'g', 'gram', 'grams', 'packet', 'packets']);
  const amountWords = new Set(['rupee', 'rupees', 'rupaye', 'rs', 'inr', 'amount']);
  const amounts = [];
  for (let i = 0; i < tokens.length;) {
    if (numberTokenValue(tokens[i]) === undefined) { i += 1; continue; }
    const start = i;
    const run = [];
    while (i < tokens.length && numberTokenValue(tokens[i]) !== undefined) run.push(tokens[i++]);
    const prev = tokens[start - 1] || '';
    const next = tokens[i] || '';
    const aroundItem = itemAliases.has(prev) || itemAliases.has(next) || unitWords.has(prev) || unitWords.has(next);
    const currency = amountWords.has(prev) || amountWords.has(next) || prev === '₹';
    if (currency || !aroundItem) amounts.push({ value: parseNumberSequence(run), index: start });
  }
  return amounts;
}

function extractItemNames(text) {
  const tokens = normalizeText(text).split(' ');
  const found = [];
  for (const [item, aliases] of Object.entries(ITEMS)) {
    if (aliases.some(alias => tokens.includes(alias))) found.push(item);
  }
  return found;
}

function inferIntent(text) {
  const words = normalizeText(text).split(' ').map(word => word.replace(/[.,;!?]+$/g, ''));
  const has = list => list.some(word => words.includes(word));
  if (/(?:new customer|add (?:a )?customer|create (?:a )?customer|కొత్త.*(?:కస్టమర్|ఖాతా|పేరు)|కొత్త కస్టమర్|नया.*(?:कस्टमर|ग्राहक|खाता)|नई.*(?:कस्टमर|ग्राहक|खाता))/u.test(text)) return 'CREATE_CUSTOMER';
  if (/(?:what is|how much is|what's|whats) the amount to be paid by|amount payable by|amount owed by|amount due from/u.test(text)) return 'QUERY_BALANCE';
  if (has(['delete', 'remove', 'erase']) && has(['record', 'entry', 'transaction'])) return 'DELETE_RECORD';
  if (has(INTENT_WORDS.correction)) return 'CORRECT_LAST';
  if (has(INTENT_WORDS.reminders)) return 'SEND_REMINDERS';
  if (has(INTENT_WORDS.payment)) return 'RECORD_PAYMENT';
  if (has(INTENT_WORDS.query)) return 'QUERY_BALANCE';
  if (has(INTENT_WORDS.add)) return 'ADD_CREDIT';
  return 'UNKNOWN';
}

function extractNewCustomerName(text) {
  const nativeHindi = text.match(/नाम\s+([\p{Script=Devanagari}\p{M}]+)(?=\s|$)/u);
  if (nativeHindi) return nativeHindi[1];
  const nativeTelugu = text.match(/పే[^\s]*\s+([\p{Script=Telugu}\p{M}]+)(?=\s|$)/u);
  if (nativeTelugu && !['విత్', 'తో', 'మరియు'].includes(nativeTelugu[1])) return nativeTelugu[1];
  const labeledEnglish = text.match(/(?:new customer|customer)\s+name(?:\s+is)?\s+(.+?)(?=\s+(?:had|has|is|into|in|with|for|at|starting|balance|credit|of)\b|$)/i);
  if (labeledEnglish) return labeledEnglish[1].replace(/\s+/g, ' ').trim()
    .replace(/(^|\s)(\p{L})/gu, (_match, space, letter) => `${space}${letter.toUpperCase()}`);
  const latin = text.match(/(?:new customer|add (?:a )?customer|create (?:a )?customer|customer named|customer name)\s+(.+?)(?=\s+(?:with|for|at|starting|balance|credit)\b|$)/i);
  if (latin) return latin[1].replace(/\s+/g, ' ').trim()
    .replace(/(^|\s)(\p{L})/gu, (_match, space, letter) => `${space}${letter.toUpperCase()}`);
  return null;
}

function extractCustomerName(text, customers) {
  const normalized = normalizeText(text);
  for (const customer of customers || []) {
    const name = normalizeText(customer.name);
    const base = canonicalName(name);
    if (normalized.includes(name) || (base && normalized.includes(base))) return customer.name;
  }
  // Speech recognition often joins an Indian honorific to a name ("Sharmaji",
  // "Rameshgaru"). Try nearby tokens and honorific-stripped forms against the
  // known ledger customers before falling back to positional name extraction.
  const transcriptWords = normalized.split(' ');
  for (let index = 0; index < transcriptWords.length; index += 1) {
    const word = transcriptWords[index];
    const forms = [word];
    for (const postposition of ['ke', 'ki', 'ka', 'ko']) {
      if (word.length > postposition.length + 2 && word.endsWith(postposition)) {
        forms.push(word.slice(0, -postposition.length));
      }
    }
    for (const honorific of HONORIFICS) {
      if (word.length > honorific.length + 2 && word.endsWith(honorific)) {
        forms.push(word.slice(0, -honorific.length));
      }
    }
    if (transcriptWords[index + 1]) forms.push(`${word} ${transcriptWords[index + 1]}`);
    for (const form of forms) {
      const possible = matchCustomer(form, customers);
      if (possible.customer) return possible.customer.name;
      if (possible.candidates.length) return form;
    }
  }
  // Take the words before known ledger verbs, excluding quantity/item words.
  const words = normalized.split(' ');
  const stops = new Set([...INTENT_WORDS.add, ...INTENT_WORDS.payment, 'account', 'lo', 'khate', 'mein', 'me', 'ke', 'ki', 'ko', 'ka', 'for', 'to', 'on', 'and']);
  const units = new Set([...Object.values(ITEMS).flat(), 'kg', 'kilo', 'liter', 'litre', 'rupees', 'rupaye', 'rupee', 'rs', '₹']);
  const nameWords = [];
  for (const word of words) {
    if (stops.has(word) || units.has(word) || numberTokenValue(word) !== undefined) break;
    if (!HONORIFICS.includes(word)) nameWords.push(word);
  }
  return nameWords.join(' ');
}

function amountForResponse(amount) { return Math.round(Number(amount) || 0); }

function parseVoiceCommand(transcript, customers = [], options = {}) {
  const lang = LANGUAGES.includes(options.lang) ? options.lang : 'en-IN';
  const speech = SPEECH[lang];
  const confidence = options.confidence == null ? 1 : Number(options.confidence);
  const base = { intent: 'UNKNOWN', status: 'OK', speechResponse: '', customer: null, amount: null, items: [], candidates: [] };
  const text = normalizeText(transcript);
  if (!text) return { ...base, status: 'NEEDS_CLARIFICATION', speechResponse: speech.unknown };
  let intent = inferIntent(text);
  // Simulated shop noise should protect ledger-changing commands, while still
  // allowing read-only balance questions to work. Real low ASR confidence is
  // honored for every intent because even a read-only query could name the
  // wrong customer.
  if (confidence < 0.6 || (options.simulatedNoise === true && (intent !== 'QUERY_BALANCE' && intent !== 'SEND_REMINDERS'))) {
    return { ...base, status: 'LOW_CONFIDENCE', speechResponse: speech.low };
  }
  const items = extractItemNames(text);
  const amounts = extractAmounts(text);
  // In a correction such as “430 instead of 340”, the new value comes first.
  const amount = amounts.length ? (intent === 'CORRECT_LAST' ? amounts[0].value : amounts[amounts.length - 1].value) : null;
  if (intent === 'UNKNOWN') {
    // Keep the prototype's convenient implicit-credit shortcut only when both
    // a known ledger customer and a positive amount are confidently present.
    const impliedName = extractCustomerName(text, customers);
    const impliedMatch = matchCustomer(impliedName, customers);
    if (impliedMatch.customer && amount != null && amount > 0) intent = 'ADD_CREDIT';
    else return { ...base, intent, status: 'NEEDS_CLARIFICATION', speechResponse: speech.unknown };
  }
  if (intent === 'CREATE_CUSTOMER') {
    const customerName = extractNewCustomerName(text);
    if (!customerName) return { ...base, intent, status: 'NEEDS_CLARIFICATION', speechResponse: speech.customerName };
    const existing = customers.find(customer => canonicalName(customer.name) === canonicalName(customerName));
    if (existing) return { ...base, intent, status: 'CUSTOMER_EXISTS', customer: existing.name, speechResponse: speech.customerExists(existing.name) };
    const openingBalance = amount == null ? 0 : Math.max(0, amount);
    return { ...base, intent, status: 'CREATE_REQUEST', customer: customerName, amount: openingBalance, items, speechResponse: speech.customerCreated(customerName, openingBalance) };
  }
  if (intent === 'QUERY_BALANCE') {
    const rows = customers.map(c => ({ name: c.name, balance: Number(c.balance) || 0 }))
      .filter(c => c.balance > 0).sort((a, b) => b.balance - a.balance);
    const questionLeads = new Set(['who', 'which', 'what', 'how', 'evaru', 'kiske', 'kitna', 'pending', 'balance', 'show', 'list', 'tell', 'please']);
    const firstWord = text.split(' ')[0];
    const spokenName = extractCustomerName(text, customers);
    if (spokenName) {
      const matched = matchCustomer(spokenName, customers);
      if (matched.candidates.length) {
        const candidateNames = matched.candidates.map(c => c.name).join(' and ');
        const response = typeof speech.ambiguous === 'function' ? speech.ambiguous(candidateNames) : speech.ambiguous;
        return { ...base, intent, status: 'AMBIGUOUS_NAME', candidates: matched.candidates, speechResponse: response };
      }
      if (matched.customer) {
        const customer = matched.customer;
        const balance = Math.max(0, Number(customer.balance) || 0);
        return { ...base, intent, customer: customer.name, customers: [{ name: customer.name, balance }], speechResponse: speech.oneBalance(customer.name, balance) };
      }
      if (!questionLeads.has(firstWord)) return { ...base, intent, status: 'CUSTOMER_NOT_FOUND', customer: spokenName, speechResponse: speech.customerNotFound(spokenName) };
    }
    const threshold = text.match(/(more than|over|above|less than|under|below|kante ekkuva|se zyada)\s+(?:(?:inr|rs|rupees?)\s*)?(\d+)/);
    const isLowerBalance = threshold && /^(less than|under|below)$/i.test(threshold[1]);
    const filtered = threshold
      ? rows.filter(c => isLowerBalance ? c.balance < Number(threshold[2]) : c.balance > Number(threshold[2]))
      : rows;
    if (/(?:\btotal\b|\bsum\b|\bcombined\b|\baltogether\b|మొత్తం|कुल|மொத்த)/u.test(text)) {
      const total = filtered.reduce((sum, customer) => sum + customer.balance, 0);
      return { ...base, intent, totalPending: total, customers: [], speechResponse: speech.totalBalance(total) };
    }
    return { ...base, intent, customers: filtered, speechResponse: speech.query(filtered) };
  }
  if (intent === 'CORRECT_LAST') return { ...base, intent, status: 'CORRECTION_REQUEST', amount, speechResponse: amount == null ? speech.undo : speech.correction };
  if (intent === 'SEND_REMINDERS') return { ...base, intent, speechResponse: speech.reminders };
  const name = extractCustomerName(text, customers);
  const matched = matchCustomer(name, customers);
  if (matched.candidates.length) {
    const candidateNames = matched.candidates.map(c => c.name).join(' and ');
    const response = typeof speech.ambiguous === 'function' ? speech.ambiguous(candidateNames) : speech.ambiguous;
    return { ...base, intent, status: 'AMBIGUOUS_NAME', candidates: matched.candidates, speechResponse: response };
  }
  if (intent === 'DELETE_RECORD') {
    if (!matched.customer) return { ...base, intent, status: 'NEEDS_CLARIFICATION', speechResponse: speech.unknown };
    return { ...base, intent, status: 'DELETE_REQUEST', customer: matched.customer.name, speechResponse: speech.deleteEntry(matched.customer.name), notFoundResponse: speech.noEntry(matched.customer.name) };
  }
  if (!matched.customer || amount == null || amount <= 0) {
    return { ...base, intent, status: 'NEEDS_CLARIFICATION', speechResponse: speech.unknown };
  }
  const customer = matched.customer;
  const balance = Math.max(0, Number(customer.balance) || 0);
  const next = intent === 'RECORD_PAYMENT' ? Math.max(0, balance - amount) : balance + amount;
  const response = intent === 'RECORD_PAYMENT'
    ? speech.paid(customer.name, amountForResponse(amount), amountForResponse(next))
    : speech.added(customer.name, amountForResponse(amount), amountForResponse(next));
  return { ...base, intent, status: 'OK', customer: customer.name, amount, items, speechResponse: response };
}

module.exports = {
  LANGUAGES, NUMBER_WORDS, ITEMS, normalizeText, canonicalName, levenshtein,
  phoneticForm, similarityDistance, matchCustomer, parseNumberSequence,
  extractAmounts, extractItemNames, inferIntent, extractCustomerName, parseVoiceCommand
};
