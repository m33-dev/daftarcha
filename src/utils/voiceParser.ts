import { IS_DEMO_MODE, supabase } from '../lib/supabase';
import type {
  CashCategory,
  Customer,
  Language,
  ParsedVoiceItem,
  ParsedVoiceResult,
  PaymentMethod,
  Product,
  ReturnCondition,
  VoiceIntent,
} from '../types';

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
    .replace(/[^a-zа-я0-9\s%]/g, ' ')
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
  'продал',
  'продала',
  'фурухтам',
  'фурухт',
  'бозгашт',
  'возврат',
  'брак',
  'базар',
  'бозор',
  'анбор',
  'склад',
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
  products: Product[] = [],
): ParsedVoiceResult {
  const transcript = rawText.trim();
  const norm = normalizeFuzzy(transcript);

  // Discount percent detection (e.g. "скидка 10%", "тахфиф 5%")
  const discountPctMatch = norm.match(/(?:скидк\w*|тахфиф)\s*(\d{1,2})\s*%?/);
  const discountPercent = discountPctMatch ? Number(discountPctMatch[1]) : null;

  // Match warehouse products mentioned in text
  const matchedItems: ParsedVoiceItem[] = [];
  for (const product of products) {
    const pNorm = normalizeFuzzy(product.name);
    if (!pNorm) continue;
    const pFirst = pNorm.split(' ')[0];
    if (!pFirst || pFirst.length < 3) continue;
    const stem = pFirst.slice(0, Math.max(4, pFirst.length - 1));
    if (norm.includes(stem)) {
      // Try to extract quantity right before the product stem
      const qtyRegex = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s+(?:\\S+\\s+)?${stem}`);
      const qtyMatch = norm.match(qtyRegex);
      const qty = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) : 1;
      matchedItems.push({
        product_id: product.id,
        name: product.name,
        qty: Number.isFinite(qty) && qty > 0 ? qty : 1,
        unit: product.unit,
        unit_price: product.sell_price,
      });
    }
  }

  // Extract monetary amount: prefer number right before "сомон/с" or after "за/ба"
  let amount: number | null = null;
  const somoniMatch = norm.match(/(\d{1,7}(?:[.,]\d{1,2})?)\s*(?:сомон\w*|с\b)/);
  if (somoniMatch) {
    const v = Number(somoniMatch[1].replace(',', '.'));
    if (Number.isFinite(v) && v > 0) amount = Math.round(v * 100) / 100;
  }
  if (amount === null) {
    const afterPricePrep = norm.match(/(?:\bза\b|\bба\b)\s+(\d{1,7}(?:[.,]\d{1,2})?)/);
    if (afterPricePrep) {
      const v = Number(afterPricePrep[1].replace(',', '.'));
      if (Number.isFinite(v) && v > 0) amount = Math.round(v * 100) / 100;
    }
  }
  if (amount === null && matchedItems.length > 0) {
    const calc = matchedItems.reduce((s, i) => s + i.qty * (i.unit_price ?? 0), 0);
    if (calc > 0) {
      const disc = discountPercent ? (calc * discountPercent) / 100 : 0;
      amount = Math.round((calc - disc) * 100) / 100;
    }
  }
  if (amount === null) {
    const amountMatches = transcript.match(/\b\d{1,7}(?:[.,]\d{1,2})?\b/g) ?? [];
    for (const token of amountMatches) {
      const val = Number(token.replace(',', '.'));
      if (Number.isFinite(val) && val > 0 && val < 10_000_000) {
        amount = Math.round(val * 100) / 100;
        break;
      }
    }
  }

  const isQrOrCard =
    /(qr|alif|алиф|\bdc\b|дс|карт|корт|перевод|интикол|эсхата|безнал)/i.test(norm);
  const paymentMethod: PaymentMethod = isQrOrCard ? 'qr_card' : 'cash';

  const isDefect = /(брак|испорч|вайрон|бекор|срок)/.test(norm);
  const returnCondition: ReturnCondition = isDefect ? 'defect' : 'restock';

  // Intent detection (v8.0 Store OS priority)
  const hasShoppingList = /(базар|бозор|список заку|руйхат)/.test(norm);
  const hasRestock = /(пришло на склад|приход на склад|воридот ба анбор|ба анбор .* омад)/.test(norm);
  const hasProductReturn =
    /(бозгашт|возврат|брак)/.test(norm) ||
    (/(вернул|вернула|баргардонд)/.test(norm) && matchedItems.length > 0);
  const hasSale = /(продал|продала|фурухтам|фурухт|харид)/.test(norm);
  const hasCashExpense =
    /(расход|харочот|аренда|ичора|зарплат|маош|за свет|барои барк|коммунал|закуп)/.test(norm);
  const hasCashIncome = /(касса|хазина|приход|даромад|выручк|савдо)/.test(norm);
  const hasPayment =
    /(вернул|вернула|баргардонд|оплатил|оплатила|отдал|отдала|погасил|пардохт|\bдод\b)/.test(norm);
  const hasDebt = /(долг|карз|взял|взяла|гирифт|навис|написат)/.test(norm);

  let intent: VoiceIntent = 'unknown';
  if (hasShoppingList) {
    intent = 'shopping_list';
  } else if (hasProductReturn) {
    intent = 'product_return';
  } else if (hasRestock) {
    intent = 'restock';
  } else if (hasSale && !hasDebt) {
    intent = 'sale';
  } else if (hasCashExpense && !hasDebt && !hasPayment) {
    intent = 'cash_expense';
  } else if (hasCashIncome && !hasDebt && !hasPayment) {
    intent = 'cash_income';
  } else if (hasPayment) {
    intent = 'payment';
  } else if (hasDebt) {
    intent = 'debt';
  }

  // Match existing customer
  let matchedCustomer: Customer | null = null;
  if (intent !== 'cash_income' && intent !== 'cash_expense' && intent !== 'shopping_list') {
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

  if (intent === 'unknown' && matchedCustomer && amount) {
    intent = 'debt';
  }

  let extractedCustomerName: string | null = matchedCustomer ? matchedCustomer.name : null;
  if (!matchedCustomer && (intent === 'debt' || intent === 'payment' || intent === 'sale')) {
    const rawTokens = transcript
      .replace(/[.,!?:;«»"]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    for (const tok of rawTokens) {
      if (/^\d/.test(tok)) continue;
      const tokNorm = normalizeFuzzy(tok);
      if (tokNorm.length >= 3 && !STOP_WORDS.has(tokNorm)) {
        extractedCustomerName = tok.charAt(0).toUpperCase() + tok.slice(1);
        break;
      }
    }
  }

  // Build concise comment
  let comment = '';
  if (matchedItems.length > 0) {
    comment = matchedItems.map((i) => `${i.name} × ${i.qty}`).join(', ');
  } else if (intent === 'shopping_list') {
    comment = transcript.replace(/(запиши|на базар|ба бозор|ба рӯйхати бозор|навис)/gi, '').trim();
  } else {
    const commentParts = transcript
      .replace(/[.,!?:;«»"]/g, ' ')
      .split(/\s+/)
      .filter((tok) => {
        if (/^\d/.test(tok)) return false;
        const tn = normalizeFuzzy(tok);
        if (!tn || STOP_WORDS.has(tn)) return false;
        if (extractedCustomerName && normalizeFuzzy(extractedCustomerName).startsWith(tn.slice(0, 4))) {
          return false;
        }
        return true;
      });
    comment = commentParts.slice(0, 6).join(' ').trim();
  }

  return {
    transcript,
    intent,
    matched_customer_id: matchedCustomer ? matchedCustomer.id : null,
    customer_name: extractedCustomerName,
    amount,
    discount_percent: discountPercent,
    discount_amount: null,
    payment_method: paymentMethod,
    items: matchedItems,
    return_condition: returnCondition,
    comment,
    usedFallback: true,
  };
}

export function inferCashCategory(
  intent: 'cash_income' | 'cash_expense' | 'sale',
  comment: string,
): CashCategory {
  const norm = normalizeFuzzy(comment);
  if (intent === 'sale' || intent === 'cash_income') {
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

export async function parseVoiceAudioRemote(params: {
  audioBlob: Blob;
  mimeType: string;
  customers: Customer[];
  products?: Product[];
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
      products: (params.products ?? []).slice(0, 250).map((p) => ({
        id: p.id,
        name: p.name,
        sell_price: p.sell_price,
        unit: p.unit,
      })),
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
    'sale',
    'debt',
    'payment',
    'cash_income',
    'cash_expense',
    'restock',
    'shopping_list',
    'product_return',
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
    discount_percent: typeof raw.discount_percent === 'number' ? raw.discount_percent : null,
    discount_amount: typeof raw.discount_amount === 'number' ? raw.discount_amount : null,
    payment_method: raw.payment_method === 'qr_card' ? 'qr_card' : 'cash',
    items: Array.isArray(raw.items) ? (raw.items as ParsedVoiceItem[]) : [],
    return_condition: raw.return_condition === 'defect' ? 'defect' : 'restock',
    comment: typeof raw.comment === 'string' ? raw.comment : '',
    usedFallback: false,
  };
}
