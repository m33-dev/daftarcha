// Supabase Edge Function: parse-voice (v8.0 Store OS)
// Proxies shopkeeper voice notes (Tajik, Russian, mixed speech) to Gemini API
// without ever exposing GEMINI_API_KEY to the frontend.

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

interface CustomerHint {
  id: string;
  name: string;
}

interface ProductHint {
  id: string;
  name: string;
  sell_price?: number;
  unit?: 'pcs' | 'kg' | 'l' | 'pack';
}

interface ParseVoiceRequest {
  audioBase64?: string;
  mimeType?: string;
  customers?: CustomerHint[];
  products?: ProductHint[];
  language?: 'tg' | 'ru';
}

type VoiceIntent =
  | 'sale'
  | 'debt'
  | 'payment'
  | 'cash_income'
  | 'cash_expense'
  | 'restock'
  | 'shopping_list'
  | 'product_return'
  | 'unknown';
type VoicePaymentMethod = 'cash' | 'qr_card';
type ReturnCondition = 'restock' | 'defect';

interface ParsedVoiceItem {
  product_id: string | null;
  name: string;
  qty: number;
  unit?: 'pcs' | 'kg' | 'l' | 'pack';
  unit_price?: number | null;
  condition?: ReturnCondition;
}

interface ParsedVoiceResult {
  transcript: string;
  intent: VoiceIntent;
  matched_customer_id: string | null;
  customer_name: string | null;
  amount: number | null;
  discount_percent: number | null;
  discount_amount: number | null;
  payment_method: VoicePaymentMethod;
  items: ParsedVoiceItem[];
  return_condition: ReturnCondition;
  comment: string;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_AUDIO_BASE64_LENGTH = 6 * 1024 * 1024;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function buildSystemInstruction(
  customers: CustomerHint[],
  products: ProductHint[],
  language: 'tg' | 'ru',
): string {
  const customerListText =
    customers.length > 0
      ? customers
          .slice(0, 200)
          .map((c) => `- id: "${c.id}", name: "${c.name.replace(/"/g, '\\"')}"`)
          .join('\n')
      : '(empty list)';

  const productListText =
    products.length > 0
      ? products
          .slice(0, 250)
          .map(
            (p) =>
              `- id: "${p.id}", name: "${p.name.replace(/"/g, '\\"')}", price: ${p.sell_price ?? 0}, unit: "${p.unit ?? 'pcs'}"`,
          )
          .join('\n')
      : '(empty list)';

  return `You are a voice Store OS assistant for "Daftarcha", a neighborhood shop bookkeeping & inventory app in Tajikistan.
The shopkeeper speaks Tajik (Тоҷикӣ), Russian (Русский), or mixed Tajik-Russian colloquial speech.
Default UI language: "${language}".

Known customers in this shop:
${customerListText}

Known warehouse products in this shop:
${productListText}

Classify the voice recording into ONE intent:
- "sale": immediate paid sale (optionally to a named customer, NOT debt), e.g. "Продал Фарходу 20 тетрадей за 100 сомони", "Ба Фарҳод 20 дафтар ба 100 сомонӣ фурӯхтам", "Продал 2 масла со скидкой 10%"
- "debt": customer took goods on credit / debt, e.g. "Алишер 45 сомонӣ қарз гирифт, нону равған", "Фарход взял в долг 30 сомони"
- "payment": customer paid back part or all of their debt, e.g. "Фарход вернул 100 сомони", "Алишер 50 сомонӣ қарзашро баргардонд"
- "cash_income": general cashbox income without specific products, e.g. "Касса приход 350 сомони наличными"
- "cash_expense": shop cashbox expense, e.g. "Расход 80 сомони за свет картой", "Хароҷот 150 сомонӣ барои барқ"
- "restock": warehouse stock arrival, e.g. "Пришло 50 тетрадей по 4 сомони", "Ба анбор 20 шиша равған омад"
- "shopping_list": reminder to buy at bazaar, e.g. "Запиши на базар сахар и муку", "Ба рӯйхати бозор шакар навис"
- "product_return": customer returned product(s), e.g. "Фарход вернул 2 тетради, брак", "Бозгашти 2 дафтар ба анбор"
- "unknown": unclear, silent, or unrelated

Rules:
1. Match spoken customer names against Known customers (tolerating Tajik/Russian declensions). If matched, set matched_customer_id + customer_name.
2. Match spoken product names against Known warehouse products. Populate "items" array with { product_id, name, qty, unit, unit_price }.
3. Extract numeric "amount" in Tajikistani Somoni (positive number or null). Also extract "discount_percent" (0..100 or null) and "discount_amount" (or null) if a discount is spoken.
4. Set "payment_method" to "qr_card" if QR, Alif, DC, Eskhata, card, корт, карта, перевод, интиқол is mentioned; otherwise "cash".
5. For "product_return", set "return_condition" to "defect" if брак/испорчен/вайрон/бекор is mentioned, else "restock".
6. Extract a short clean "comment" and verbatim "transcript".

Return ONLY a valid JSON object matching this exact schema:
{
  "transcript": "string",
  "intent": "sale" | "debt" | "payment" | "cash_income" | "cash_expense" | "restock" | "shopping_list" | "product_return" | "unknown",
  "matched_customer_id": "string | null",
  "customer_name": "string | null",
  "amount": number | null,
  "discount_percent": number | null,
  "discount_amount": number | null,
  "payment_method": "cash" | "qr_card",
  "items": [{ "product_id": "string | null", "name": "string", "qty": number, "unit": "pcs" | "kg" | "l" | "pack", "unit_price": number | null }],
  "return_condition": "restock" | "defect",
  "comment": "string"
}`;
}

function sanitizeParsedResult(
  raw: Record<string, unknown>,
  validCustomerIds: Set<string>,
  validProductIds: Set<string>,
): ParsedVoiceResult {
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
  const rawIntent = typeof raw.intent === 'string' ? (raw.intent as VoiceIntent) : 'unknown';
  const intent: VoiceIntent = validIntents.includes(rawIntent) ? rawIntent : 'unknown';

  const rawCustomerId =
    typeof raw.matched_customer_id === 'string' && validCustomerIds.has(raw.matched_customer_id)
      ? raw.matched_customer_id
      : null;

  const customerName =
    typeof raw.customer_name === 'string' && raw.customer_name.trim().length > 0
      ? raw.customer_name.trim().slice(0, 80)
      : null;

  const parsePosNum = (v: unknown): number | null => {
    const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN;
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
  };

  const amount = parsePosNum(raw.amount);
  const discountPercent = parsePosNum(raw.discount_percent);
  const discountAmount = parsePosNum(raw.discount_amount);

  const paymentMethod: VoicePaymentMethod =
    raw.payment_method === 'qr_card' ? 'qr_card' : 'cash';
  const returnCondition: ReturnCondition =
    raw.return_condition === 'defect' ? 'defect' : 'restock';

  const items: ParsedVoiceItem[] = Array.isArray(raw.items)
    ? raw.items
        .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
        .map((it) => {
          const pid =
            typeof it.product_id === 'string' && validProductIds.has(it.product_id)
              ? it.product_id
              : null;
          const name = typeof it.name === 'string' ? it.name.trim().slice(0, 80) : '';
          const qty = parsePosNum(it.qty) ?? 1;
          const unit =
            it.unit === 'kg' || it.unit === 'l' || it.unit === 'pack' ? it.unit : 'pcs';
          const unitPrice = parsePosNum(it.unit_price);
          return { product_id: pid, name, qty, unit, unit_price: unitPrice };
        })
        .filter((it) => it.name.length > 0)
        .slice(0, 20)
    : [];

  const transcript =
    typeof raw.transcript === 'string' ? raw.transcript.trim().slice(0, 500) : '';
  const comment = typeof raw.comment === 'string' ? raw.comment.trim().slice(0, 140) : '';

  return {
    transcript,
    intent,
    matched_customer_id: rawCustomerId,
    customer_name: customerName,
    amount,
    discount_percent: discountPercent,
    discount_amount: discountAmount,
    payment_method: paymentMethod,
    items,
    return_condition: returnCondition,
    comment,
  };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return jsonResponse({ error: 'GEMINI_API_KEY is not configured on server' }, 503);
  }

