import { IS_DEMO_MODE, supabase } from '../lib/supabase';
import type {
  CashCategory,
  Customer,
  Language,
  ParsedVoiceResult,
  PaymentMethod,
  VoiceIntent,
} from '../types';

/**
 * Selects the best cross-platform MediaRecorder mimeType:
 * 1. audio/webm;codecs=opus (Chrome, Android, Desktop)
 * 2. audio/mp4 (iOS Safari & Telegram on iPhone)
 * 3. audio/webm (generic fallback)
 */
export function selectSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio blob'));
    reader.readAsDataURL(blob);
  });
}

function normalizeFuzzy(text: string): string {
  return text
    .toLowerCase()
    .replace(/ҳ/g, 'х')
    .replace(/ҷ/g, 'ч')
    .replace(/қ/g, 'к')
    .replace(/ғ/g, 'г')
    .replace(/ӯ/g, 'у')
    .replace(/ӣ/g, 'и')
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'касса',
  'хазина',
  'приход',
  'даромад',
  'выручка',
  'савдо',
  'расход',
  'харочот',
  'аренда',
  'ичора',
  'долг',
  'карз',
  'взял',
  'взяла',
  'гирифт',
  'вернул',
  'вернула',
  'баргардонд',
  'пардохт',
  'оплатил',
  'оплатила',
  'отдал',
  'отдала',
  'дод',
  'сомони',
  'сомон',
  'с',
  'наличными',
  'накд',
  'картой',
  'карта',
  'корт',
  'перевод',
  'интикол',
  'за',
  'на',
  'ба',
  'аз',
  'барои',
  'бо',
  'и',
  'ва',
]);

/**
 * Deterministic bilingual (Tajik + Russian + mixed speech) parser
 * used in Demo Mode and when testing via text fallback.
 */
