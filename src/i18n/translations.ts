import type { Language } from '../types';

export interface TranslationDict {
  appName: string;
  appTagline: string;
  currencyShort: string;
  currencyFull: string;
  langLabelTg: string;
  langLabelRu: string;
  langSwitchAria: string;
  demoBadge: string;
  onlineBadge: string;
  loading: string;
  close: string;
  cancel: string;
  save: string;
  saving: string;
  delete: string;
  edit: string;
  back: string;
  retry: string;

  // Onboarding
  onboardingTitle: string;
  onboardingSubtitle: string;
  onboardingLangLabel: string;
  onboardingShopLabel: string;
  onboardingShopPlaceholder: string;
  onboardingShopError: string;
  onboardingShopExamples: string[];
  onboardingStartBtn: string;
  onboardingTelegramDetected: (label: string) => string;
  onboardingDemoNote: string;

  // Dashboard
  kpiTotalDebtLabel: string;
  kpiActiveDebtors: (count: number) => string;
  kpiTotalCustomers: (count: number) => string;
  searchLabel: string;
  searchPlaceholder: string;
  searchClear: string;
  filterAll: string;
  filterDebt: string;
  filterPaid: string;
  addCustomerFab: string;
  emptyCustomersTitle: string;
  emptyCustomersHint: string;
  emptyFilteredTitle: string;
  emptyFilteredHint: string;
  statusPaid: string;
  statusCredit: string;
  debtLabelShort: string;
  openSettings: string;
  noPhone: string;

  // Customer Detail
  customerCurrentBalance: string;
  customerSettledHint: string;
  customerCreditHint: string;
  btnTakeDebt: string;
  btnReturnPayment: string;
  btnRemindWhatsApp: string;
  btnRemindTelegram: string;
  btnCopyReminder: string;
  reminderCopied: string;
  reminderTitle: string;
  historyTitle: string;
  historyCount: (count: number) => string;
  historyEmptyTitle: string;
  historyEmptyHint: string;
  txDebtLabel: string;
  txPaymentLabel: string;
  txDeleteAria: string;
  txDeleteTitle: string;
  txDeleteBody: (amount: string) => string;
  customerDeleteBtn: string;
  customerDeleteTitle: string;
  customerDeleteBody: (name: string) => string;
  customerDeletedToast: string;
  callPhoneAria: (phone: string) => string;
  noPhoneForWhatsApp: string;
  notFoundTitle: string;
  backToDashboard: string;

  // Transaction Modal
  txModalDebtTitle: string;
  txModalPaymentTitle: string;
  txAmountLabel: string;
  txAmountPlaceholder: string;
  txAmountError: string;
  txFillFullDebt: (amount: string) => string;
  txCommentLabel: string;
  txCommentPlaceholder: string;
  txQuickChipsLabel: string;
  debtChips: string[];
  paymentChips: string[];
  txSavedDebt: (amount: string) => string;
  txSavedPayment: (amount: string) => string;
  txDeletedToast: string;
  txDefaultDebtComment: string;
  txDefaultPaymentComment: string;

  // Add / Edit Customer Modal
  addCustomerTitle: string;
  editCustomerTitle: string;
  customerNameLabel: string;
  customerNamePlaceholder: string;
  customerNameError: string;
  customerPhoneLabel: string;
  customerPhonePlaceholder: string;
  customerPhoneHint: string;
  customerPhoneError: string;
  customerNotesLabel: string;
  customerNotesPlaceholder: string;
  customerInitialDebtLabel: string;
  customerInitialDebtPlaceholder: string;
  customerInitialDebtHint: string;
  customerInitialDebtError: string;
  customerInitialDebtComment: string;
  customerCreatedToast: string;
  customerUpdatedToast: string;

  // Settings
  settingsTitle: string;
  settingsLanguageSection: string;
  settingsLanguageHint: string;
  settingsShopSection: string;
  settingsShopNameLabel: string;
  settingsShopSaved: string;
  settingsBackupSection: string;
  settingsBackupHint: string;
  settingsBackupBtn: string;
  settingsBackupDone: (count: number) => string;
  settingsBackupEmpty: string;
  settingsBackupCount: (count: number) => string;
  settingsModeSection: string;
  settingsModeDemoTitle: string;
  settingsModeDemoDesc: string;
  settingsModeSupabaseTitle: string;
  settingsModeSupabaseDesc: string;
  settingsResetDemoBtn: string;
  settingsResetDemoTitle: string;
  settingsResetDemoBody: string;
  settingsResetDemoDone: string;