  let body: ParseVoiceRequest;
  try {
    body = (await req.json()) as ParseVoiceRequest;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  const mimeType =
    typeof body.mimeType === 'string' && body.mimeType.trim().startsWith('audio/')
      ? body.mimeType.split(';')[0].trim()
      : 'audio/webm';
  const language: 'tg' | 'ru' = body.language === 'ru' ? 'ru' : 'tg';
  const customers: CustomerHint[] = Array.isArray(body.customers)
    ? body.customers
        .filter(
          (c): c is CustomerHint =>
            Boolean(c) && typeof c.id === 'string' && typeof c.name === 'string',
        )
        .slice(0, 200)
    : [];
  const products: ProductHint[] = Array.isArray(body.products)
    ? body.products
        .filter(
          (p): p is ProductHint =>
            Boolean(p) && typeof p.id === 'string' && typeof p.name === 'string',
        )
        .slice(0, 250)
    : [];

  if (!audioBase64) {
    return jsonResponse({ error: 'audioBase64 is required' }, 400);
  }
  if (audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
    return jsonResponse({ error: 'Audio payload is too large' }, 413);
  }

  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const geminiPayload = {
    systemInstruction: {
      parts: [{ text: buildSystemInstruction(customers, products, language) }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          {
            text: 'Transcribe and parse this shopkeeper voice command into the strict JSON schema.',
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  };

  try {
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(geminiPayload),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return jsonResponse(
        { error: 'Gemini API request failed', status: geminiRes.status, detail: errText.slice(0, 300) },
        502,
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!rawText) {
      return jsonResponse({ error: 'Empty response from Gemini API' }, 502);
    }

    const cleanedJson = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');

    const parsedRaw = JSON.parse(cleanedJson) as Record<string, unknown>;
    const validIds = new Set(customers.map((c) => c.id));
    const validProductIds = new Set(products.map((p) => p.id));
    const result = sanitizeParsedResult(parsedRaw, validIds, validProductIds);

    return jsonResponse(result, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse({ error: message }, 500);
  }
});
