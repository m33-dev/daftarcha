import type { Language, ProductCategory, ProductUnit } from '../types';
import type { TimePeriod } from '../utils/timeGreeting';

export interface V8TranslationStrings {
  // Brand positioning & 4-tab navigation
  appSubtitleV8: string;
  navHome: string;
  navFinance: string;
  navGoods: string;
  navReportsV8: string;
  goodsTabInventory: string;
  goodsTabShopping: string;
  goodsTabSuppliers: string;
  profileOpenAria: string;

  // Time-of-day greetings
  greetingByPeriod: Record<TimePeriod, string>;
  greetingSubMorningDay: string;
  greetingSubEveningOwner: string;
  greetingSubNight: string;

  // Home screen
  homeKpiTodayRevenue: string;
  homeKpiSalesCount: (n: number) => string;
  homeKpiInventoryTitle: string;
  homeKpiInventoryItems: (count: number, max: number) => string;
  homeKpiInventoryLow: (count: number) => string;
  homeKpiInventoryCost: (amount: string) => string;
  homeQuickSale: string;
  homeQuickDebt: string;
  homeQuickPayDebt: string;
  homeQuickExpense: string;
  homeAttentionTitle: string;
  homeAttentionDueCustomers: (n: number) => string;
  homeAttentionDueSuppliers: (n: number) => string;
  homeAttentionLowStock: (n: number) => string;
  homeRecentTodayTitle: string;
  homeRecentSeeAll: string;
  homeRecentEmpty: string;
  homeQuickPayPickCustomer: string;
  homeQuickPayNoDebtors: string;

  // Inventory & Products
  inventoryTitle: string;
  inventorySearchPlaceholder: string;
  inventoryLimitReached: (max: number) => string;
  inventoryFilterAll: string;
  inventoryFilterLow: string;
  inventoryCategories: Record<ProductCategory, string>;
  productUnits: Record<ProductUnit, string>;
  inventoryEmptyTitle: string;
  inventoryEmptyHint: string;
  inventoryAddBtn: string;
  inventoryLowBadge: string;
  inventoryToShoppingBtn: string;
  inventoryAddedToShoppingToast: (name: string) => string;
  inventoryRestockBtn: string;
  inventoryReturnsBtn: (count: number) => string;
  inventoryBuyPriceHidden: string;
  productModalAddTitle: string;
  productModalEditTitle: string;
  productNameLabel: string;
  productNamePlaceholder: string;
  productSellPriceLabel: string;
  productBuyPriceLabel: string;
  productBuyPriceHint: string;
  productMarginPreview: (somoni: string, pct: number) => string;
  productStockLabel: string;
  productMinStockLabel: string;
  productUnitLabel: string;
  productCategoryLabel: string;
  productSupplierLabel: string;
  productSupplierNone: string;
  productSavedToast: string;
  productDeletedToast: string;
  productDeleteTitle: string;
  productDeleteBody: (name: string) => string;

  // Restock modal
  restockModalTitle: string;
  restockQtyLabel: string;
  restockUnitPriceLabel: string;
  restockUpdateBasePrice: string;
  restockPaymentModeLabel: string;
  restockModeCash: string;
  restockModeSupplierDebt: string;
  restockModeStockOnly: string;
  restockTotalLabel: string;
  restockSavedToast: string;
  restockSelectSupplierError: string;

  // Sales to customers + LineItemsPicker + Discounts
  saleCustomerLabel: string;
  saleCustomerNone: string;
  saleCustomerPaidBadge: string;
  lineItemsAddToggle: string;
  lineItemsSearchPlaceholder: string;
  lineItemsSelectedCount: (n: number) => string;
  lineItemsPricePerUnit: string;
  lineItemsSubtotal: string;
  lineItemsDiscountLabel: string;
  lineItemsDiscountModePct: string;
  lineItemsDiscountModeSum: string;
  lineItemsDiscountModeCustom: string;
  lineItemsCustomTotalPlaceholder: string;
  lineItemsTotal: string;
  lineItemsInStock: (qty: string, unit: string) => string;

  // Product Returns
  returnsTitle: string;
  returnsNewBtn: string;
  returnsEmpty: string;
  returnItemBtn: string;
  returnModalTitle: string;
  returnConditionLabel: string;
  returnConditionRestock: string;
  returnConditionDefect: string;
  returnRefundMethodLabel: string;
  returnRefundCash: string;
  returnRefundQr: string;
  returnRefundReduceDebt: string;
  returnReasonLabel: string;
  returnReasonChips: string[];
  returnSelectProduct: string;
  returnSavedToast: string;
  returnSellerLockedHint: string;