export function parseVoiceTextLocally(
  rawText: string,
  customers: Customer[],
): ParsedVoiceResult {
  const transcript = rawText.trim();
  const norm = normalizeFuzzy(transcript);

  // Extract first reasonable monetary amount (1..8 digits with optional decimals)
  const amountMatches = transcript.match(/\b\d{1,7}(?:[.,]\d{1,2})?\b/g) ?? [];
  let amount: number | null = null;
  for (const token of amountMatches) {
    const val = Number(token.replace(',', '.'));
    if (Number.isFinite(val) && val > 0 && val < 10_000_000) {
      amount = Math.round(val * 100) / 100;
      break;
    }
  }

  // Payment method detection
  const isQrOrCard =
    /(qr|alif|алиф|\bdc\b|дс|карт|корт|перевод|интикол|эсхата|безнал)/i.test(norm);
  const paymentMethod: PaymentMethod = isQrOrCard ? 'qr_card' : 'cash';

  // Intent detection
  const hasCashExpense =
    /(расход|харочот|аренда|ичора|зарплат|маош|за свет|барои барк|коммунал|закуп)/.test(norm);
  const hasCashIncome = /(касса|хазина|приход|даромад|выручк|савдо)/.test(norm);
  const hasPayment =
    /(вернул|вернула|баргардонд|оплатил|оплатила|отдал|отдала|погасил|пардохт|\bдод\b)/.test(norm);
  const hasDebt = /(долг|карз|взял|взяла|гирифт|навис|написат)/.test(norm);

  let intent: VoiceIntent = 'unknown';
  if (hasCashExpense && !hasDebt && !hasPayment) {
    intent = 'cash_expense';
  } else if (hasCashIncome && !hasDebt && !hasPayment) {
    intent = 'cash_income';
  } else if (hasPayment) {
    intent = 'payment';
  } else if (hasDebt) {
    intent = 'debt';
  }

  // Match existing customer by full name or first name (tolerating Tajik/Russian suffixes)
  let matchedCustomer: Customer | null = null;
  if (intent !== 'cash_income' && intent !== 'cash_expense') {
    const words = norm.split(' ').filter(Boolean);
    for (const c of customers) {
      const normName = normalizeFuzzy(c.name);
      if (!normName) continue;
      if (norm.includes(normName)) {
        matchedCustomer = c;
        break;
      }
      const firstToken = normName.split(' ')[0];
      if (firstToken && firstToken.length >= 3) {
        const stem = firstToken.slice(0, Math.max(4, firstToken.length - 1));
        if (words.some((w) => w.startsWith(stem) || firstToken.startsWith(w))) {
          matchedCustomer = c;
          break;
        }
      }
    }
  }

  // If a customer was mentioned alongside an amount without explicit keyword, default to debt
  if (intent === 'unknown' && matchedCustomer && amount) {
    intent = 'debt';
  }

  // Extract new customer name if not matched for debt/payment
  let extractedCustomerName: string | null = matchedCustomer ? matchedCustomer.name : null;
  if (!matchedCustomer && (intent === 'debt' || intent === 'payment')) {
    const rawTokens = transcript
      .replace(/[.,!?:;«»"]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    for (const token of rawTokens) {
      if (/^\d/.test(token)) break;
      const n = normalizeFuzzy(token);
      if (n.length >= 3 && !STOP_WORDS.has(n)) {
        extractedCustomerName = token.charAt(0).toUpperCase() + token.slice(1);
        break;
      }
    }
  }

  // Extract clean comment (after comma, "за ...", "барои ...", "на ...", or trailing text after amount/currency)
  let comment = '';
  const commaParts = transcript.split(',');
  if (commaParts.length > 1) {
    comment = commaParts.slice(1).join(',').trim();
  } else {
    const reasonMatch = transcript.match(/\b(?:за|барои|на)\s+([^.,;]+)/i);
    if (reasonMatch?.[1]) {
      comment = reasonMatch[1]
        .replace(/\b(картой|наличными|нақд|бо корт|бо qr|qr)\b/gi, '')
        .trim();
    }
  }

  return {
    transcript,
    intent,
    matched_customer_id: matchedCustomer?.id ?? null,
    customer_name: extractedCustomerName,
    amount,
    payment_method: paymentMethod,
    comment: comment.slice(0, 140),
    usedFallback: true,
  };
}

/**
 * Infers a sensible CashCategory from a voice expense/income comment.
 */
export function inferCashCategory(
  intent: 'cash_income' | 'cash_expense',
  comment: string,
): CashCategory {
  const norm = normalizeFuzzy(comment);
  if (intent === 'cash_income') {
    if (/(долг|карз|бозгашт|возврат)/.test(norm)) return 'debt_return';
    return 'sales';
  }
  if (/(свет|барк|об|вод|коммунал|электр)/.test(norm)) return 'utilities';
  if (/(аренд|ичора)/.test(norm)) return 'rent';
  if (/(зарплат|маош)/.test(norm)) return 'salary';
  if (/(закуп|опт|мол|товар|орд|мука)/.test(norm)) return 'wholesale';
  if (/(личн|шахси)/.test(norm)) return 'personal';
  return 'other';
}

/**
 * Sends recorded audio to Supabase Edge Function `parse-voice` (which proxies to Gemini API).
 */
export async function parseVoiceAudioRemote(params: {
  audioBlob: Blob;
  mimeType: string;
  customers: Customer[];
  language: Language;
}): Promise<ParsedVoiceResult> {
  if (IS_DEMO_MODE || !supabase) {
    throw new Error('DEMO_MODE');
  }

  const audioBase64 = await blobToBase64(params.audioBlob);
  const { data, error } = await supabase.functions.invoke('parse-voice', {
    body: {
      audioBase64,
      mimeType: params.mimeType || params.audioBlob.type || 'audio/webm',
      customers: params.customers.map((c) => ({ id: c.id, name: c.name })),
      language: params.language,
    },
  });

  if (error || !data || typeof data !== 'object') {
    throw new Error(error?.message || 'EDGE_FUNCTION_UNAVAILABLE');
  }

  const raw = data as Record<string, unknown>;
  if (typeof raw.error === 'string' && !raw.intent) {
    throw new Error(raw.error);
  }

  const validIntents: VoiceIntent[] = [
    'debt',
    'payment',
    'cash_income',
    'cash_expense',
    'unknown',
  ];
  const intent = validIntents.includes(raw.intent as VoiceIntent)
    ? (raw.intent as VoiceIntent)
    : 'unknown';

  const validIds = new Set(params.customers.map((c) => c.id));
  const matchedId =
    typeof raw.matched_customer_id === 'string' && validIds.has(raw.matched_customer_id)
      ? raw.matched_customer_id
      : null;

  const numAmount = typeof raw.amount === 'number' ? raw.amount : Number(raw.amount);

  return {
    transcript: typeof raw.transcript === 'string' ? raw.transcript : '',
    intent,
    matched_customer_id: matchedId,
    customer_name: typeof raw.customer_name === 'string' ? raw.customer_name : null,
    amount: Number.isFinite(numAmount) && numAmount > 0 ? Math.round(numAmount * 100) / 100 : null,
    payment_method: raw.payment_method === 'qr_card' ? 'qr_card' : 'cash',
    comment: typeof raw.comment === 'string' ? raw.comment : '',
    usedFallback: false,
  };
}