  // Relative dates
  today: string;
  yesterday: string;
  monthsShort: string[];

  // Reminders
  reminderDebtTemplate: (name: string, shop: string, amount: string) => string;
  reminderZeroTemplate: (name: string, shop: string) => string;

  // CSV headers
  csvHeaders: {
    name: string;
    phone: string;
    balance: string;
    status: string;
    notes: string;
    updatedAt: string;
    statusDebt: string;
    statusPaid: string;
    statusCredit: string;
  };

  // Errors
  genericError: string;
  supabaseAuthHint: string;
}

export const translations: Record<Language, TranslationDict> = {
  tg: {
    appName: 'Дафтарча',
    appTagline: 'Китоби рақамии қарз барои мағозаи шумо',
    currencyShort: 'с.',
    currencyFull: 'сомонӣ',
    langLabelTg: 'Тоҷикӣ',
    langLabelRu: 'Русский',
    langSwitchAria: 'Забони барнома',
    demoBadge: 'Demo Mode',
    onlineBadge: 'Онлайн',
    loading: 'Боркунӣ...',
    close: 'Пӯшидан',
    cancel: 'Бекор кардан',
    save: 'Нигоҳ доштан',
    saving: 'Нигоҳдорӣ...',
    delete: 'Нест кардан',
    edit: 'Тағйир додан',
    back: 'Бозгашт',
    retry: 'Дубора кӯшиш кардан',

    onboardingTitle: 'Хуш омадед ба Дафтарча',
    onboardingSubtitle: 'Ҳисоби қарзи мизоҷонро осон, тез ва бе хато дар телефон нигоҳ доред.',
    onboardingLangLabel: 'Забонро интихоб кунед',
    onboardingShopLabel: 'Номи мағоза',
    onboardingShopPlaceholder: 'Масалан: Мағозаи Баракат',
    onboardingShopError: 'Лутфан, номи мағозаро нависед',
    onboardingShopExamples: ['Мағозаи Баракат', 'Мағозаи Файз', 'Дӯкони Ҳамсоя'],
    onboardingStartBtn: 'Оғози кор',
    onboardingTelegramDetected: (label) => `Telegram пайваст шуд: ${label}`,
    onboardingDemoNote: 'Дар реҷаи Demo 5 мизоҷи намунавӣ барои санҷиш илова карда мешаванд.',

    kpiTotalDebtLabel: 'Ҳамагӣ дар қарз',
    kpiActiveDebtors: (count) => `Қарздорони фаъол: ${count}`,
    kpiTotalCustomers: (count) => `Мизоҷон: ${count}`,
    searchLabel: 'Ҷустуҷӯи мизоҷ',
    searchPlaceholder: 'Ном ё рақами телефон...',
    searchClear: 'Тоза кардани ҷустуҷӯ',
    filterAll: 'Ҳама',
    filterDebt: 'Қарздор',
    filterPaid: 'Пардохтшуда',
    addCustomerFab: 'Илова кардани мизоҷ',
    emptyCustomersTitle: 'Ҳанӯз мизоҷе нест',
    emptyCustomersHint: 'Барои сабти аввалин мизоҷ тугмаи поёнро пахш кунед.',
    emptyFilteredTitle: 'Чизе ёфт нашуд',
    emptyFilteredHint: 'Ҷустуҷӯ ё филтрро иваз карда, дубора санҷед.',
    statusPaid: 'Пардохт шуд',
    statusCredit: 'Пешпардохт',
    debtLabelShort: 'қарз',
    openSettings: 'Танзимот',
    noPhone: 'Бе рақам',

    customerCurrentBalance: 'Бақияи ҷорӣ',
    customerSettledHint: 'Ҳисоб баробар аст — қарз нест',
    customerCreditHint: 'Мизоҷ пешпардохт дорад',
    btnTakeDebt: 'Қарз гирифт',
    btnReturnPayment: 'Баргардонд',
    btnRemindWhatsApp: 'Ёдоварӣ дар WhatsApp',
    btnRemindTelegram: 'Telegram',
    btnCopyReminder: 'Нусха',
    reminderCopied: 'Матни ёдоварӣ нусха шуд',
    reminderTitle: 'Ёдоварӣ ба мизоҷ',
    historyTitle: 'Таърихи амалиётҳо',
    historyCount: (count) => `${count} сабт`,
    historyEmptyTitle: 'Ҳанӯз амалиёте нест',
    historyEmptyHint: 'Қарзи нав ё пардохтро аз боло сабт кунед.',
    txDebtLabel: 'Қарз гирифт',
    txPaymentLabel: 'Баргардонд',
    txDeleteAria: 'Нест кардани амалиёт',
    txDeleteTitle: 'Ин сабт нест карда шавад?',
    txDeleteBody: (amount) => `Амалиёт ба маблағи ${amount} нест карда мешавад ва бақия худкор аз нав ҳисоб мешавад.`,
    customerDeleteBtn: 'Нест кардани мизоҷ',
    customerDeleteTitle: 'Мизоҷ нест карда шавад?',
    customerDeleteBody: (name) => `${name} ва тамоми таърихи амалиётҳояш нест карда мешаванд.`,
    customerDeletedToast: 'Мизоҷ нест карда шуд',
    callPhoneAria: (phone) => `Занг задан ба ${phone}`,
    noPhoneForWhatsApp: 'Рақам нест — матнро дар WhatsApp ирсол кунед',
    notFoundTitle: 'Мизоҷ ёфт нашуд',
    backToDashboard: 'Ба рӯйхати мизоҷон',

    txModalDebtTitle: 'Сабти қарзи нав',
    txModalPaymentTitle: 'Сабти пардохт',
    txAmountLabel: 'Маблағ (сомонӣ)',
    txAmountPlaceholder: '0',
    txAmountError: 'Маблағи дурусти бештар аз 0 ворид кунед',
    txFillFullDebt: (amount) => `Ҳамаи қарз: ${amount}`,
    txCommentLabel: 'Шарҳ (ихтиёрӣ)',
    txCommentPlaceholder: 'Масалан: нон, равған, шакар...',
    txQuickChipsLabel: 'Интихоби тез',
    debtChips: ['Нон', 'Равған', 'Шакар', 'Маҳсулот', 'Орд', 'Чой'],
    paymentChips: ['Нақд', 'Интиқол', 'Қисман', 'Пурра'],
    txSavedDebt: (amount) => `Қарз илова шуд: +${amount}`,
    txSavedPayment: (amount) => `Пардохт сабт шуд: −${amount}`,
    txDeletedToast: 'Сабт нест карда шуд',
    txDefaultDebtComment: 'Қарз',
    txDefaultPaymentComment: 'Пардохт',

    addCustomerTitle: 'Мизоҷи нав',
    editCustomerTitle: 'Тағйири маълумот',
    customerNameLabel: 'Ном ва насаб',
    customerNamePlaceholder: 'Масалан: Фарҳод Раҳимов',
    customerNameError: 'Лутфан, номи мизоҷро нависед',
    customerPhoneLabel: 'Рақами телефон',
    customerPhonePlaceholder: '+992 90 123-45-67',
    customerPhoneHint: 'Формати Тоҷикистон: 9 рақам пас аз +992',
    customerPhoneError: 'Рақамро дуруст ворид кунед (масалан: +992 90 123 45 67)',
    customerNotesLabel: 'Эзоҳ / Суроға (ихтиёрӣ)',
    customerNotesPlaceholder: 'Масалан: Хонаи 14, подъезди 2',
    customerInitialDebtLabel: 'Қарзи ибтидоӣ (ихтиёрӣ)',
    customerInitialDebtPlaceholder: '0',
    customerInitialDebtHint: 'Агар мизоҷ аллакай қарз дошта бошад',
    customerInitialDebtError: 'Маблағи ибтидоӣ набояд манфӣ бошад',
    customerInitialDebtComment: 'Қарзи ибтидоӣ',
    customerCreatedToast: 'Мизоҷ илова шуд',
    customerUpdatedToast: 'Маълумот нав шуд',

    settingsTitle: 'Танзимот',
    settingsLanguageSection: 'Забони барнома',
    settingsLanguageHint: 'Ҳамаи тугмаҳо ва матни ёдовариҳо дарҳол иваз мешаванд.',
    settingsShopSection: 'Мағоза',
    settingsShopNameLabel: 'Номи мағоза',
    settingsShopSaved: 'Номи мағоза нигоҳ дошта шуд',
    settingsBackupSection: 'Нусхаи эҳтиётӣ',
    settingsBackupHint: 'Файли CSV бо кодировкаи UTF-8 (Excel ҳарфҳои ҷ, қ, ӯ, ҳ, ғ, ӣ-ро дуруст мехонад).',
    settingsBackupBtn: 'Боргирии нусхаи эҳтиётӣ (Excel / CSV)',
    settingsBackupDone: (count) => `Файл боргирӣ шуд (${count} мизоҷ)`,
    settingsBackupEmpty: 'Барои боргирӣ ҳанӯз мизоҷе нест',
    settingsBackupCount: (count) => `Дар рӯйхат: ${count} мизоҷ`,
    settingsModeSection: 'Ҳолати корӣ',
    settingsModeDemoTitle: 'Demo Mode · localStorage',
    settingsModeDemoDesc: 'Маълумот танҳо дар ҳамин дастгоҳ нигоҳ дошта мешавад. Барои абрӣ калидҳои Supabase-ро илова кунед.',
    settingsModeSupabaseTitle: 'Supabase · Онлайн',
    settingsModeSupabaseDesc: 'Маълумот дар пойгоҳи додаҳои бехатари Supabase нигоҳ дошта мешавад.',
    settingsResetDemoBtn: 'Барқарор кардани маълумоти намунавӣ',
    settingsResetDemoTitle: 'Маълумоти намунавӣ барқарор шавад?',
    settingsResetDemoBody: 'Сабтҳои ҷорӣ дар Demo Mode тоза шуда, 5 мизоҷи намунавӣ дубора бор мешаванд.',
    settingsResetDemoDone: 'Маълумоти намунавӣ барқарор шуд',

    today: 'Имрӯз',
    yesterday: 'Дирӯз',
    monthsShort: ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],

    reminderDebtTemplate: (name, shop, amount) =>
      `Ассалому алайкум, ${name}! Аз мағозаи «${shop}» хотиррасон мекунем: бақияи қарзи шумо ${amount} сомонӣ мебошад. Ташаккур!`,
    reminderZeroTemplate: (name, shop) =>
      `Ассалому алайкум, ${name}! Аз мағозаи «${shop}» ташаккур мекунем: айни ҳол қарзи шумо 0 сомонӣ мебошад.`,

    csvHeaders: {
      name: 'Ном',
      phone: 'Телефон',
      balance: 'Қарз (сомонӣ)',
      status: 'Ҳолат',
      notes: 'Эзоҳ',
      updatedAt: 'Охирин амалиёт',
      statusDebt: 'Қарздор',
      statusPaid: 'Пардохт шуд',
      statusCredit: 'Пешпардохт',
    },

    genericError: 'Хатогӣ рӯй дод. Лутфан, дубора санҷед.',
    supabaseAuthHint: 'Дар Supabase Anonymous Sign-Ins-ро фаъол кунед ё корбарро ворид намоед.',
  },

  ru: {
    appName: 'Дафтарча',
    appTagline: 'Цифровая книга учета долгов для вашего магазина',
    currencyShort: 'с.',
    currencyFull: 'сомони',
    langLabelTg: 'Тоҷикӣ',
    langLabelRu: 'Русский',
    langSwitchAria: 'Язык интерфейса',
    demoBadge: 'Demo Mode',
    onlineBadge: 'Онлайн',
    loading: 'Загрузка...',
    close: 'Закрыть',
    cancel: 'Отмена',
    save: 'Сохранить',
    saving: 'Сохранение...',
    delete: 'Удалить',
    edit: 'Изменить',
    back: 'Назад',
    retry: 'Повторить',

    onboardingTitle: 'Добро пожаловать в Дафтарчу',
    onboardingSubtitle: 'Ведите учет долгов клиентов быстро, понятно и без ошибок прямо в телефоне.',
    onboardingLangLabel: 'Выберите язык',
    onboardingShopLabel: 'Название магазина',
    onboardingShopPlaceholder: 'Например: Мағозаи Баракат',
    onboardingShopError: 'Введите название магазина',
    onboardingShopExamples: ['Мағозаи Баракат', 'Продукты у дома', 'Магазин Файз'],
    onboardingStartBtn: 'Начать работу',
    onboardingTelegramDetected: (label) => `Telegram подключён: ${label}`,
    onboardingDemoNote: 'В Demo Mode загрузятся 5 реалистичных тестовых клиентов для проверки.',

    kpiTotalDebtLabel: 'Всего в долгах',
    kpiActiveDebtors: (count) => `Должников: ${count}`,
    kpiTotalCustomers: (count) => `Клиентов: ${count}`,
    searchLabel: 'Поиск клиента',
    searchPlaceholder: 'Имя или номер телефона...',
    searchClear: 'Очистить поиск',
    filterAll: 'Все',
    filterDebt: 'С долгом',
    filterPaid: 'Оплачено',
    addCustomerFab: 'Добавить клиента',
    emptyCustomersTitle: 'Пока нет клиентов',
    emptyCustomersHint: 'Нажмите кнопку ниже, чтобы добавить первого клиента.',
    emptyFilteredTitle: 'Ничего не найдено',
    emptyFilteredHint: 'Попробуйте изменить запрос или переключить фильтр.',
    statusPaid: 'Оплачено',
    statusCredit: 'Аванс',
    debtLabelShort: 'долг',
    openSettings: 'Настройки',
    noPhone: 'Без номера',

    customerCurrentBalance: 'Текущий баланс',
    customerSettledHint: 'Долга нет — всё оплачено',
    customerCreditHint: 'У клиента есть предоплата',
    btnTakeDebt: 'Взял в долг',
    btnReturnPayment: 'Вернул',
    btnRemindWhatsApp: 'Напомнить в WhatsApp',
    btnRemindTelegram: 'Telegram',
    btnCopyReminder: 'Копировать',
    reminderCopied: 'Текст напоминания скопирован',
    reminderTitle: 'Напоминание клиенту',
    historyTitle: 'История операций',
    historyCount: (count) => `${count} зап.`,
    historyEmptyTitle: 'Операций пока нет',
    historyEmptyHint: 'Добавьте первый долг или возврат с помощью кнопок выше.',
    txDebtLabel: 'Взял в долг',
    txPaymentLabel: 'Вернул',
    txDeleteAria: 'Удалить операцию',
    txDeleteTitle: 'Удалить эту запись?',
    txDeleteBody: (amount) => `Операция на сумму ${amount} будет удалена, а баланс пересчитается автоматически.`,
    customerDeleteBtn: 'Удалить клиента',
    customerDeleteTitle: 'Удалить клиента?',
    customerDeleteBody: (name) => `${name} и вся история его операций будут удалены.`,
    customerDeletedToast: 'Клиент удалён',
    callPhoneAria: (phone) => `Позвонить на ${phone}`,
    noPhoneForWhatsApp: 'Номер не указан — выберите контакт в WhatsApp',
    notFoundTitle: 'Клиент не найден',
    backToDashboard: 'К списку клиентов',

    txModalDebtTitle: 'Новый долг',
    txModalPaymentTitle: 'Записать возврат',
    txAmountLabel: 'Сумма (сомони)',
    txAmountPlaceholder: '0',
    txAmountError: 'Введите корректную сумму больше 0',
    txFillFullDebt: (amount) => `Весь долг: ${amount}`,
    txCommentLabel: 'Комментарий (необязательно)',
    txCommentPlaceholder: 'Например: хлеб, масло, сахар...',
    txQuickChipsLabel: 'Быстрый выбор',
    debtChips: ['Хлеб', 'Масло', 'Сахар', 'Продукты', 'Мука', 'Чай'],
    paymentChips: ['Наличные', 'Перевод', 'Частично', 'Полностью'],
    txSavedDebt: (amount) => `Долг добавлен: +${amount}`,
    txSavedPayment: (amount) => `Возврат записан: −${amount}`,
    txDeletedToast: 'Запись удалена',
    txDefaultDebtComment: 'Долг',
    txDefaultPaymentComment: 'Возврат',

    addCustomerTitle: 'Новый клиент',
    editCustomerTitle: 'Редактировать клиента',
    customerNameLabel: 'Имя и фамилия',
    customerNamePlaceholder: 'Например: Фарҳод Раҳимов',
    customerNameError: 'Введите имя клиента',
    customerPhoneLabel: 'Номер телефона',
    customerPhonePlaceholder: '+992 90 123-45-67',
    customerPhoneHint: 'Формат Таджикистана: 9 цифр после +992',
    customerPhoneError: 'Введите корректный номер (например: +992 90 123 45 67)',
    customerNotesLabel: 'Заметка / Адрес (необязательно)',
    customerNotesPlaceholder: 'Например: Дом 14, подъезд 2',
    customerInitialDebtLabel: 'Начальный долг (необязательно)',
    customerInitialDebtPlaceholder: '0',
    customerInitialDebtHint: 'Если у клиента уже есть текущий долг',
    customerInitialDebtError: 'Сумма не может быть отрицательной',
    customerInitialDebtComment: 'Начальный долг',
    customerCreatedToast: 'Клиент добавлен',
    customerUpdatedToast: 'Данные обновлены',

    settingsTitle: 'Настройки',
    settingsLanguageSection: 'Язык интерфейса',
    settingsLanguageHint: 'Все надписи и шаблоны напоминаний переключаются мгновенно.',
    settingsShopSection: 'Магазин',
    settingsShopNameLabel: 'Название магазина',
    settingsShopSaved: 'Название магазина сохранено',
    settingsBackupSection: 'Резервная копия',
    settingsBackupHint: 'CSV-файл в UTF-8 с BOM: Excel корректно откроет кириллицу и буквы ҷ, қ, ӯ, ҳ, ғ, ӣ.',
    settingsBackupBtn: 'Скачать резервную копию (Excel / CSV)',
    settingsBackupDone: (count) => `Файл скачан (${count} клиентов)`,
    settingsBackupEmpty: 'Пока нет клиентов для экспорта',
    settingsBackupCount: (count) => `В базе: ${count} клиентов`,
    settingsModeSection: 'Режим работы',
    settingsModeDemoTitle: 'Demo Mode · localStorage',
    settingsModeDemoDesc: 'Данные хранятся локально на этом устройстве. Задайте ключи Supabase для облачной синхронизации.',
    settingsModeSupabaseTitle: 'Supabase · Онлайн',
    settingsModeSupabaseDesc: 'Данные безопасно синхронизируются с базой PostgreSQL в Supabase.',
    settingsResetDemoBtn: 'Сбросить тестовые данные',
    settingsResetDemoTitle: 'Сбросить демо-данные?',
    settingsResetDemoBody: 'Текущие записи в Demo Mode будут заменены на 5 исходных тестовых клиентов.',
    settingsResetDemoDone: 'Тестовые данные восстановлены',

    today: 'Сегодня',
    yesterday: 'Вчера',
    monthsShort: ['янв.', 'фев.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сен.', 'окт.', 'ноя.', 'дек.'],

    reminderDebtTemplate: (name, shop, amount) =>
      `Ассалому алайкум, ${name}! Напоминаем из магазина «${shop}»: ваш текущий баланс составляет ${amount} сомони. Спасибо!`,
    reminderZeroTemplate: (name, shop) =>
      `Ассалому алайкум, ${name}! Благодарим вас из магазина «${shop}»: на данный момент ваш долг составляет 0 сомони.`,

    csvHeaders: {
      name: 'Имя',
      phone: 'Телефон',
      balance: 'Долг (сомони)',
      status: 'Статус',
      notes: 'Заметка',
      updatedAt: 'Обновлено',
      statusDebt: 'С долгом',
      statusPaid: 'Оплачено',
      statusCredit: 'Аванс',
    },

    genericError: 'Произошла ошибка. Попробуйте ещё раз.',
    supabaseAuthHint: 'Включите Anonymous Sign-Ins в настройках Auth Supabase или настройте вход пользователя.',
  },
};