  // Settings modules & seller returns
  settingsModulesSection: string;
  settingsInventoryToggle: string;
  settingsInventoryHint: string;
  settingsSellerAllowReturns: string;
  settingsSellerAllowReturnsHint: string;

  // Reports v8 additions
  reportsNetMarginLabel: string;
  reportsReturnsAndDefectLabel: string;
  reportsReturnsCount: (n: number) => string;

  // Profile / Account Page
  profileTitle: string;
  profileEditBtn: string;
  profileSaveBtn: string;
  profileOwnerNameLabel: string;
  profileOwnerNamePlaceholder: string;
  profilePhoneLabel: string;
  profileCityLabel: string;
  profileCityPlaceholder: string;
  profileUpdatedToast: string;
  profilePlanTitle: string;
  profilePlanFreeBadge: string;
  profileProductsUsage: (count: number, max: number) => string;
  profileCustomersCount: (count: number) => string;
  profileMenuSettings: string;
  profileMenuSettingsDesc: string;
  profileMenuSync: string;
  profileSyncOk: string;
  profileSyncQueued: (n: number) => string;
  profileSyncNowBtn: string;
  profileExportCsvBtn: string;
  profileMenuUpdates: string;
  profileUpdatesUpToDate: (version: string) => string;
  profileUpdatesAvailable: (version: string) => string;
  profileUpdatesNowBtn: string;
  profileUpdatesChecking: string;
  profileMenuFaq: string;
  profileMenuDonate: string;
  profileMenuSupport: string;
  profileMenuShare: string;
  profileShareText: string;
  profileShareCopied: string;
  profileEnterOwnerBtn: string;
  profileFooterMadeIn: string;
  profileFaqItems: Array<{ q: string; a: string }>;
  donateTitle: string;
  donateMessage: string;
  donateQrHint: string;
  donateCopiedToast: string;

  // Voice AI v8 additions
  voiceIntentSale: string;
  voiceIntentRestock: string;
  voiceIntentShopping: string;
  voiceIntentReturn: string;
  voiceSampleV8: string[];

  // v8.1 UX Polish additions
  cashModalNewSaleTitle: string;
  customerPickerSearchPlaceholder: string;
  customerPickerShowingRecent: (shown: number, total: number) => string;
  customerPickerEmptySearch: string;
  homeQuickDebtPickCustomer: string;
  cashSearchPlaceholder: string;

  // v8.2 UX/UI Unification additions
  navFinanceReturns: string;
  swipeReturnShort: string;
  swipeRestockShort: string;
  swipeCashHint: string;
  swipeInventoryHint: string;
  restockQtyShortLabel: (unit: string) => string;
  restockUnitPriceShortLabel: string;
  supplierPickerNone: string;
  supplierPickerSearchPlaceholder: string;
  supplierPickerEmptySearch: string;
  supplierAddProductsToggle: string;
  returnsFilterAll: string;
  returnsFilterRestock: string;
  returnsFilterDefect: string;
  returnsSearchPlaceholder: string;
  returnsSummaryRestock: string;
  returnsSummaryDefect: string;
  returnsSummaryTotal: string;
}

