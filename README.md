# Дафтарча (Daftarcha)

Цифровая книга учета долгов для владельцев небольших магазинов у дома в Таджикистане. Работает одновременно как **Telegram Mini App (TMA)** и офлайн-готовое **PWA**.

## Возможности MVP
- **Два языка:** таджикский (`Тоҷикӣ`, по умолчанию) и русский (`Русский`), переключение на лету.
- **Demo Mode (`localStorage`):** без ключей Supabase автоматически запускается с 5 реалистичными тестовыми клиентами.
- **Supabase + PostgreSQL:** полная схема (`shops`, `customers`, `transactions`), индексы, атомарный триггер `recalculate_customer_balance()` и Row Level Security (`supabase/migrations/001_init.sql`).
- **Напоминания:** генерация ссылок `wa.me/992...` (WhatsApp), `t.me/share/url` (Telegram) и копирование вежливого текста с суммой долга.
- **Резервная копия Excel/CSV:** экспорт всех должников в UTF-8 с BOM (`ҷ, қ, ӯ, ҳ, ғ, ӣ` корректно открываются в Excel).
- **Telegram Mini App:** адаптация темы Telegram, системная кнопка `BackButton`, тактильный отклик `HapticFeedback`.

## Локальный запуск (Demo Mode)

Требуется **Node.js 20+**.

```bash
npm install
npm run dev
```

Откройте адрес из консоли (обычно `http://localhost:5173`).

Проверка типов и production-сборка (PWA):

```bash
npm run typecheck
npm run build
npm run preview
```

## Подключение Supabase

1. Создайте проект в [Supabase](https://supabase.com/).
2. Выполните SQL-миграцию из `supabase/migrations/001_init.sql` в **SQL Editor**.
3. В **Authentication → Sign In / Providers** включите **Anonymous Sign-Ins** (для работы RLS по `auth.uid()`).
4. Скопируйте `.env.example` в `.env` и заполните:
   ```env
   VITE_SUPABASE_URL=https://<project-id>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   ```
5. Перезапустите `npm run dev` или пересоберите проект.

## Подключение Telegram BotFather

1. Задеплойте собранную папку `dist/` на любой HTTPS-хостинг (Vercel, Netlify, Cloudflare Pages).
2. В `@BotFather` создайте бота (`/newbot`) и привяжите Mini App через `/newapp` или `/setmenubutton`, указав HTTPS-URL вашего деплоя.
