# Дафтарча (Daftarcha) v5.0

Карманный помощник для владельцев небольших магазинов у дома в Таджикистане: учет долгов покупателей, касса, закупки, долги поставщикам, финансовые отчеты, контроль смены продавца, фирменные PNG-чеки с QR, **голосовой ввод операций через ИИ** и **прозрачный мини-кабинет клиента (`/c/:token`)**. Работает одновременно как **Telegram Mini App (TMA)** и офлайн-готовое **PWA**.

## Возможности v5.0
- **Голосовой ввод операций через ИИ (Таджикский + Русский + смешанная речь):** кнопка микрофона на экранах «Долги» и «Касса», кроссплатформенная запись (`MediaRecorder` с автоподбором `audio/webm` / `audio/mp4` для iOS), серверный прокси на Supabase Edge Function + Gemini API (`GEMINI_API_KEY` хранится только на сервере), обязательный экран подтверждения перед сохранением и Demo-примеры/текстовый тест без API-ключа.
- **Прозрачный мини-кабинет клиента (`/c/:token` и `?c=token`):** Read-Only страница без регистрации, работающая через `SECURITY DEFINER` RPC `get_public_customer_cabinet` (RLS таблиц остаётся полностью закрытым для `anon`). Покупатель видит баланс, дату возврата, последние 50 операций и QR/реквизиты магазина для оплаты. Владелец может отправлять ссылку в WhatsApp, отключать доступ и обновлять токен.
- **Нижняя навигация iOS Floating Liquid Glass (4 раздела):** перетаскиваемая капсула (Draggable/Scrubbable Pill на Pointer Events), Долги (`Қарзҳо`), Касса (`Хазина`), Закупки (`Харид`), Отчет (`Ҳисобот`) + Настройки и Privacy Mode в шапке.
- **Темы и Оформление:** Светлая / Тёмная (OLED) / Авто (Telegram/система), 5 акцентных цветов, 3 размера шрифта (`16px` / `17.5px` / `19px`), выбор стиля панели (Floating Glass / Классическая) и живое превью.
- **Режим «Владелец / Продавец» (4-значный PIN) и Privacy Mode:**
  - Кнопка-глазок в шапке мгновенно скрывает денежные суммы (`•••• с.`) от посторонних у прилавка.
  - Передача смены продавцу блокирует раздел «Отчет», удаление операций/клиентов, смену названия магазина, управление доступом по ссылке и экспорт базы; операции продавца помечаются тегом `Продавец / Фурӯшанда`.
- **Генератор PNG-чека (Расид) + Оплата по QR:** фирменный 2× Retina чек на HTML5 Canvas с автоматическим блоком оплаты (Alif Mobi, DC, Эсхата, Корти Миллӣ + сжатый QR-код), автоподстановка реквизитов в WhatsApp/Telegram напоминания и кнопка быстрого показа QR на кассе.
- **Обещанная дата возврата («До зарплаты / То маош»):** быстрые чипсы (`Через 3 дня`, `Через неделю`, `1-го числа`, выбор даты), автоочистка при погашении долга и баннер-напоминание «Сегодня должны вернуть» на главном экране.
- **Встроенный мини-калькулятор:** ввод выражений (`15 + 32.5 + 8`, `+`, `−`, `×`, `=`) прямо в поле суммы долга, кассы и поставщиков с живым предпросмотром итога (безопасный парсер без `eval`).
- **Офлайн-очередь (Offline Resilience):** отслеживание сети (`useNetworkStatus`), баннер офлайн-режима и автоматическая синхронизация накопленных операций при возврате интернета в режиме Supabase.
- **Долги, Касса, Закупки и Отчеты:** лимиты долга, фильтр просроченных (>14 дней), разбивка Наличные vs QR (Alif/DC), список закупок с отправкой в WhatsApp, учет долгов поставщикам, SVG-график за 7 дней и экспорт в CSV (UTF-8 BOM).
- **Двуязычность и Demo Mode:** полная локализация на **таджикский (`Тоҷикӣ`, по умолчанию)** и **русский (`Русский`)** + автозапуск Demo Mode на `localStorage` с реалистичными данными (включая превью мини-кабинета `/c/demo-1`).

## Локальный запуск (Demo Mode)

Требуется **Node.js 20+**.

```bash
npm install
npm run dev
```

Проверка типов и production-сборка (PWA):

```bash
npm run typecheck
npm run build
npm run preview
```

## Подключение Supabase

1. Создайте проект в [Supabase](https://supabase.com/).
2. Выполните SQL-миграции по порядку в **SQL Editor**:
   - `supabase/migrations/001_init.sql`
   - `supabase/migrations/002_v2_features.sql`
   - `supabase/migrations/003_v3_control_and_receipts.sql`
   - `supabase/migrations/004_v4_payment_qr.sql`
   - `supabase/migrations/005_v5_voice_and_public_cabinet.sql`
   - `supabase/migrations/006_v6_supplier_due_dates.sql`
   - `supabase/migrations/007_v7_rbac_cash_role.sql`
   - `supabase/migrations/007_v7_tx_dates_and_seller_perms.sql`
3. В **Authentication → Sign In / Providers** включите **Anonymous Sign-Ins** (для работы RLS по `auth.uid()`).
4. Скопируйте `.env.example` в `.env` и заполните:
   ```env
   VITE_SUPABASE_URL=https://<project-id>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   ```
5. Разверните Edge Function `parse-voice` и добавьте секрет `GEMINI_API_KEY`:
   ```bash
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase secrets set GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
   # Опционально: supabase secrets set GEMINI_MODEL=gemini-2.5-flash
   supabase functions deploy parse-voice
   ```
6. Перезапустите `npm run dev` или пересоберите проект.

## Подключение Telegram BotFather и Vercel

1. Задеплойте проект на Vercel / Netlify / Cloudflare Pages (файл `vercel.json` уже настроен с SPA-rewrite `/(.*) -> /index.html`, чтобы прямые ссылки `/c/:token` работали без 404).
2. В `@BotFather` создайте бота (`/newbot`) и привяжите Mini App через `/newapp` или `/setmenubutton`, указав HTTPS-URL вашего деплоя.