const integerFormatter = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatAmountNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
  return isWhole ? integerFormatter.format(Math.round(rounded)) : decimalFormatter.format(rounded);
}

export function formatSomoni(amount: number, lang: Language, showSign = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const formatted = formatAmountNumber(abs);
  const sign = showSign ? (safe > 0 ? '+' : safe < 0 ? '−' : '') : safe < 0 ? '−' : '';
  return `${sign}${formatted} ${translations[lang].currencyShort}`;
}

export function formatShortDate(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const t = translations[lang];
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86_400_000);

  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');

  if (diffDays === 0) return `${t.today}, ${hh}:${mm}`;
  if (diffDays === 1) return `${t.yesterday}, ${hh}:${mm}`;

  const day = date.getDate();
  const month = t.monthsShort[date.getMonth()] ?? '';
  if (date.getFullYear() === now.getFullYear()) {
    return `${day} ${month}`;
  }
  return `${day} ${month} ${date.getFullYear()}`;
}

export function formatDateTime(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const t = translations[lang];
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86_400_000);

  if (diffDays === 0) return `${t.today}, ${hh}:${mm}`;
  if (diffDays === 1) return `${t.yesterday}, ${hh}:${mm}`;

  const day = date.getDate();
  const month = t.monthsShort[date.getMonth()] ?? '';
  return `${day} ${month} ${date.getFullYear()}, ${hh}:${mm}`;
}

export function parseDecimalInput(raw: string): number {
  const normalized = raw.replace(/\s+/g, '').replace(',', '.').trim();
  if (!normalized) return NaN;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : NaN;
}