export const v8Translations: Record<Language, V8TranslationStrings> = {
  tg: {
    appSubtitleV8: 'Дафтари ҳушманди мағоза',
    navHome: 'Асосӣ',
    navFinance: 'Молия',
    navGoods: 'Молҳо',
    navReportsV8: 'Ҳисобот',
    goodsTabInventory: 'Анбор',
    goodsTabShopping: 'Ба бозор',
    goodsTabSuppliers: 'Таъминкунанда',
    profileOpenAria: 'Кушодани профил',

    greetingByPeriod: {
      morning: 'Субҳ ба хайр',
      day: 'Рӯз ба хайр',
      evening: 'Шом ба хайр',
      night: 'Шаб ба хайр',
    },
    greetingSubMorningDay: 'Савдои бобарор!',
    greetingSubEveningOwner: 'Вақти ҷамъбасти рӯз',
    greetingSubNight: 'Ҳамаи сабтҳо бехатаранд',

    homeKpiTodayRevenue: 'Даромади имрӯз',
    homeKpiSalesCount: (n) => `Фурӯш: ${n}`,
    homeKpiInventoryTitle: 'Анбор',
    homeKpiInventoryItems: (count, max) => `Молҳо: ${count} / ${max}`,
    homeKpiInventoryLow: (count) => `Кам монд: ${count}`,
    homeKpiInventoryCost: (amount) => `Арзиши харид: ${amount}`,
    homeQuickSale: 'Фурӯш',
    homeQuickDebt: 'Ба қарз',
    homeQuickPayDebt: 'Пардохти қарз',
    homeQuickExpense: 'Хароҷот',
    homeAttentionTitle: 'Диққат талаб мекунад',
    homeAttentionDueCustomers: (n) => `Имрӯз бояд баргардонанд: ${n} нафар`,
    homeAttentionDueSuppliers: (n) => `Вақти пардохт ба таъминкунандагон: ${n}`,
    homeAttentionLowStock: (n) => `Молҳо тамом шуда истодаанд: ${n} номгӯй`,
    homeRecentTodayTitle: 'Амалиётҳои охирини имрӯз',
    homeRecentSeeAll: 'Ҳамаро дидан →',
    homeRecentEmpty: 'Имрӯз ҳоло амалиёт сабт нашудааст',
    homeQuickPayPickCustomer: 'Қарздорро интихоб кунед',
    homeQuickPayNoDebtors: 'Айни ҳол мизоҷони қарздор нестанд',

    inventoryTitle: 'Анбор',
    inventorySearchPlaceholder: 'Ҷустуҷӯи мол...',
    inventoryLimitReached: (max) => `Ба лимити анбор (${max} мол) расидед`,
    inventoryFilterAll: 'Ҳама',
    inventoryFilterLow: 'Кам монд',
    inventoryCategories: {
      groceries: 'Хӯрокворӣ',
      drinks: 'Нӯшокиҳо',
      bakery_dairy: 'Нон / Ширӣ',
      household: 'Хоҷагӣ',
      sweets: 'Шириниҳо',
      other: 'Дигар',
    },
    productUnits: {
      pcs: 'дона',
      kg: 'кг',
      l: 'л',
      pack: 'баста',
    },
    inventoryEmptyTitle: 'Анбор ҳоло холист',
    inventoryEmptyHint: 'Молҳои асосии мағозаро илова кунед (то 500 номгӯй)',
    inventoryAddBtn: '+ Мол',
    inventoryLowBadge: 'Кам монд',
    inventoryToShoppingBtn: '+ Ба бозор',
    inventoryAddedToShoppingToast: (name) => `«${name}» ба рӯйхати бозор илова шуд`,
    inventoryRestockBtn: '+ Воридот',
    inventoryReturnsBtn: (count) => (count > 0 ? `Бозгашт (${count})` : 'Бозгашт'),
    inventoryBuyPriceHidden: 'Танҳо барои соҳибкор',
    productModalAddTitle: 'Моли нав',
    productModalEditTitle: 'Тағйири мол',
    productNameLabel: 'Номи мол',
    productNamePlaceholder: 'Масалан: Равғани 1л ё Дафтар',
    productSellPriceLabel: 'Нархи фурӯш (сомонӣ)',
    productBuyPriceLabel: 'Нархи харид (ихтиёрӣ)',
    productBuyPriceHint: 'Аз фурӯшанда пинҳон аст, барои ҳисоби фоида',
    productMarginPreview: (somoni, pct) => `Фоида: +${somoni} (${pct}%)`,
    productStockLabel: 'Боқимонда дар анбор',
    productMinStockLabel: 'Ҳадди ақали огоҳӣ',
    productUnitLabel: 'Воҳиди ченак',
    productCategoryLabel: 'Категория',
    productSupplierLabel: 'Таъминкунанда (ихтиёрӣ)',
    productSupplierNone: 'Интихоб нашудааст',
    productSavedToast: 'Мол сабт шуд',
    productDeletedToast: 'Мол нест шуд',
    productDeleteTitle: 'Мол нест шавад?',
    productDeleteBody: (name) => `«${name}» аз рӯйхати анбор нест мешавад.`,

    restockModalTitle: 'Воридоти мол ба анбор',
    restockQtyLabel: 'Миқдори воридшуда',
    restockUnitPriceLabel: 'Нархи хариди ин партия (ба 1 воҳид)',
    restockUpdateBasePrice: 'Нархи асосии харидро нав кун',
    restockPaymentModeLabel: 'Чӣ тавр пардохт шуд?',
    restockModeCash: 'Аз хазина',
    restockModeSupplierDebt: 'Ба қарзи таъминкунанда',
    restockModeStockOnly: 'Танҳо ба анбор илова кун',
    restockTotalLabel: 'Маблағи партия',
    restockSavedToast: 'Воридот ба анбор сабт шуд',
    restockSelectSupplierError: 'Барои қарз таъминкунандаро интихоб кунед',

    saleCustomerLabel: 'Мизоҷ (ихтиёрӣ, бе қарз)',
    saleCustomerNone: 'Бе мизоҷ (савдои умумӣ)',
    saleCustomerPaidBadge: 'Харид • Пардохт шуд',
    lineItemsAddToggle: 'Интихоби мол аз анбор',
    lineItemsSearchPlaceholder: 'Номи молро нависед...',
    lineItemsSelectedCount: (n) => `Интихоб шуд: ${n}`,
    lineItemsPricePerUnit: 'Нарх',
    lineItemsSubtotal: 'Ҷамъи пешакӣ',
    lineItemsDiscountLabel: 'Тахфиф',
    lineItemsDiscountModePct: '%',
    lineItemsDiscountModeSum: 'Маблағ (с.)',
    lineItemsDiscountModeCustom: 'Нархи худӣ',
    lineItemsCustomTotalPlaceholder: 'Маблағи ниҳоӣ',
    lineItemsTotal: 'Ҳамагӣ',
    lineItemsInStock: (qty, unit) => `Дар анбор: ${qty} ${unit}`,

    returnsTitle: 'Бозгашти молҳо',
    returnsNewBtn: '+ Сабти бозгашт',
    returnsEmpty: 'Ҳоло ягон бозгашти мол сабт нашудааст',
    returnItemBtn: 'Бозгашти мол',
    returnModalTitle: 'Бозгашти мол',
    returnConditionLabel: 'Ҳолати мол',
    returnConditionRestock: 'Ба анбор (солим)',
    returnConditionDefect: 'Брак / бекор',
    returnRefundMethodLabel: 'Баргардонидани пул',
    returnRefundCash: 'Аз хазина (Нақд)',
    returnRefundQr: 'Аз хазина (QR / Корт)',
    returnRefundReduceDebt: 'Кам кардани қарзи мизоҷ',
    returnReasonLabel: 'Сабаби бозгашт',
    returnReasonChips: ['Мувофиқ наомад', 'Брак', 'Мӯҳлат гузашт', 'Хатои фурӯшанда'],
    returnSelectProduct: 'Молро интихоб кунед',
    returnSavedToast: 'Бозгашти мол сабт шуд',
    returnSellerLockedHint: 'Бозгашти мол танҳо бо PIN-и соҳибкор иҷозат аст',

    settingsModulesSection: 'Модулҳои мағоза',
    settingsInventoryToggle: 'Ҳисоби молҳо (Анбор)',
    settingsInventoryHint: 'Бахши «Анбор», боқимонда ва интихоби мол ҳангоми фурӯш',
    settingsSellerAllowReturns: 'Иҷозати бозгашти мол ба фурӯшанда',
    settingsSellerAllowReturnsHint: 'Агар хомӯш бошад, бозгашти мол PIN-и соҳибкорро мепурсад',

    reportsNetMarginLabel: 'Фоидаи софи мол (маржа)',
    reportsReturnsAndDefectLabel: 'Бозгашт ва брак',
    reportsReturnsCount: (n) => `Бозгаштҳо: ${n}`,

    profileTitle: 'Профил ва аккаунт',
    profileEditBtn: 'Тағйир додан',
    profileSaveBtn: 'Сабт кардан',
    profileOwnerNameLabel: 'Номи соҳибкор',
    profileOwnerNamePlaceholder: 'Масалан: Алишер Назаров',
    profilePhoneLabel: 'Телефон',
    profileCityLabel: 'Шаҳр / Ноҳия',
    profileCityPlaceholder: 'Душанбе, Хуҷанд...',
    profileUpdatedToast: 'Маълумоти профил нав шуд',
    profilePlanTitle: 'Нақша ва лимитҳо',
    profilePlanFreeBadge: 'Пилот • Ройгон',
    profileProductsUsage: (count, max) => `Анбор: ${count} / ${max} мол`,
    profileCustomersCount: (count) => `Мизоҷон: ${count}`,
    profileMenuSettings: 'Танзимоти барнома',
    profileMenuSettingsDesc: 'Мавзӯъ, аниматсия, PIN, QR ва модулҳо',
    profileMenuSync: 'Синхронизатсия ва нусхаи эҳтиётӣ',
    profileSyncOk: 'Синхронизатсия шудааст',
    profileSyncQueued: (n) => `Дар навбат: ${n}`,
    profileSyncNowBtn: 'Навсозӣ',
    profileExportCsvBtn: 'Экспорти CSV',
    profileMenuUpdates: 'Санҷиши навсозӣ',
    profileUpdatesUpToDate: (v) => `Шумо версияи охирини ${v}-ро доред`,
    profileUpdatesAvailable: (v) => `Версияи нави ${v} дастрас аст!`,
    profileUpdatesNowBtn: 'Ҳозир нав кун',
    profileUpdatesChecking: 'Санҷиш...',
    profileMenuFaq: 'Маълумотнома (FAQ)',
    profileMenuDonate: 'Чойпулӣ (Дастгирии муаллиф)',
    profileMenuSupport: 'Навиштан ба дастгирӣ',
    profileMenuShare: 'Мубодила бо ҳамкорон',
    profileShareText: 'Дафтарча — дафтари ҳушманди мағоза (қарз, хазина, анбор). Санҷед:',
    profileShareCopied: 'Пайванд нусхабардорӣ шуд',
    profileEnterOwnerBtn: 'Ворид шудан ҳамчун Соҳибкор (PIN)',
    profileFooterMadeIn: 'Барои тиҷорати хурди Тоҷикистон сохта шудааст 🇹🇯',
    profileFaqItems: [
      {
        q: 'Чӣ тавр баст (смена)-ро ба фурӯшанда супорем?',
        a: 'Ба Танзимот → Амният гузаред, PIN-и 4-рақама гузоред ва «Ба режими Фурӯшанда гузаштан»-ро пахш кунед. Ҳисобот, нархи харид ва маблағҳои умумӣ пинҳон мешаванд.',
      },
      {
        q: 'Вуруди овозӣ чӣ тавр кор мекунад?',
        a: 'Тугмаи микрофонро пахш карда бо тоҷикӣ ё русӣ гӯед: «Ба Фарҳод 20 дафтар ба 100 сомонӣ фурӯхтам». Барнома матнро шинохта пеш аз сабт барои тасдиқ нишон медиҳад.',
      },
      {
        q: 'Бозгашти молро чӣ тавр сабт кунем?',
        a: 'Дар дохили фурӯш ё бахши «Молҳо → Анбор → Бозгашт» молро интихоб кунед: ба анбор ё брак, баргардонидани пул аз хазина ё кам кардани қарз.',
      },
      {
        q: 'Пайванди шахсӣ ба мизоҷ чист?',
        a: 'Дар корти мизоҷ «Пайванд»-ро пахш кунед. Мизоҷ бе бақайдгирӣ қарз, таърих ва QR-и пардохтро мебинад.',
      },
      {
        q: 'Оё бе интернет кор мекунад?',
        a: 'Бале! Ҳангоми набудани шабака сабтҳо дар навбати офлайн нигоҳ дошта мешаванд ва пас аз пайдо шудани интернет худкор ба база мераванд.',
      },
      {
        q: 'Оё метавон Анборро хомӯш кард?',
        a: 'Бале, дар Танзимот → Модулҳои мағоза метавонед «Ҳисоби молҳо (Анбор)»-ро хомӯш кунед.',
      },
    ],
    donateTitle: 'Чойпулӣ ☕',
    donateMessage:
      'Агар Дафтарча ба мағозаи шумо кӯмак кунад, метавонед барои муаллиф чойпулӣ фиристед. Ҳар як дастгирӣ барои рушди барнома кӯмак мекунад!',
    donateQrHint: 'Рақамро бо як пахш нусхабардорӣ кунед',
    donateCopiedToast: 'Рақам нусхабардорӣ шуд',

    voiceIntentSale: 'Фурӯш (пардохт шуд)',
    voiceIntentRestock: 'Воридот ба анбор',
    voiceIntentShopping: 'Рӯйхати бозор',
    voiceIntentReturn: 'Бозгашти мол',
    voiceSampleV8: [
      'Ба Фарҳод 20 дафтар ба 100 сомонӣ фурӯхтам',
      'Фарҳод 2 дафтарро баргардонд, брак',
      'Алишер 2 нон ва шакар ба қарз гирифт',
    ],

    cashModalNewSaleTitle: 'Фурӯши нав',
    customerPickerSearchPlaceholder: 'Ҷустуҷӯ аз рӯи ном ё телефон...',
    customerPickerShowingRecent: (shown, total) =>
      `Охирин ${shown} аз ${total} нишон дода шуд — ҷустуҷӯро истифода баред`,
    customerPickerEmptySearch: 'Мизоҷ ёфт нашуд',
    homeQuickDebtPickCustomer: 'Мизоҷро интихоб кунед',
    cashSearchPlaceholder: 'Ҷустуҷӯ аз рӯи мизоҷ, мол, маблағ...',

    navFinanceReturns: 'Бозгашт',
    swipeReturnShort: 'Бозгашт',
    swipeRestockShort: 'Воридот',
    swipeCashHint: 'Свайп ба чап — Бозгашт / Тағй. / Нест',
    swipeInventoryHint: 'Свайп ба чап — Воридот / Тағй. / Нест',
    restockQtyShortLabel: (unit) => `Миқдор (${unit})`,
    restockUnitPriceShortLabel: 'Нархи харид (1 воҳ.)',
    supplierPickerNone: 'Бе таъминкунанда',
    supplierPickerSearchPlaceholder: 'Ҷустуҷӯи таъминкунанда...',
    supplierPickerEmptySearch: 'Таъминкунанда ёфт нашуд',
    supplierAddProductsToggle: 'Иловаи мол ба анбор',
    returnsFilterAll: 'Ҳама',
    returnsFilterRestock: 'Ба анбор',
    returnsFilterDefect: 'Брак',
    returnsSearchPlaceholder: 'Ҷустуҷӯ аз рӯи мол, мизоҷ, сабаб...',
    returnsSummaryRestock: 'Ба анбор',
    returnsSummaryDefect: 'Брак',
    returnsSummaryTotal: 'Ҳамагӣ',
  },
  ru: {
    appSubtitleV8: 'Умная тетрадь магазина',
    navHome: 'Главная',
    navFinance: 'Финансы',
    navGoods: 'Товары',
    navReportsV8: 'Отчёт',
    goodsTabInventory: 'Склад',
    goodsTabShopping: 'На базар',
    goodsTabSuppliers: 'Поставщики',
    profileOpenAria: 'Открыть профиль',

    greetingByPeriod: {
      morning: 'Доброе утро',
      day: 'Добрый день',
      evening: 'Добрый вечер',
      night: 'Доброй ночи',
    },
    greetingSubMorningDay: 'Удачной торговли!',
    greetingSubEveningOwner: 'Пора подвести итоги дня',
    greetingSubNight: 'Все записи надёжно сохранены',

    homeKpiTodayRevenue: 'Выручка сегодня',
    homeKpiSalesCount: (n) => `Продаж: ${n}`,
    homeKpiInventoryTitle: 'Склад',
    homeKpiInventoryItems: (count, max) => `Позиций: ${count} / ${max}`,
    homeKpiInventoryLow: (count) => `Мало: ${count}`,
    homeKpiInventoryCost: (amount) => `По закупу: ${amount}`,
    homeQuickSale: 'Продажа',
    homeQuickDebt: 'В долг',
    homeQuickPayDebt: 'Оплата долга',
    homeQuickExpense: 'Расход',
    homeAttentionTitle: 'Требует внимания',
    homeAttentionDueCustomers: (n) => `Сегодня должны вернуть: ${n} чел.`,
    homeAttentionDueSuppliers: (n) => `Пора оплатить поставщикам: ${n}`,
    homeAttentionLowStock: (n) => `Заканчиваются товары: ${n} поз.`,
    homeRecentTodayTitle: 'Последние операции сегодня',
    homeRecentSeeAll: 'Смотреть все →',
    homeRecentEmpty: 'Сегодня операций пока нет',
    homeQuickPayPickCustomer: 'Выберите должника',
    homeQuickPayNoDebtors: 'Активных должников сейчас нет',

    inventoryTitle: 'Склад',
    inventorySearchPlaceholder: 'Поиск товара...',
    inventoryLimitReached: (max) => `Достигнут лимит склада (${max} товаров)`,
    inventoryFilterAll: 'Все',
    inventoryFilterLow: 'Мало на складе',
    inventoryCategories: {
      groceries: 'Продукты',
      drinks: 'Напитки',
      bakery_dairy: 'Хлеб / Молочка',
      household: 'Быт. химия',
      sweets: 'Сладости',
      other: 'Прочее',
    },
    productUnits: {
      pcs: 'шт',
      kg: 'кг',
      l: 'л',
      pack: 'уп',
    },
    inventoryEmptyTitle: 'Склад пока пуст',
    inventoryEmptyHint: 'Добавьте основные товары магазина (до 500 позиций)',
    inventoryAddBtn: '+ Товар',
    inventoryLowBadge: 'Мало',
    inventoryToShoppingBtn: '+ На базар',
    inventoryAddedToShoppingToast: (name) => `«${name}» добавлено в список на базар`,
    inventoryRestockBtn: '+ Приход',
    inventoryReturnsBtn: (count) => (count > 0 ? `Возвраты (${count})` : 'Возвраты'),
    inventoryBuyPriceHidden: 'Только для владельца',
    productModalAddTitle: 'Новый товар',
    productModalEditTitle: 'Редактировать товар',
    productNameLabel: 'Название товара',
    productNamePlaceholder: 'Например: Масло 1л или Тетрадь',
    productSellPriceLabel: 'Цена продажи (сомони)',
    productBuyPriceLabel: 'Цена закупки (необязательно)',
    productBuyPriceHint: 'Скрыта от продавца, нужна для расчёта маржи',
    productMarginPreview: (somoni, pct) => `Маржа: +${somoni} (${pct}%)`,
    productStockLabel: 'Остаток на складе',
    productMinStockLabel: 'Мин. остаток (порог)',
    productUnitLabel: 'Единица',
    productCategoryLabel: 'Категория',
    productSupplierLabel: 'Поставщик (опц.)',
    productSupplierNone: 'Не выбран',
    productSavedToast: 'Товар сохранён',
    productDeletedToast: 'Товар удалён',
    productDeleteTitle: 'Удалить товар?',
    productDeleteBody: (name) => `«${name}» будет удалён со склада.`,

    restockModalTitle: 'Приход товара на склад',
    restockQtyLabel: 'Количество прихода',
    restockUnitPriceLabel: 'Цена закупки этой партии (за 1 ед.)',
    restockUpdateBasePrice: 'Обновить базовую цену закупки',
    restockPaymentModeLabel: 'Как оплачено?',
    restockModeCash: 'Из кассы',
    restockModeSupplierDebt: 'В долг поставщику',
    restockModeStockOnly: 'Просто добавить на склад',
    restockTotalLabel: 'Сумма партии',
    restockSavedToast: 'Приход на склад записан',
    restockSelectSupplierError: 'Выберите поставщика для записи в долг',

    saleCustomerLabel: 'Клиент (необязательно, без долга)',
    saleCustomerNone: 'Без клиента (розница)',
    saleCustomerPaidBadge: 'Покупка • Оплачено',
    lineItemsAddToggle: 'Добавить товары со склада',
    lineItemsSearchPlaceholder: 'Поиск товара на складе...',
    lineItemsSelectedCount: (n) => `Выбрано: ${n}`,
    lineItemsPricePerUnit: 'Цена',
    lineItemsSubtotal: 'Подытог',
    lineItemsDiscountLabel: 'Скидка',
    lineItemsDiscountModePct: '%',
    lineItemsDiscountModeSum: 'Сумма (с.)',
    lineItemsDiscountModeCustom: 'Своя цена',
    lineItemsCustomTotalPlaceholder: 'Итоговая сумма',
    lineItemsTotal: 'Итого',
    lineItemsInStock: (qty, unit) => `Остаток: ${qty} ${unit}`,

    returnsTitle: 'Возвраты товаров',
    returnsNewBtn: '+ Оформить возврат',
    returnsEmpty: 'Возвратов пока нет',
    returnItemBtn: 'Вернуть товар',
    returnModalTitle: 'Возврат товара',
    returnConditionLabel: 'Состояние товара',
    returnConditionRestock: 'На склад',
    returnConditionDefect: 'Брак / Списание',
    returnRefundMethodLabel: 'Возврат денег',
    returnRefundCash: 'Из кассы (Наличные)',
    returnRefundQr: 'Из кассы (QR / Карта)',
    returnRefundReduceDebt: 'Списать с долга клиента',
    returnReasonLabel: 'Причина возврата',
    returnReasonChips: ['Не подошёл', 'Брак', 'Срок годности', 'Ошибка продавца'],
    returnSelectProduct: 'Выберите товар',
    returnSavedToast: 'Возврат товара оформлен',
    returnSellerLockedHint: 'Возврат товара требует PIN владельца',

    settingsModulesSection: 'Модули магазина',
    settingsInventoryToggle: 'Учёт товаров (Склад)',
    settingsInventoryHint: 'Раздел «Склад», остатки и выбор товаров при продаже',
    settingsSellerAllowReturns: 'Разрешить продавцу возврат товара',
    settingsSellerAllowReturnsHint: 'Если выключено — возврат требует PIN владельца',

    reportsNetMarginLabel: 'Чистая маржа с продаж',
    reportsReturnsAndDefectLabel: 'Возвраты и брак',
    reportsReturnsCount: (n) => `Возвратов: ${n}`,

    profileTitle: 'Профиль и аккаунт',
    profileEditBtn: 'Редактировать',
    profileSaveBtn: 'Сохранить',
    profileOwnerNameLabel: 'Имя владельца',
    profileOwnerNamePlaceholder: 'Например: Алишер Назаров',
    profilePhoneLabel: 'Телефон',
    profileCityLabel: 'Город / Район',
    profileCityPlaceholder: 'Душанбе, Худжанд...',
    profileUpdatedToast: 'Профиль обновлён',
    profilePlanTitle: 'Мой план и лимиты',
    profilePlanFreeBadge: 'Пилот • Бесплатный',
    profileProductsUsage: (count, max) => `Склад: ${count} / ${max} товаров`,
    profileCustomersCount: (count) => `Клиентов: ${count}`,
    profileMenuSettings: 'Настройки приложения',
    profileMenuSettingsDesc: 'Тема, анимации, PIN, QR и модули',
    profileMenuSync: 'Синхронизация и резервная копия',
    profileSyncOk: 'Синхронизировано',
    profileSyncQueued: (n) => `В очереди: ${n}`,
    profileSyncNowBtn: 'Синхронизировать',
    profileExportCsvBtn: 'Экспорт CSV',
    profileMenuUpdates: 'Проверить обновления',
    profileUpdatesUpToDate: (v) => `У вас последняя версия ${v}`,
    profileUpdatesAvailable: (v) => `Доступна новая версия ${v}!`,
    profileUpdatesNowBtn: 'Обновить сейчас',
    profileUpdatesChecking: 'Проверяем...',
    profileMenuFaq: 'Справка (FAQ)',
    profileMenuDonate: 'Чойпулӣ (Поддержать разработчика)',
    profileMenuSupport: 'Написать в поддержку',
    profileMenuShare: 'Поделиться с коллегой',
    profileShareText: 'Дафтарча — умная тетрадь магазина (долги, касса, склад). Попробуйте:',
    profileShareCopied: 'Приглашение скопировано',
    profileEnterOwnerBtn: 'Войти как Владелец (PIN)',
    profileFooterMadeIn: 'Сделано для малого бизнеса Таджикистана 🇹🇯',
    profileFaqItems: [
      {
        q: 'Как передать смену продавцу?',
        a: 'Откройте Настройки → Безопасность, задайте 4-значный PIN и нажмите «Передать смену продавцу». Отчёты, закупочные цены и общие итоги автоматически скроются.',
      },
      {
        q: 'Как работает голосовой ввод ИИ?',
        a: 'Нажмите кнопку микрофона и скажите на русском или таджикском, например: «Продал Фарходу 20 тетрадей за 100 сомони». ИИ распознает операцию и покажет форму для проверки перед сохранением.',
      },
      {
        q: 'Как оформить возврат товара?',
        a: 'Откройте любую продажу или раздел «Товары → Склад → Возвраты». Выберите состояние (На склад или Брак) и способ возврата (Из кассы или Списать с долга).',
      },
      {
        q: 'Как отправить клиенту его личную ссылку?',
        a: 'Откройте карточку клиента и нажмите «Ссылка». Покупатель без регистрации увидит свой баланс, историю и ваш QR для оплаты.',
      },
      {
        q: 'Работает ли приложение без интернета?',
        a: 'Да! Новые операции сохраняются в офлайн-очередь и автоматически синхронизируются, когда вернётся связь.',
      },
      {
        q: 'Можно ли отключить Склад, если он не нужен?',
        a: 'Да, в Настройках → Модули магазина можно выключить «Учёт товаров (Склад)» в один клик.',
      },
    ],
    donateTitle: 'Чойпулӣ ☕',
    donateMessage:
      'Если Дафтарча помогает вашему магазину, вы можете угостить разработчика чаем. Ваша поддержка помогает развивать приложение!',
    donateQrHint: 'Нажмите на номер, чтобы скопировать в 1 тап',
    donateCopiedToast: 'Номер скопирован',

    voiceIntentSale: 'Продажа (оплачено)',
    voiceIntentRestock: 'Приход на склад',
    voiceIntentShopping: 'Список на базар',
    voiceIntentReturn: 'Возврат товара',
    voiceSampleV8: [
      'Продал Фарходу 20 тетрадей за 100 сомони',
      'Фарход вернул 2 тетради, брак',
      'Алишер взял 2 хлеба и сахар в долг',
    ],

    cashModalNewSaleTitle: 'Новая продажа',
    customerPickerSearchPlaceholder: 'Поиск по имени или телефону...',
    customerPickerShowingRecent: (shown, total) =>
      `Показаны последние ${shown} из ${total} — воспользуйтесь поиском`,
    customerPickerEmptySearch: 'Клиенты не найдены',
    homeQuickDebtPickCustomer: 'Выберите клиента',
    cashSearchPlaceholder: 'Поиск по клиенту, товару, сумме...',

    navFinanceReturns: 'Возвраты',
    swipeReturnShort: 'Возврат',
    swipeRestockShort: 'Приход',
    swipeCashHint: 'Свайп влево — Возврат / Изм. / Удал.',
    swipeInventoryHint: 'Свайп влево — Приход / Изм. / Удал.',
    restockQtyShortLabel: (unit) => `Кол-во (${unit})`,
    restockUnitPriceShortLabel: 'Цена закупа (1 ед.)',
    supplierPickerNone: 'Без поставщика',
    supplierPickerSearchPlaceholder: 'Поиск поставщика...',
    supplierPickerEmptySearch: 'Поставщики не найдены',
    supplierAddProductsToggle: 'Добавить товары на склад',
    returnsFilterAll: 'Все',
    returnsFilterRestock: 'На склад',
    returnsFilterDefect: 'Брак',
    returnsSearchPlaceholder: 'Поиск по товару, клиенту, причине...',
    returnsSummaryRestock: 'На склад',
    returnsSummaryDefect: 'Брак',
    returnsSummaryTotal: 'Сумма',
  },
};
