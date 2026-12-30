// Supabase Edge Function: parse-voice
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

interface ParseVoiceRequest {
  audioBase64?: string;
  mimeType?: string;
  customers?: CustomerHint[];
  language?: 'tg' | 'ru';
}

type VoiceIntent = 'debt' | 'payment' | 'cash_income' | 'cash_expense' | 'unknown';
type VoicePaymentMethod = 'cash' | 'qr_card';

interface ParsedVoiceResult {
  transcript: string;
  intent: VoiceIntent;
  matched_customer_id: string | null;
  customer_name: string | null;
  amount: number | null;
  payment_method: VoicePaymentMethod;
  comment: string;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_AUDIO_BASE64_LENGTH = 6 * 1024 * 1024; // ~4.5 MB raw audio ceiling

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function buildSystemInstruction(customers: CustomerHint[], language: 'tg' | 'ru'): string {
  const customerListText =
    customers.length > 0
      ? customers
          .slice(0, 200)
          .map((c) => `- id: "${c.id}", name: "${c.name.replace(/"/g, '\\"')}"`)
          .join('\n')
      : '(empty list)';

  return `You are a voice ledger assistant for "Daftarcha", a neighborhood shop bookkeeping app in Tajikistan.
The shopkeeper speaks Tajik (Тоҷикӣ), Russian (Русский), or mixed Tajik-Russian colloquial speech.
Default UI language: "${language}".

Known customers in this shop:
${customerListText}

Classify the voice recording into ONE intent:
- "debt": customer took goods on credit / debt (e.g. "Алишер 45 сомонӣ қарз гирифт, нону равған", "Фарход взял в долг 30 сомони на хлеб", "Ба Мадина 60 с нависед")
- "payment": customer returned / paid back part or all of their debt (e.g. "Фарход вернул 100 сомони", "Алишер 50 сомонӣ қарзашро баргардонд", "Рустам 200 с дод")
- "cash_income": cashbox daily sales / income (e.g. "Касса приход 350 сомони наличными", "Даромад 500 сомонӣ бо QR", "Выручка 1200 сомони")
- "cash_expense": shop cashbox expense (e.g. "Расход 80 сомони за свет картой", "Хароҷот 150 сомонӣ барои барқ", "Аренда 1000 сомони наличными")
- "unknown": audio is unclear, silent, or unrelated to shop bookkeeping

Rules:
1. Match spoken customer names against the Known customers list, tolerating Tajik/Russian declensions, short names, and phonetic variants (e.g. "Фарход" / "Фарҳод", "Алишерда", "Мадинаро").
2. If matched, set "matched_customer_id" to the EXACT id from the list and "customer_name" to that customer's name. If no match exists but a customer name was spoken, set "matched_customer_id": null and "customer_name" to the clean spoken name (capitalized). For cash_income / cash_expense, set both to null.
3. Extract numeric "amount" in Tajikistani Somoni (positive number, decimals allowed, or null if not spoken).
4. Set "payment_method" to "qr_card" if QR, Alif, DC, Dushanbe City, Eskhata, card, корт, карта, перевод, интиқол is mentioned; otherwise "cash".
5. Extract a short clean "comment" (items bought or expense reason, e.g. "нону равған", "за свет"). If none, use "".
6. Put the verbatim transcription in "transcript".

Return ONLY a valid JSON object matching this exact schema:
{
  "transcript": "string",
  "intent": "debt" | "payment" | "cash_income" | "cash_expense" | "unknown",
  "matched_customer_id": "string | null",
  "customer_name": "string | null",
  "amount": number | null,
  "payment_method": "cash" | "qr_card",
  "comment": "string"
}`;
}

function sanitizeParsedResult(
  raw: Record<string, unknown>,
  validCustomerIds: Set<string>,
): ParsedVoiceResult {
  const validIntents: VoiceIntent[] = [
    'debt',
    'payment',
    'cash_income',
    'cash_expense',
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

  const numericAmount =
    typeof raw.amount === 'number'
      ? raw.amount
      : typeof raw.amount === 'string'
        ? Number(raw.amount.replace(',', '.'))
        : NaN;
  const amount =
    Number.isFinite(numericAmount) && numericAmount > 0
      ? Math.round(numericAmount * 100) / 100
      : null;

  const paymentMethod: VoicePaymentMethod =
    raw.payment_method === 'qr_card' ? 'qr_card' : 'cash';

  const transcript =
    typeof raw.transcript === 'string' ? raw.transcript.trim().slice(0, 500) : '';
  const comment = typeof raw.comment === 'string' ? raw.comment.trim().slice(0, 140) : '';

  return {
    transcript,
    intent,
    matched_customer_id: rawCustomerId,
    customer_name: customerName,
    amount,
    payment_method: paymentMethod,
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
      parts: [{ text: buildSystemInstruction(customers, language) }],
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
    const result = sanitizeParsedResult(parsedRaw, validIds);

    return jsonResponse(result, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse({ error: message }, 500);
  }
});
