import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizeTajikPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 9) {
    digits = `992${digits}`;
  }
  if (!/^992\d{9}$/.test(digits)) {
    return null;
  }
  return digits;
}

function phoneToAuthEmail(phone: string): string {
  return `${phone}@phone.daftarcha.app`;
}

function generateSixDigitCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(bytes[0] % 1_000_000).padStart(6, '0');
}

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sendWhatsAppMessage(
  phone: string,
  text: string,
): Promise<{ provider: string; sent: boolean }> {
  const provider = (Deno.env.get('WHATSAPP_PROVIDER') || 'dev').toLowerCase();

  if (provider === 'meta') {
    const token = Deno.env.get('WHATSAPP_TOKEN');
    const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
    if (!token || !phoneNumberId) {
      throw new Error('META_WHATSAPP_NOT_CONFIGURED');
    }
    const res = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phone,
        type: 'text',
        text: { body: text },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('Meta WhatsApp error:', res.status, errText);
      throw new Error('WHATSAPP_SEND_FAILED');
    }
    return { provider: 'meta', sent: true };
  }

  if (provider === 'greenapi') {
    const idInstance = Deno.env.get('GREENAPI_ID');
    const apiToken = Deno.env.get('GREENAPI_TOKEN');
    if (!idInstance || !apiToken) {
      throw new Error('GREENAPI_NOT_CONFIGURED');
    }
    const res = await fetch(
      `https://api.green-api.com/waInstance${idInstance}/sendMessage/${apiToken}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: `${phone}@c.us`,
          message: text,
        }),
      },
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('Green-API error:', res.status, errText);
      throw new Error('WHATSAPP_SEND_FAILED');
    }
    return { provider: 'greenapi', sent: true };
  }

  // Default 'dev' provider: log code locally without external HTTP request
  console.log(`[whatsapp-otp][DEV] To +${phone}: ${text}`);
  return { provider: 'dev', sent: true };
}

async function findAuthUserByEmail(
  supabaseAdmin: ReturnType<typeof createClient>,
  email: string,
): Promise<{ id: string; email?: string } | null> {
  const target = email.toLowerCase();
  let page = 1;
  const perPage = 200;
  while (page <= 10) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = data?.users ?? [];
    const match = users.find((u) => (u.email ?? '').toLowerCase() === target);
    if (match) return { id: match.id, email: match.email };
    if (users.length < perPage) break;
    page += 1;
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'SERVER_MISCONFIGURED' }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'INVALID_JSON' }, 400);
  }

  const action = String(body.action ?? '');
  const phone = normalizeTajikPhone(body.phone);
  if (!phone) {
    return jsonResponse({ error: 'INVALID_PHONE' }, 400);
  }

  const authEmail = phoneToAuthEmail(phone);

  try {
    if (action === 'send_otp') {
      const purpose = body.purpose === 'reset' ? 'reset' : body.purpose === 'register' ? 'register' : null;
      if (!purpose) {
        return jsonResponse({ error: 'INVALID_PURPOSE' }, 400);
      }
      const lang = body.lang === 'tg' ? 'tg' : 'ru';

      // Rate limit: 60s cooldown and max 5 codes per hour
      const now = Date.now();
      const oneHourAgo = new Date(now - 60 * 60 * 1000).toISOString();
      const { data: recentCodes, error: rlErr } = await supabaseAdmin
        .from('whatsapp_otp_codes')
        .select('id, created_at')
        .eq('phone', phone)
        .gte('created_at', oneHourAgo)
        .order('created_at', { ascending: false });

      if (rlErr) throw rlErr;

      if (recentCodes && recentCodes.length >= 5) {
        return jsonResponse({ error: 'RATE_LIMITED' }, 429);
      }
      if (recentCodes && recentCodes.length > 0) {
        const lastTs = Date.parse(String(recentCodes[0].created_at));
        if (Number.isFinite(lastTs) && now - lastTs < 60_000) {
          return jsonResponse({ error: 'RATE_LIMITED' }, 429);
        }
      }

      // Check existing user
      const existingUser = await findAuthUserByEmail(supabaseAdmin, authEmail);
      if (purpose === 'register' && existingUser) {
        return jsonResponse({ error: 'PHONE_ALREADY_EXISTS' }, 409);
      }
      if (purpose === 'reset' && !existingUser) {
        return jsonResponse({ error: 'PHONE_NOT_FOUND' }, 404);
      }

      const code = generateSixDigitCode();
      const codeHash = await sha256Hex(`${phone}:${purpose}:${code}`);
      const expiresAt = new Date(now + 5 * 60 * 1000).toISOString();

      const { error: insertErr } = await supabaseAdmin.from('whatsapp_otp_codes').insert({
        phone,
        purpose,
        code_hash: codeHash,
        attempts: 0,
        expires_at: expiresAt,
      });
      if (insertErr) throw insertErr;

      const messageText =
        lang === 'tg'
          ? `Дафтарча: рамзи тасдиқи шумо: ${code}. 5 дақиқа эътибор дорад.`
          : `Дафтарча: ваш код подтверждения: ${code}. Действует 5 минут.`;

      const delivery = await sendWhatsAppMessage(phone, messageText);

      const responsePayload: Record<string, unknown> = {
        ok: true,
        expiresInSec: 300,
      };
      if (delivery.provider === 'dev') {
        responsePayload.dev_code = code;
      }
      return jsonResponse(responsePayload, 200);
    }

    if (action === 'verify_register') {
      const code = String(body.code ?? '').replace(/\D/g, '');
      const password = String(body.password ?? '');
      const ownerName = typeof body.ownerName === 'string' ? body.ownerName.trim() : '';
      const shopName = typeof body.shopName === 'string' ? body.shopName.trim() : '';
      const city = typeof body.city === 'string' ? body.city.trim() : '';
      const lang = body.lang === 'tg' ? 'tg' : 'ru';

      if (password.length < 6) {
        return jsonResponse({ error: 'PASSWORD_TOO_SHORT' }, 400);
      }
      if (!shopName) {
        return jsonResponse({ error: 'SHOP_NAME_REQUIRED' }, 400);
      }
      if (code.length !== 6) {
        return jsonResponse({ error: 'INVALID_CODE' }, 400);
      }

      const { data: otpRow, error: otpErr } = await supabaseAdmin
        .from('whatsapp_otp_codes')
        .select('*')
        .eq('phone', phone)
        .eq('purpose', 'register')
        .is('consumed_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (otpErr) throw otpErr;
      if (!otpRow) {
        return jsonResponse({ error: 'INVALID_CODE' }, 400);
      }

      if (Number(otpRow.attempts ?? 0) >= 5 || Date.parse(String(otpRow.expires_at)) <= Date.now()) {
        return jsonResponse({ error: 'CODE_EXPIRED' }, 400);
      }

      const expectedHash = await sha256Hex(`${phone}:register:${code}`);
      if (expectedHash !== String(otpRow.code_hash)) {
        await supabaseAdmin
          .from('whatsapp_otp_codes')
          .update({ attempts: Number(otpRow.attempts ?? 0) + 1 })
          .eq('id', otpRow.id);
        return jsonResponse({ error: 'INVALID_CODE' }, 400);
      }

      // Mark OTP consumed
      await supabaseAdmin
        .from('whatsapp_otp_codes')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', otpRow.id);

      // Create Supabase Auth user
      const { data: createdUser, error: createUserErr } =
        await supabaseAdmin.auth.admin.createUser({
          email: authEmail,
          password,
          email_confirm: true,
          user_metadata: {
            phone: `+${phone}`,
            owner_name: ownerName || null,
            auth_method: 'whatsapp',
          },
        });

      if (createUserErr || !createdUser?.user) {
        if (createUserErr?.message?.toLowerCase().includes('already')) {
          return jsonResponse({ error: 'PHONE_ALREADY_EXISTS' }, 409);
        }
        throw createUserErr ?? new Error('USER_CREATE_FAILED');
      }

      // Create shop row with 14-day Trial Pro
      const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      const { error: shopErr } = await supabaseAdmin.from('shops').insert({
        auth_user_id: createdUser.user.id,
        name: shopName,
        owner_name: ownerName || null,
        city: city || null,
        phone: `+${phone}`,
        language: lang,
        plan: 'trial',
        trial_ends_at: trialEndsAt,
        return_window_days: 7,
      });

      if (shopErr) {
        console.error('Failed to create shop row after user creation:', shopErr);
      }

      return jsonResponse({ ok: true, authEmail }, 200);
    }

    if (action === 'verify_reset') {
      const code = String(body.code ?? '').replace(/\D/g, '');
      const newPassword = String(body.newPassword ?? '');

      if (newPassword.length < 6) {
        return jsonResponse({ error: 'PASSWORD_TOO_SHORT' }, 400);
      }
      if (code.length !== 6) {
        return jsonResponse({ error: 'INVALID_CODE' }, 400);
      }

      const { data: otpRow, error: otpErr } = await supabaseAdmin
        .from('whatsapp_otp_codes')
        .select('*')
        .eq('phone', phone)
        .eq('purpose', 'reset')
        .is('consumed_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (otpErr) throw otpErr;
      if (!otpRow) {
        return jsonResponse({ error: 'INVALID_CODE' }, 400);
      }

      if (Number(otpRow.attempts ?? 0) >= 5 || Date.parse(String(otpRow.expires_at)) <= Date.now()) {
        return jsonResponse({ error: 'CODE_EXPIRED' }, 400);
      }

      const expectedHash = await sha256Hex(`${phone}:reset:${code}`);
      if (expectedHash !== String(otpRow.code_hash)) {
        await supabaseAdmin
          .from('whatsapp_otp_codes')
          .update({ attempts: Number(otpRow.attempts ?? 0) + 1 })
          .eq('id', otpRow.id);
        return jsonResponse({ error: 'INVALID_CODE' }, 400);
      }

      const existingUser = await findAuthUserByEmail(supabaseAdmin, authEmail);
      if (!existingUser) {
        return jsonResponse({ error: 'PHONE_NOT_FOUND' }, 404);
      }

      const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
        password: newPassword,
      });
      if (updateErr) throw updateErr;

      await supabaseAdmin
        .from('whatsapp_otp_codes')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', otpRow.id);

      return jsonResponse({ ok: true, authEmail }, 200);
    }

    return jsonResponse({ error: 'UNKNOWN_ACTION' }, 400);
  } catch (err) {
    console.error('[whatsapp-otp] error:', err);
    const code = err instanceof Error ? err.message : 'INTERNAL_ERROR';
    return jsonResponse({ error: code }, 500);
  }
});
