import type { CashCategory, Language, PaymentBank } from '../types';
import { v8Translations, type V8TranslationStrings } from './v8Translations';

export interface TranslationDict extends V8TranslationStrings {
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

  // Bottom Navigation
  navAriaLabel: string;
  navDebts: string;
  navCashbox: string;
  navProcurement: string;
  navReports: string;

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

  // Dashboard / Debts
  kpiTotalDebtLabel: string;
  kpiActiveDebtors: (count: number) => string;
  kpiTotalCustomers: (count: number) => string;
  searchLabel: string;
  searchPlaceholder: string;
  searchClear: string;
  filterAll: string;
  filterDebt: string;
  filterOverdue: string;
  filterPaid: string;
  overdueHintBadge: string;
  limitExceededBadge: string;
  creditLimitLabel: (amount: string) => string;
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
  customerCreditLimitLabel: string;
  customerCreditLimitPlaceholder: string;
  customerCreditLimitHint: string;
  customerCreditLimitError: string;
  customerInitialDebtLabel: string;
  customerInitialDebtPlaceholder: string;
  customerInitialDebtHint: string;
  customerInitialDebtError: string;
  customerInitialDebtComment: string;
  customerCreatedToast: string;
  customerUpdatedToast: string;

  // Cashbox (v2)
  cashTitle: string;
  cashPeriodToday: string;
  cashPeriodWeek: string;
  cashPeriodMonth: string;
  cashIncomeLabel: string;
  cashExpenseLabel: string;
  cashProfitLabel: string;
  cashMethodCash: string;
  cashMethodQr: string;
  cashMethodQrFull: string;
  cashMethodLabel: string;
  cashBreakdownLabel: string;
  btnAddIncome: string;
  btnAddExpense: string;
  cashModalIncomeTitle: string;
  cashModalExpenseTitle: string;
  cashCategoryLabel: string;
  cashCategories: Record<CashCategory, string>;
  cashCommentPlaceholder: string;
  cashEntriesTitle: string;
  cashEmptyTitle: string;
  cashEmptyHint: string;
  cashSavedIncome: (amount: string) => string;
  cashSavedExpense: (amount: string) => string;
  cashDeleteTitle: string;
  cashDeleteBody: (amount: string) => string;
  cashDeletedToast: string;

  // Procurement: Shopping List & Suppliers (v2)
  procurementTitle: string;
  procurementTabShopping: string;
  procurementTabSuppliers: string;
  shoppingItemPlaceholder: string;
  shoppingQtyPlaceholder: string;
  shoppingAddAria: string;
  shoppingSendWhatsApp: string;
  shoppingClearBought: string;
  shoppingEmptyTitle: string;
  shoppingEmptyHint: string;
  shoppingToBuyCount: (count: number) => string;
  shoppingBoughtCount: (count: number) => string;
  shoppingAddedToast: string;
  shoppingClearedToast: string;
  shoppingNothingToSend: string;
  shoppingWhatsAppHeader: (shopName: string) => string;
  shoppingDeleteItemAria: string;

  suppliersOwedTotalLabel: string;
  suppliersCountLabel: (count: number) => string;
  suppliersWithDebtCount: (count: number) => string;
  addSupplierFab: string;
  suppliersEmptyTitle: string;
  suppliersEmptyHint: string;
  supplierOwedShort: string;
  supplierSettledBadge: string;
  supplierCurrentDebt: string;
  supplierSettledHint: string;
  supplierBtnGoods: string;
  supplierBtnPaid: string;
  supplierModalGoodsTitle: string;
  supplierModalPaidTitle: string;
  supplierGoodsChips: string[];
  supplierPaidChips: string[];
  supplierTxGoodsLabel: string;
  supplierTxPaidLabel: string;
  supplierSavedGoods: (amount: string) => string;
  supplierSavedPaid: (amount: string) => string;
  supplierTxDeleteTitle: string;
  supplierTxDeleteBody: (amount: string) => string;
  supplierTxDeletedToast: string;
  addSupplierTitle: string;
  editSupplierTitle: string;
  supplierNameLabel: string;
  supplierNamePlaceholder: string;
  supplierNameError: string;
  supplierNotesPlaceholder: string;
  supplierInitialDebtLabel: string;
  supplierInitialDebtComment: string;
  supplierCreatedToast: string;
  supplierUpdatedToast: string;
  supplierDeleteBtn: string;
  supplierDeleteTitle: string;
  supplierDeleteBody: (name: string) => string;
  supplierDeletedToast: string;
  supplierNotFound: string;
  backToSuppliers: string;

  // Reports (v2)
  reportsTitle: string;
  reportsPeriod7: string;
  reportsPeriod30: string;
  reportsPeriod180: string;
  reportsBusinessBalance: string;
  reportsNetProfit: string;
  reportsCustomersOweUs: string;
  reportsWeOweSuppliers: string;
  reportsNetDebtPosition: string;
  reportsChartTitle: string;
  reportsChartSubtitle: string;
  reportsChartNoData: string;
  reportsTopDebtorsTitle: string;
  reportsTopDebtorsEmpty: string;
  reportsExportBtn: string;
  reportsExportDone: string;

  // v8 KPI Carousels & 4 SVG Charts
  carouselDotAria: (index: number, total: number) => string;
  kpiRiskTitle: string;
  kpiOverdueCount: (n: number) => string;
  kpiDueTodaySum: (amount: string) => string;
  kpiDebtFlow30Title: string;
  kpiReturnedLabel: string;
  kpiIssuedLabel: string;
  kpiReturnRate: (pct: number) => string;
  kpiCashProfitTitle: string;
  kpiCashVsQrTitle: string;
  kpiDayPaceTitle: string;
  kpiTodayOpsCount: (n: number) => string;
  kpiVsYesterday: (delta: string) => string;
  kpiNoYesterdayData: string;
  kpiSuppliersDueSoon: (amount: string) => string;
  kpiProcurementMonthTitle: string;
  kpiPaidSuppliers30d: string;
  kpiShoppingListItems: (n: number) => string;
  kpiBusinessHealthTitle: string;
  kpiBusinessHealthFormula: string;
  kpiPeriodCompareTitle: string;
  kpiRevenueChange: string;
  kpiExpenseChange: string;
  kpiVsPrevPeriod: string;
  kpiNoPrevData: string;
  chartCashFlowTitle: string;
  chartAvgIncome: (amount: string) => string;
  chartNetShort: string;
  chartTapHint: string;
  chartExpenseDonutTitle: string;
  chartExpenseDonutEmpty: string;
  chartAllExpenses: string;
  chartDebtFlowTitle: string;
  chartDebtIssued: string;
  chartDebtReturned: string;
  chartDebtNoData: string;
  chartDebtGrowing: (amount: string) => string;
  chartDebtShrinking: (amount: string) => string;
  chartDebtBalanced: string;
  chartPaymentMixTitle: string;
  chartBestDaysTitle: string;
  chartBestDaysSubtitle: string;
  chartBestDayBadge: (day: string) => string;

  // v9 Performance, Motion, Haptics & Swipe Actions
  settingsAnimationsLabel: string;
  settingsAnimationsHint: string;
  settingsHapticsLabel: string;
  settingsHapticsHint: string;
  swipeEditShort: string;
  swipeDeleteShort: string;
  swipeLeftHint: string;

  // Settings
  settingsTitle: string;
  settingsAppearanceSection: string;
  settingsAppearanceHint: string;
  settingsThemeModeLabel: string;
  settingsThemeLight: string;
  settingsThemeDark: string;
  settingsThemeAuto: string;
  settingsThemeAutoCurrent: (current: string) => string;
  settingsAccentLabel: string;
  settingsAccentNames: {
    emerald: string;
    blue: string;
    violet: string;
    amber: string;
    rose: string;
  };
  settingsFontSizeLabel: string;
  settingsFontNormal: string;
  settingsFontLarge: string;
  settingsFontXLarge: string;
  settingsPreviewLabel: string;
  settingsPreviewSampleName: string;
  settingsPreviewSampleAction: string;

  // v6.0: Compact Dashboard, All Customers Page & Supplier Due Dates
  dashboardRecentTitle: string;
  allCustomersBtn: (count: number) => string;
  allCustomersTitle: string;
  allCustomersSortLabel: string;
  allCustomersSortDebt: string;
  allCustomersSortUpdated: string;
  allCustomersSortName: string;
  allCustomersLoadMore: (remaining: number) => string;
  allCustomersShowingCount: (shown: number, total: number) => string;
  supplierDueDateLabel: string;
  dueDateIn14Days: string;
  supplierDueBannerTitle: (amount: string, count: number) => string;
  supplierDueBannerHint: string;
  supplierDueFilterActive: string;
  supplierDueOverduePrefix: (dateLabel: string) => string;
  supplierDuePayPrefix: (dateLabel: string) => string;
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

  // Relative dates & weekdays
  today: string;
  tomorrow: string;
  yesterday: string;
  monthsShort: string[];
  weekdaysShort: string[];

  // v3.0: Privacy Mode & Roles / PIN Security
  privacyHideAria: string;
  privacyShowAria: string;
  privacyLockedAria: string;
  ownerOnlyHint: string;
  maskedAmount: string;
  roleOwner: string;
  roleSeller: string;
  roleSellerTag: string;
  switchToSellerBtn: string;
  switchToOwnerBtn: string;
  enterOwnerPinBtn: string;
  securitySectionTitle: string;
  securitySectionHint: string;
  securityPinEnabled: string;
  securityPinDisabled: string;
  securitySetPinBtn: string;
  securityChangePinBtn: string;
  securityRemovePinBtn: string;
  securityPrivacyDefaultLabel: string;
  securityPrivacyDefaultHint: string;
  securitySellerBannerTitle: string;
  securitySellerBannerHint: string;
  reportsLockedTitle: string;
  reportsLockedDesc: string;
  pinSetupTitle: string;
  pinConfirmTitle: string;
  pinUnlockTitle: string;
  pinDisableTitle: string;
  pinEnterHint: string;
  pinSetupForSellerHint: string;
  pinConfirmHint: string;
  pinMismatchError: string;
  pinWrongError: string;
  pinSetSuccessToast: string;
  pinRemovedToast: string;
  switchedToSellerToast: string;
  switchedToOwnerToast: string;

  // v3.0: Receipt PNG Generator
  btnSendReceipt: string;
  receiptModalTitle: string;
  receiptTitleBanner: string;
  receiptCustomerLabel: string;
  receiptBalanceLabel: string;
  receiptLastOpsTitle: string;
  receiptNoOps: string;
  receiptFooterThanks: string;
  receiptShareBtn: string;
  receiptDownloadBtn: string;
  receiptDownloadedToast: string;
  receiptSharedToast: string;

  // v3.0: Promised Due Date ("До зарплаты / То маош")
  dueDateLabel: string;
  dueDateIn3Days: string;
  dueDateInWeek: string;
  dueDateFirstOfMonth: string;
  dueDatePickCustom: string;
  dueDateClear: string;
  dueDateChipPrefix: (dateLabel: string) => string;
  dueTodayBannerTitle: (amount: string, count: number) => string;
  dueTodayBannerHint: string;
  dueTodayFilterActive: string;
  filterDueToday: string;

  // v3.0: Built-in Calculator
  calcPreviewPrefix: string;

  // v3.0: Offline Status & Queue
  offlineBannerText: string;
  offlinePendingCount: (count: number) => string;
  offlineSyncingText: string;
  offlineSyncedToast: string;
  pendingSyncTag: string;

  // v4.0: Payment QR & Transfer Details
  paymentSectionTitle: string;
  paymentSectionHint: string;
  paymentBankLabel: string;
  paymentBankNames: Record<PaymentBank, string>;
  paymentPhoneLabel: string;
  paymentPhonePlaceholder: string;
  paymentCardLabel: string;
  paymentCardPlaceholder: string;
  paymentQrLabel: string;
  paymentQrUploadBtn: string;
  paymentQrReplaceBtn: string;
  paymentQrRemoveBtn: string;
  paymentQrCompressing: string;
  paymentQrError: string;
  paymentQrHint: string;
  paymentIncludeToggleLabel: string;
  paymentIncludeToggleHint: string;
  paymentSavedToast: string;
  paymentReceiptSectionTitle: string;
  paymentCardShort: string;
  reminderPaymentLine: (bank: string, details: string) => string;
  quickQrButtonAria: string;
  quickQrModalTitle: string;
  quickQrScanHint: string;
  quickQrCopyPhoneBtn: string;
  quickQrCopyCardBtn: string;
  quickQrCopiedToast: string;

  // v5.0: AI Voice Input
  voiceButtonAria: string;
  voiceModalTitle: string;
  voiceTapToStart: string;
  voiceTapToStop: string;
  voiceListeningHint: string;
  voiceProcessingText: string;
  voiceAutoStopHint: string;
  voicePermissionDenied: string;
  voiceNotSupported: string;
  voiceEmptyRecording: string;
  voiceServerUnavailable: string;
  voiceDemoModeNotice: string;
  voiceDemoTryExamplesLabel: string;
  voiceDemoExamples: string[];
  voiceTextFallbackLabel: string;
  voiceTextFallbackPlaceholder: string;
  voiceTextAnalyzeBtn: string;
  voiceTranscriptLabel: string;
  voiceConfirmSectionLabel: string;
  voiceIntentLabel: string;
  voiceIntentDebt: string;
  voiceIntentPayment: string;
  voiceIntentCashIncome: string;
  voiceIntentCashExpense: string;
  voiceCustomerLabel: string;
  voiceCreateNewCustomerOption: (name: string) => string;
  voiceSelectCustomerPlaceholder: string;
  voiceNewCustomerNamePlaceholder: string;
  voiceCustomerRequiredError: string;
  voiceConfirmSaveBtn: string;
  voiceRecordAgainBtn: string;
  voiceUnknownIntentHint: string;

  // v5.0: Public Customer Cabinet & Share Link
  btnCustomerShareLink: string;
  shareLinkModalTitle: string;
  shareLinkModalHint: string;
  shareLinkCopyBtn: string;
  shareLinkCopiedToast: string;
  shareLinkWhatsAppBtn: string;
  shareLinkPreviewBtn: string;
  shareLinkToggleLabel: string;
  shareLinkToggleHint: string;
  shareLinkRotateBtn: string;
  shareLinkRotatedToast: string;
  shareLinkEnabledToast: string;
  shareLinkDisabledToast: string;
  shareLinkDisabledWarning: string;
  shareLinkWhatsAppText: (customerName: string, shopName: string, url: string) => string;
  publicCabinetLoading: string;
  publicCabinetNotFoundTitle: string;
  publicCabinetNotFoundDesc: string;
  publicCabinetBackToAppBtn: string;
  publicCabinetLastUpdated: (dateStr: string) => string;
  publicCabinetPaySectionTitle: string;
  publicCabinetPayScanHint: string;
  publicCabinetHistoryTitle: string;
  publicCabinetHistoryEmpty: string;
  publicCabinetFooterBrand: string;
  publicCabinetFooterCta: string;

  // v7.0: Backdated operation date, Edit modals, FIFO per-row statuses, Swipes, Seller Permissions & Pagination
  txDateLabel: string;
  txDateOther: string;
  txModalEditDebtTitle: string;
  txModalEditPaymentTitle: string;
  supplierModalEditGoodsTitle: string;
  supplierModalEditPaidTitle: string;
  cashModalEditIncomeTitle: string;
  cashModalEditExpenseTitle: string;
  txUpdatedToast: string;
  supplierTxUpdatedToast: string;
  cashUpdatedToast: string;

  txStatusClosed: (ddmm: string) => string;
  txStatusClosedNoDate: string;
  txStatusRemainingDays: (days: number, ddmm: string) => string;
  txStatusDueToday: string;
  txStatusOverdueDays: (days: number, ddmm: string) => string;
  txStatusOpen: string;
  txStatusPaidOn: (ddmm: string) => string;
  txStatusPartialLeft: (amount: string) => string;

  swipeEditLabel: string;
  swipeDeleteLabel: string;
  swipeHint: string;

  sellerEditPolicyLabel: string;
  sellerEditPolicyHint: string;
  sellerEditPolicyNone: string;
  sellerEditPolicyOwn15m: string;
  sellerEditPolicyAll: string;
  sellerStrictPrivacyLabel: string;
  sellerStrictPrivacyHint: string;
  sellerPolicySavedToast: string;
  suppliersLockedTitle: string;
  suppliersLockedDesc: string;

  loadMoreItems: (step: number, remaining: number) => string;
  showingItemsCount: (shown: number, total: number) => string;
  historySearchPlaceholder: string;

  // Reminders
  reminderDebtTemplate: (name: string, shop: string, amount: string) => string;
  reminderZeroTemplate: (name: string, shop: string) => string;

  // CSV headers
  csvHeaders: {
    name: string;
    phone: string;
    balance: string;
    creditLimit: string;
    status: string;
    notes: string;
    updatedAt: string;
    statusDebt: string;
    statusPaid: string;
    statusCredit: string;
  };
  reportCsv: {
    summarySection: string;
    metricCol: string;
    valueCol: string;
    periodDays: (days: number) => string;
    cashSection: string;
    dateCol: string;
    typeCol: string;
    methodCol: string;
    categoryCol: string;
    amountCol: string;
    commentCol: string;
    customersSection: string;
    suppliersSection: string;
  };

  // Errors
  genericError: string;
  supabaseAuthHint: string;
}

export const translations: Record<Language, TranslationDict> = {
  tg: {
    ...v8Translations.tg,
    appName: 'Дафтарча',
    appTagline: 'Дафтари ҳушманди мағоза',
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

    navAriaLabel: 'Бахшҳои асосӣ',
    navDebts: 'Қарзҳо',
    navCashbox: 'Хазина',
    navProcurement: 'Харид',
    navReports: 'Ҳисобот',

    onboardingTitle: 'Хуш омадед ба Дафтарча',
    onboardingSubtitle: 'Қарзҳо, хазина, харид ва ҳисоботи мағозаро осон ва бе хато дар телефон нигоҳ доред.',
    onboardingLangLabel: 'Забонро интихоб кунед',
    onboardingShopLabel: 'Номи мағоза',
    onboardingShopPlaceholder: 'Масалан: Мағозаи Баракат',
    onboardingShopError: 'Лутфан, номи мағозаро нависед',
    onboardingShopExamples: ['Мағозаи Баракат', 'Мағозаи Файз', 'Дӯкони Ҳамсоя'],
    onboardingStartBtn: 'Оғози кор',
    onboardingTelegramDetected: (label) => `Telegram пайваст шуд: ${label}`,
    onboardingDemoNote: 'Дар реҷаи Demo маълумоти намунавӣ барои 7 рӯзи охир (мизоҷон, хазина, таъминкунандагон) илова мешаванд.',

    kpiTotalDebtLabel: 'Ҳамагӣ дар қарз',
    kpiActiveDebtors: (count) => `Қарздорон: ${count}`,
    kpiTotalCustomers: (count) => `Мизоҷон: ${count}`,
    searchLabel: 'Ҷустуҷӯи мизоҷ',
    searchPlaceholder: 'Ном ё рақами телефон...',
    searchClear: 'Тоза кардани ҷустуҷӯ',
    filterAll: 'Ҳама',
    filterDebt: 'Қарздор',
    filterOverdue: 'Дермонда',
    filterPaid: 'Пардохтшуда',
    overdueHintBadge: '>14 рӯз',
    limitExceededBadge: 'Аз меъёр зиёд',
    creditLimitLabel: (amount) => `Меъёр: ${amount}`,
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
    customerCreditLimitLabel: 'Меъёри қарз / Лимит (ихтиёрӣ)',
    customerCreditLimitPlaceholder: 'Масалан: 500',
    customerCreditLimitHint: 'Агар қарз аз ин меъёр зиёд шавад, огоҳӣ нишон дода мешавад',
    customerCreditLimitError: 'Меъёр бояд аз 0 зиёд бошад',
    customerInitialDebtLabel: 'Қарзи ибтидоӣ (ихтиёрӣ)',
    customerInitialDebtPlaceholder: '0',
    customerInitialDebtHint: 'Агар мизоҷ аллакай қарз дошта бошад',
    customerInitialDebtError: 'Маблағи ибтидоӣ набояд манфӣ бошад',
    customerInitialDebtComment: 'Қарзи ибтидоӣ',
    customerCreatedToast: 'Мизоҷ илова шуд',
    customerUpdatedToast: 'Маълумот нав шуд',

    // Cashbox
    cashTitle: 'Хазина',
    cashPeriodToday: 'Имрӯз',
    cashPeriodWeek: 'Ҳафта',
    cashPeriodMonth: 'Моҳ',
    cashIncomeLabel: 'Даромад',
    cashExpenseLabel: 'Хароҷот',
    cashProfitLabel: 'Фоида',
    cashMethodCash: 'Нақд',
    cashMethodQr: 'Корт/QR',
    cashMethodQrFull: 'QR (Alif/DC)',
    cashMethodLabel: 'Усули пардохт',
    cashBreakdownLabel: 'Тақсимоти даромад',
    btnAddIncome: 'Даромад',
    btnAddExpense: 'Хароҷот',
    cashModalIncomeTitle: 'Сабти даромад',
    cashModalExpenseTitle: 'Сабти хароҷот',
    cashCategoryLabel: 'Категория',
    cashCategories: {
      sales: 'Савдо',
      debt_return: 'Бозгашти қарз',
      wholesale: 'Хариди мол',
      rent: 'Иҷора',
      utilities: 'Барқ / Об',
      salary: 'Маош',
      personal: 'Шахсӣ',
      other: 'Дигар',
    },
    cashCommentPlaceholder: 'Масалан: савдои субҳ ё хариди орд...',
    cashEntriesTitle: 'Амалиётҳои хазина',
    cashEmptyTitle: 'Дар ин давра сабте нест',
    cashEmptyHint: 'Даромад ё хароҷотро бо тугмаҳои боло сабт кунед.',
    cashSavedIncome: (amount) => `Даромад сабт шуд: +${amount}`,
    cashSavedExpense: (amount) => `Хароҷот сабт шуд: −${amount}`,
    cashDeleteTitle: 'Ин сабти хазина нест шавад?',
    cashDeleteBody: (amount) => `Амалиёт ба маблағи ${amount} аз хазина нест карда мешавад.`,
    cashDeletedToast: 'Сабт аз хазина нест шуд',

    // Procurement
    procurementTitle: 'Харид ва таъминкунандагон',
    procurementTabShopping: 'Рӯйхати харид',
    procurementTabSuppliers: 'Таъминкунандагон',
    shoppingItemPlaceholder: 'Номи мол (масалан: Орд 50кг)...',
    shoppingQtyPlaceholder: 'Миқдор (3 халта)',
    shoppingAddAria: 'Илова ба рӯйхат',
    shoppingSendWhatsApp: 'Ирсоли рӯйхат ба WhatsApp',
    shoppingClearBought: 'Тоза кардани харидашудаҳо',
    shoppingEmptyTitle: 'Рӯйхати харид холӣ аст',
    shoppingEmptyHint: 'Молҳоеро, ки аз бозори яклухт харидан лозим аст, нависед.',
    shoppingToBuyCount: (count) => `Харидан лозим: ${count}`,
    shoppingBoughtCount: (count) => `Харида шуд: ${count}`,
    shoppingAddedToast: 'Ба рӯйхати харид илова шуд',
    shoppingClearedToast: 'Харидашудаҳо тоза шуданд',
    shoppingNothingToSend: 'Ҳамаи молҳо аллакай харида шудаанд',
    shoppingWhatsAppHeader: (shopName) => `Рӯйхати харид барои «${shopName}»:`,
    shoppingDeleteItemAria: 'Нест кардан аз рӯйхат',

    suppliersOwedTotalLabel: 'Қарзи мо ба таъминкунандагон',
    suppliersCountLabel: (count) => `Таъминкунандагон: ${count}`,
    suppliersWithDebtCount: (count) => `Бо қарз: ${count}`,
    addSupplierFab: 'Таъминкунандаи нав',
    suppliersEmptyTitle: 'Ҳанӯз таъминкунанда нест',
    suppliersEmptyHint: 'Яклухтфурӯшон ва молрасонҳоро барои назорати қарзи мағоза илова кунед.',
    supplierOwedShort: 'қарзи мо',
    supplierSettledBadge: 'Ҳисоб баробар',
    supplierCurrentDebt: 'Қарзи мо ба таъминкунанда',
    supplierSettledHint: 'Ҳисоб бо таъминкунанда баробар аст',
    supplierBtnGoods: 'Мол гирифтам',
    supplierBtnPaid: 'Пардохтам',
    supplierModalGoodsTitle: 'Қабули мол ба қарз',
    supplierModalPaidTitle: 'Пардохт ба таъминкунанда',
    supplierGoodsChips: ['Орд ва ғалла', 'Равған', 'Нӯшокиҳо', 'Ширинӣ', 'Маҳсулоти ширӣ', 'Бор'],
    supplierPaidChips: ['Нақд', 'QR / Интиқол', 'Қисман', 'Пурра'],
    supplierTxGoodsLabel: 'Мол гирифтам',
    supplierTxPaidLabel: 'Пардохтам',
    supplierSavedGoods: (amount) => `Қабули мол сабт шуд: +${amount}`,
    supplierSavedPaid: (amount) => `Пардохт сабт шуд: −${amount}`,
    supplierTxDeleteTitle: 'Ин амалиёт нест карда шавад?',
    supplierTxDeleteBody: (amount) => `Сабт ба маблағи ${amount} нест шуда, қарзи таъминкунанда аз нав ҳисоб мешавад.`,
    supplierTxDeletedToast: 'Сабт нест карда шуд',
    addSupplierTitle: 'Таъминкунандаи нав',
    editSupplierTitle: 'Тағйири таъминкунанда',
    supplierNameLabel: 'Ном ё ширкат',
    supplierNamePlaceholder: 'Масалан: Анбори Орд (Бозори Корвон)',
    supplierNameError: 'Номи таъминкунандаро нависед',
    supplierNotesPlaceholder: 'Масалан: Молрасони равған ва шакар',
    supplierInitialDebtLabel: 'Қарзи ибтидоӣ (ихтиёрӣ)',
    supplierInitialDebtComment: 'Қарзи ибтидоӣ ба таъминкунанда',
    supplierCreatedToast: 'Таъминкунанда илова шуд',
    supplierUpdatedToast: 'Маълумот нав шуд',
    supplierDeleteBtn: 'Нест кардани таъминкунанда',
    supplierDeleteTitle: 'Таъминкунанда нест шавад?',
    supplierDeleteBody: (name) => `${name} ва тамоми таърихи ҳисоббаробаркуниҳо нест мешаванд.`,
    supplierDeletedToast: 'Таъминкунанда нест шуд',
    supplierNotFound: 'Таъминкунанда ёфт нашуд',
    backToSuppliers: 'Ба рӯйхати таъминкунандагон',

    // Reports
    reportsTitle: 'Ҳисоботи молиявӣ',
    reportsPeriod7: '7 рӯз',
    reportsPeriod30: '30 рӯз',
    reportsPeriod180: '6 моҳ',
    reportsBusinessBalance: 'Тавозуни тиҷорат',
    reportsNetProfit: 'Фоидаи соф',
    reportsCustomersOweUs: 'Мизоҷон қарздоранд',
    reportsWeOweSuppliers: 'Мо ба таъминкунандагон',
    reportsNetDebtPosition: 'Фарқияти қарзҳо',
    reportsChartTitle: 'Даромад ва хароҷот',
    reportsChartSubtitle: 'Муқоисаи хазина',
    reportsChartNoData: 'Барои ин давра сабтҳои хазина нестанд',
    reportsTopDebtorsTitle: 'Топ-5 қарздорони калон',
    reportsTopDebtorsEmpty: 'Айни ҳол мизоҷони қарздор нестанд',
    reportsExportBtn: 'Экспорти ҳисоботи пурра (CSV)',
    reportsExportDone: 'Ҳисоботи пурра боргирӣ шуд',

    // v8 KPI Carousels & 4 SVG Charts
    carouselDotAria: (index, total) => `Корти ${index} аз ${total}`,
    kpiRiskTitle: 'Хатар ва мӯҳлатгузашта',
    kpiOverdueCount: (n) => `Мӯҳлат гузашт: ${n} нафар`,
    kpiDueTodaySum: (amount) => `Имрӯз мунтазирем: ${amount}`,
    kpiDebtFlow30Title: 'Гардиши қарз (30 рӯз)',
    kpiReturnedLabel: 'Баргардонданд',
    kpiIssuedLabel: 'Додем',
    kpiReturnRate: (pct) => `Бозгашт: ${pct}%`,
    kpiCashProfitTitle: 'Фоидаи соф',
    kpiCashVsQrTitle: 'Нақд ва QR / Корт',
    kpiDayPaceTitle: 'Суръати имрӯз',
    kpiTodayOpsCount: (n) => `Амалиёт имрӯз: ${n}`,
    kpiVsYesterday: (delta) => `${delta} нисбат ба дирӯз`,
    kpiNoYesterdayData: 'Дирӯз даромад набуд',
    kpiSuppliersDueSoon: (amount) => `Пардохти наздик: ${amount}`,
    kpiProcurementMonthTitle: 'Харид дар 30 рӯз',
    kpiPaidSuppliers30d: 'Ба таъминкунандагон пардохт шуд',
    kpiShoppingListItems: (n) => `Дар рӯйхати бозор: ${n} номгӯй`,
    kpiBusinessHealthTitle: 'Вазъи тиҷорат',
    kpiBusinessHealthFormula: 'Фоида + Ба мо қарздоранд − Мо қарздорем',
    kpiPeriodCompareTitle: 'Муқоисаи давраҳо',
    kpiRevenueChange: 'Даромад',
    kpiExpenseChange: 'Хароҷот',
    kpiVsPrevPeriod: 'нисбат ба давраи пеш',
    kpiNoPrevData: 'Маълумот нест',
    chartCashFlowTitle: 'Даромад ва хароҷот',
    chartAvgIncome: (amount) => `Миёна: ${amount}`,
    chartNetShort: 'Соф',
    chartTapHint: 'Барои тафсилот ба сутун пахш кунед',
    chartExpenseDonutTitle: 'Пул ба куҷо меравад',
    chartExpenseDonutEmpty: 'Дар ин давра хароҷот нест',
    chartAllExpenses: 'Ҳама хароҷот',
    chartDebtFlowTitle: 'Қарзҳо: Додем ва Баргардонданд',
    chartDebtIssued: 'Ба қарз додем',
    chartDebtReturned: 'Баргардонданд',
    chartDebtNoData: 'Дар ин давра амалиёти қарзӣ нест',
    chartDebtGrowing: (amount) => `Қарзҳо меафзоянд (+${amount} дар ин давра)`,
    chartDebtShrinking: (amount) => `Қарзҳо кам мешаванд (−${amount})`,
    chartDebtBalanced: 'Тавозуни қарзҳо бе тағйир аст',
    chartPaymentMixTitle: 'Нақд ва QR / Корт',
    chartBestDaysTitle: 'Беҳтарин рӯзҳои ҳафта',
    chartBestDaysSubtitle: 'Даромади миёна дар 30 рӯзи охир',
    chartBestDayBadge: (day) => `Қавитарин: ${day}`,

    // v9 Performance, Motion, Haptics & Swipe Actions
    settingsAnimationsLabel: 'Аниматсия ва эффектҳо',
    settingsAnimationsHint: 'Барои суръатнокӣ дар телефонҳои суст хомӯш кунед',
    settingsHapticsLabel: 'Ларзиши тугмаҳо',
    settingsHapticsHint: 'Эҳсоси ларзиш ҳангоми пахш ва свайп',
    swipeEditShort: 'Тағйир',
    swipeDeleteShort: 'Нест',
    swipeLeftHint: 'Ба чап кашед — Тағйир / Нест',

    // Settings
    settingsTitle: 'Танзимот',
    settingsAppearanceSection: 'Намуди зоҳирӣ',
    settingsAppearanceHint: 'Мавзӯъ, ранги асосӣ ва андозаи матн.',
    settingsThemeModeLabel: 'Мавзӯи экран',
    settingsThemeLight: 'Равшан',
    settingsThemeDark: 'Торик',
    settingsThemeAuto: 'Худкор',
    settingsThemeAutoCurrent: (current) => `Ҳозир: ${current}`,
    settingsAccentLabel: 'Ранги асосӣ',
    settingsAccentNames: {
      emerald: 'Зумуррад',
      blue: 'Кабуд (iOS)',
      violet: 'Бунафш',
      amber: 'Норанҷӣ',
      rose: 'Гулобӣ',
    },
    settingsFontSizeLabel: 'Андозаи матн',
    settingsFontNormal: 'Оддӣ',
    settingsFontLarge: 'Калон',
    settingsFontXLarge: 'Хеле калон',
    settingsPreviewLabel: 'Пешнамоиши зинда',
    settingsPreviewSampleName: 'Фарҳод Раҳимов',
    settingsPreviewSampleAction: 'Қарз',

    dashboardRecentTitle: 'Мизоҷони охирин',
    allCustomersBtn: (count) => `Ҳамаи мизоҷон (${count})`,
    allCustomersTitle: 'Ҳамаи мизоҷон',
    allCustomersSortLabel: 'Тартиб',
    allCustomersSortDebt: 'Аз рӯи қарз (аввал калонҳо)',
    allCustomersSortUpdated: 'Аз рӯи санаи навсозӣ',
    allCustomersSortName: 'Аз рӯи алифбо',
    allCustomersLoadMore: (remaining) => `Бештар нишон додан (+${Math.min(20, remaining)})`,
    allCustomersShowingCount: (shown, total) => `Нишон дода шуд: ${shown} аз ${total}`,
    supplierDueDateLabel: 'Мӯҳлати пардохт (ихтиёрӣ)',
    dueDateIn14Days: 'Пас аз 14 рӯз',
    supplierDueBannerTitle: (amount, count) => `Вақти пардохт ба таъминкунандагон: ${amount} (${count})`,
    supplierDueBannerHint: 'Барои дидани таъминкунандагони мӯҳлаташон расида пахш кунед',
    supplierDueFilterActive: 'Танҳо таъминкунандагони мӯҳлаташон расида',
    supplierDueOverduePrefix: (dateLabel) => `Гузашт · ${dateLabel}`,
    supplierDuePayPrefix: (dateLabel) => `Пардохт: ${dateLabel}`,
    settingsLanguageSection: 'Забони барнома',
    settingsLanguageHint: 'Ҳамаи тугмаҳо, бахшҳо ва матни ёдовариҳо дарҳол иваз мешаванд.',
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
    settingsResetDemoBody: 'Сабтҳои ҷорӣ дар Demo Mode тоза шуда, маълумоти намунавии v2.0 дубора бор мешаванд.',
    settingsResetDemoDone: 'Маълумоти намунавӣ барқарор шуд',

    today: 'Имрӯз',
    tomorrow: 'Фардо',
    yesterday: 'Дирӯз',
    monthsShort: ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
    weekdaysShort: ['Якш', 'Дшб', 'Сшб', 'Чшб', 'Пшб', 'Ҷум', 'Шнб'],

    privacyHideAria: 'Пинҳон кардани маблағҳо',
    privacyShowAria: 'Нишон додани маблағҳо',
    privacyLockedAria: 'Маблағҳои умумӣ бастаанд · Танҳо барои соҳибкор',
    ownerOnlyHint: 'Танҳо барои соҳибкор',
    maskedAmount: '•••• с.',
    roleOwner: 'Соҳибкор',
    roleSeller: 'Фурӯшанда',
    roleSellerTag: 'Фурӯшанда',
    switchToSellerBtn: 'Режими фурӯшанда',
    switchToOwnerBtn: 'Бозгашт ба соҳибкор',
    enterOwnerPinBtn: 'PIN-и соҳибкорро ворид кунед',
    securitySectionTitle: 'Амният ва дастрасӣ',
    securitySectionHint: 'PIN-код барои ҳифзи ҳисобот, танзимот ва интиқоли баст ба фурӯшанда.',
    securityPinEnabled: 'PIN фаъол аст',
    securityPinDisabled: 'PIN насб нашудааст',
    securitySetPinBtn: 'Насб кардани PIN-код (4 рақам)',
    securityChangePinBtn: 'Иваз кардани PIN',
    securityRemovePinBtn: 'Хомӯш кардани PIN',
    securityPrivacyDefaultLabel: 'Пинҳонкунии маблағҳо бо нобаёнӣ',
    securityPrivacyDefaultHint: 'Ҳангоми кушодани барнома маблағҳои умумӣ пӯшида мемонанд.',
    securitySellerBannerTitle: 'Режими фурӯшанда фаъол аст',
    securitySellerBannerHint: 'Тағйири номи мағоза, реквизитҳо, содирот ва несткунии сабтҳо танҳо барои соҳибкор дастрас аст.',
    reportsLockedTitle: 'Ҳисобот танҳо барои соҳибкор',
    reportsLockedDesc: 'Дар режими фурӯшанда дидани фоида ва ҳисоботи умумӣ баста аст. Барои кушодан PIN-коди соҳибкорро ворид кунед.',
    pinSetupTitle: 'PIN-коди нав (4 рақам)',
    pinConfirmTitle: 'PIN-кодро такрор кунед',
    pinUnlockTitle: 'PIN-и соҳибкор',
    pinDisableTitle: 'Тасдиқи хомӯшкунии PIN',
    pinEnterHint: '4 рақамро ворид кунед',
    pinSetupForSellerHint: 'Барои интиқоли баст ба фурӯшанда, аввал PIN-коди 4-рақамаи соҳибкорро насб кунед',
    pinConfirmHint: 'Барои тасдиқ бори дигар ворид кунед',
    pinMismatchError: 'PIN-кодҳо мувофиқат накарданд. Дубора санҷед.',
    pinWrongError: 'PIN-код нодуруст аст',
    pinSetSuccessToast: 'PIN-коди соҳибкор насб шуд',
    pinRemovedToast: 'PIN-код хомӯш карда шуд',
    switchedToSellerToast: 'Баст ба фурӯшанда гузашт',
    switchedToOwnerToast: 'Режими соҳибкор кушода шуд',

    btnSendReceipt: 'Расид фиристодан',
    receiptModalTitle: 'Расид (Чек)',
    receiptTitleBanner: 'РАСИД',
    receiptCustomerLabel: 'Мизоҷ',
    receiptBalanceLabel: 'Бақияи ҷории қарз',
    receiptLastOpsTitle: 'Охирин 5 амалиёт',
    receiptNoOps: 'Ҳанӯз амалиёте нест',
    receiptFooterThanks: 'Ташаккур барои боварӣ! • Daftarcha',
    receiptShareBtn: 'Фиристодан',
    receiptDownloadBtn: 'Боргирӣ (PNG)',
    receiptDownloadedToast: 'Расид (PNG) боргирӣ шуд',
    receiptSharedToast: 'Расид барои ирсол омода шуд',

    dueDateLabel: 'Санаи ваъдаи бозгашт (ихтиёрӣ)',
    dueDateIn3Days: 'Пас аз 3 рӯз',
    dueDateInWeek: 'Пас аз 1 ҳафта',
    dueDateFirstOfMonth: '1-уми моҳ',
    dueDatePickCustom: 'Интихоби сана',
    dueDateClear: 'Тоза',
    dueDateChipPrefix: (dateLabel) => `То ${dateLabel}`,
    dueTodayBannerTitle: (amount, count) => `Имрӯз бояд баргардонанд: ${amount} (${count} наф.)`,
    dueTodayBannerHint: 'Барои дидани рӯйхат ва фиристодани ёдоварӣ пахш кунед',
    dueTodayFilterActive: 'Танҳо бозгаштҳои имрӯза нишон дода мешаванд',
    filterDueToday: 'Имрӯз',

    calcPreviewPrefix: '=',

    offlineBannerText: 'Реҷаи офлайн • Маълумот баъдтар нигоҳ дошта мешавад',
    offlinePendingCount: (count) => `Дар навбат: ${count}`,
    offlineSyncingText: 'Ҳамоҳангсозӣ бо сервер...',
    offlineSyncedToast: 'Ҳамоҳанг шуд',
    pendingSyncTag: 'Офлайн',

    paymentSectionTitle: 'Реквизитҳо ва QR барои пардохт',
    paymentSectionHint: 'Alif Mobi, DC, Эсхата ё Корти Миллӣ барои баргардонидани тези қарз.',
    paymentBankLabel: 'Бонк ё ҳамён',
    paymentBankNames: {
      alif: 'Alif Mobi',
      dc: 'DC (Dushanbe City)',
      eskhata: 'Эсхата',
      korti_milli: 'Корти Миллӣ',
      other: 'Дигар',
    },
    paymentPhoneLabel: 'Рақам барои интиқол',
    paymentPhonePlaceholder: '+992 90 123-45-67',
    paymentCardLabel: 'Рақами корт (ихтиёрӣ)',
    paymentCardPlaceholder: '5058 2701 0000 0000',
    paymentQrLabel: 'Рамзи QR-и мағоза',
    paymentQrUploadBtn: 'Боргузории расми QR-код',
    paymentQrReplaceBtn: 'Иваз кардан',
    paymentQrRemoveBtn: 'Нест кардан',
    paymentQrCompressing: 'Коркарди расми QR...',
    paymentQrError: 'Расми QR-ро коркард кардан нашуд. Файли дигарро интихоб кунед.',
    paymentQrHint: 'Расм худкор то 400×400px хурд карда мешавад (бе интернет низ кор мекунад).',
    paymentIncludeToggleLabel: 'Илова кардани реквизит ва QR ба чек ва ёдовариҳо',
    paymentIncludeToggleHint: 'Дар чеки PNG ва матни WhatsApp / Telegram нишон дода мешавад',
    paymentSavedToast: 'Реквизитҳои пардохт нигоҳ дошта шуданд',
    paymentReceiptSectionTitle: 'Пардохт бо интиқол',
    paymentCardShort: 'Корт',
    reminderPaymentLine: (bank, details) => `\n\nБарои пардохт (${bank}): ${details}`,
    quickQrButtonAria: 'Нишон додани QR-и ман',
    quickQrModalTitle: 'QR барои пардохт',
    quickQrScanHint: 'Телефонро ба харидор нишон диҳед то QR-ро скан кунад',
    quickQrCopyPhoneBtn: 'Нусхаи рақам',
    quickQrCopyCardBtn: 'Нусхаи корт',
    quickQrCopiedToast: 'Реквизит нусха шуд',

    voiceButtonAria: 'Сабти овозӣ бо ИИ',
    voiceModalTitle: 'Сабти овозӣ (ИИ)',
    voiceTapToStart: 'Барои оғоз пахш кунед',
    voiceTapToStop: 'Барои қатъ пахш кунед',
    voiceListeningHint: 'Бигӯед: масалан «Фарҳод 45 сомонӣ қарз гирифт, нону равған»',
    voiceProcessingText: 'ИИ садоро таҳлил мекунад...',
    voiceAutoStopHint: 'Қатъи худкор пас аз 15 сония',
    voicePermissionDenied: 'Дастрасӣ ба микрофон иҷозат дода нашуд. Иҷозатро дар танзимоти браузер фаъол кунед.',
    voiceNotSupported: 'Ин браузер сабти микрофонро дастгирӣ намекунад. Метавонед бо матн санҷед.',
    voiceEmptyRecording: 'Садо хеле кӯтоҳ буд. Лутфан, дубора кӯшиш кунед.',
    voiceServerUnavailable: 'Сервери овозӣ дастрас нест — метавонед матн ё намунаҳоро истифода баред.',
    voiceDemoModeNotice: 'Дар реҷаи Demo намунаҳои омода ё матни худро барои санҷиши таҳлили ИИ истифода баред:',
    voiceDemoTryExamplesLabel: 'Ибораҳои намунавӣ (пахш кунед)',
    voiceDemoExamples: [
      'Фарҳод 45 сомонӣ қарз гирифт, нону равған',
      'Мадина 100 сомонӣ қарзашро баргардонд',
      'Касса приход 350 сомонӣ нақд',
    ],
    voiceTextFallbackLabel: 'Ё бо матн санҷед',
    voiceTextFallbackPlaceholder: 'Масалан: Алишер 60 сомонӣ қарз гирифт, шакар',
    voiceTextAnalyzeBtn: 'Таҳлил',
    voiceTranscriptLabel: 'Матни шинохташуда',
    voiceConfirmSectionLabel: 'Пеш аз нигоҳ доштан санҷед',
    voiceIntentLabel: 'Навъи амалиёт',
    voiceIntentDebt: 'Қарз',
    voiceIntentPayment: 'Бозгашт',
    voiceIntentCashIncome: 'Хазина +',
    voiceIntentCashExpense: 'Хазина −',
    voiceCustomerLabel: 'Мизоҷ',
    voiceCreateNewCustomerOption: (name) => `+ Сохтани мизоҷи нав: ${name}`,
    voiceSelectCustomerPlaceholder: 'Мизоҷро интихоб кунед...',
    voiceNewCustomerNamePlaceholder: 'Номи мизоҷи нав',
    voiceCustomerRequiredError: 'Лутфан, мизоҷро интихоб кунед ё номи нав нависед',
    voiceConfirmSaveBtn: 'Тасдиқ ва нигоҳ доштан',
    voiceRecordAgainBtn: 'Дубора сабт кардан',
    voiceUnknownIntentHint: 'Навъи амалиёт дақиқ нашуд — онро дастӣ интихоб кунед.',

    btnCustomerShareLink: 'Пайванд ба мизоҷ',
    shareLinkModalTitle: 'Кабинети мизоҷ (бе сабти ном)',
    shareLinkModalHint: 'Мизоҷ тавассути ин пайванд бақияи қарз, таърихи амалиёт ва QR-и мағозаро мебинад.',
    shareLinkCopyBtn: 'Нусхаи пайванд',
    shareLinkCopiedToast: 'Пайванд нусха шуд',
    shareLinkWhatsAppBtn: 'Фиристодан ба WhatsApp',
    shareLinkPreviewBtn: 'Кушодани пешнамоиш',
    shareLinkToggleLabel: 'Дастрасӣ бо пайванд фаъол аст',
    shareLinkToggleHint: 'Агар хомӯш кунед, пайванди ҷорӣ кушода намешавад',
    shareLinkRotateBtn: 'Нав кардани пайванд (кӯҳна бекор мешавад)',
    shareLinkRotatedToast: 'Пайванди нав сохта шуд',
    shareLinkEnabledToast: 'Дастрасӣ бо пайванд фаъол шуд',
    shareLinkDisabledToast: 'Дастрасӣ бо пайванд баста шуд',
    shareLinkDisabledWarning: 'Дастрасӣ ҳоло хомӯш аст — мизоҷ саҳифаро дида наметавонад.',
    shareLinkWhatsAppText: (customerName, shopName, url) =>
      `Ассалому алайкум, ${customerName}! Ин пайванди шахсии шумо барои дидани бақия ва таърихи ҳисоб дар мағозаи «${shopName}» мебошад:\n${url}`,
    publicCabinetLoading: 'Боркунии ҳисоб...',
    publicCabinetNotFoundTitle: 'Пайванд ёфт нашуд ё баста шудааст',
    publicCabinetNotFoundDesc: 'Эҳтимол соҳиби мағоза пайвандро нав кардааст ё дастрасиро хомӯш намудааст. Аз мағоза пайванди нав пурсед.',
    publicCabinetBackToAppBtn: 'Кушодани Дафтарча',
    publicCabinetLastUpdated: (dateStr) => `Охирин навсозӣ: ${dateStr}`,
    publicCabinetPaySectionTitle: 'Пардохт бо интиқол ё QR',
    publicCabinetPayScanHint: 'QR-ро скан кунед ё рақамро нусха гирифта интиқол диҳед',
    publicCabinetHistoryTitle: 'Таърихи амалиётҳо',
    publicCabinetHistoryEmpty: 'Ҳанӯз амалиёте сабт нашудааст',
    publicCabinetFooterBrand: 'Ҳисоб дар Daftarcha пеш бурда мешавад',
    publicCabinetFooterCta: 'Барои мағозаи худ санҷед',

    txDateLabel: 'Санаи амалиёт',
    txDateOther: 'Санаи дигар',
    txModalEditDebtTitle: 'Тағйири қарз',
    txModalEditPaymentTitle: 'Тағйири пардохт',
    supplierModalEditGoodsTitle: 'Тағйири қабули мол',
    supplierModalEditPaidTitle: 'Тағйири пардохт ба таъминкунанда',
    cashModalEditIncomeTitle: 'Тағйири даромад',
    cashModalEditExpenseTitle: 'Тағйири хароҷот',
    txUpdatedToast: 'Сабт навсозӣ шуд',
    supplierTxUpdatedToast: 'Амалиёт навсозӣ шуд',
    cashUpdatedToast: 'Сабти хазина навсозӣ шуд',

    txStatusClosed: (ddmm) => `Пӯшида шуд ${ddmm}`,
    txStatusClosedNoDate: 'Пӯшида шуд',
    txStatusRemainingDays: (days, ddmm) => `Монд ${days} рӯз (то ${ddmm})`,
    txStatusDueToday: 'Мӯҳлат имрӯз',
    txStatusOverdueDays: (days, ddmm) => `Гузашт ${days} рӯз (аз ${ddmm})`,
    txStatusOpen: 'Кушода',
    txStatusPaidOn: (ddmm) => `Пардохт ${ddmm}`,
    txStatusPartialLeft: (amount) => `Боқӣ: ${amount}`,

    swipeEditLabel: 'Тағйир',
    swipeDeleteLabel: 'Нест кардан',
    swipeHint: 'Ба рост кашед — тағйир · Ба чап — нест кардан',

    sellerEditPolicyLabel: 'Тағйир ва несткунӣ барои фурӯшанда',
    sellerEditPolicyHint: 'Иҷозати ислоҳ ё нест кардани сабтҳо бо свайп дар режими фурӯшанда.',
    sellerEditPolicyNone: 'Манъ',
    sellerEditPolicyOwn15m: 'Танҳо худӣ то 15 дақ',
    sellerEditPolicyAll: 'Иҷозат',
    sellerStrictPrivacyLabel: 'Реҷаи сахт (пинҳонкунии қарзи мизоҷон)',
    sellerStrictPrivacyHint: 'Дар режими фурӯшанда ҳатто бақия ва таърихи мизоҷон пинҳон мешавад.',
    sellerPolicySavedToast: 'Танзимоти дастрасӣ нигоҳ дошта шуд',
    suppliersLockedTitle: 'Таъминкунандагон танҳо барои соҳибкор',
    suppliersLockedDesc: 'Дар режими фурӯшанда дидани қарз ва ҳисоббаробаркунии яклухтфурӯшон баста аст. Рӯйхати харид боз мемонад.',

    loadMoreItems: (step, remaining) => `Бештар нишон додан (+${Math.min(step, remaining)})`,
    showingItemsCount: (shown, total) => `${shown} аз ${total}`,
    historySearchPlaceholder: 'Ҷустуҷӯ аз рӯи шарҳ...',

    reminderDebtTemplate: (name, shop, amount) =>
      `Ассалому алайкум, ${name}! Аз мағозаи «${shop}» хотиррасон мекунем: бақияи қарзи шумо ${amount} сомонӣ мебошад. Ташаккур!`,
    reminderZeroTemplate: (name, shop) =>
      `Ассалому алайкум, ${name}! Аз мағозаи «${shop}» ташаккур мекунем: айни ҳол қарзи шумо 0 сомонӣ мебошад.`,

    csvHeaders: {
      name: 'Ном',
      phone: 'Телефон',
      balance: 'Қарз (сомонӣ)',
      creditLimit: 'Меъёр (сомонӣ)',
      status: 'Ҳолат',
      notes: 'Эзоҳ',
      updatedAt: 'Охирин амалиёт',
      statusDebt: 'Қарздор',
      statusPaid: 'Пардохт шуд',
      statusCredit: 'Пешпардохт',
    },
    reportCsv: {
      summarySection: 'Ҷамъбасти тиҷорат',
      metricCol: 'Нишондиҳанда',
      valueCol: 'Маблағ (сомонӣ)',
      periodDays: (days) => `Давра: ${days} рӯз`,
      cashSection: 'Амалиётҳои хазина',
      dateCol: 'Сана',
      typeCol: 'Навъ',
      methodCol: 'Пардохт',
      categoryCol: 'Категория',
      amountCol: 'Маблағ',
      commentCol: 'Шарҳ',
      customersSection: 'Қарзи мизоҷон',
      suppliersSection: 'Қарз ба таъминкунандагон',
    },

    genericError: 'Хатогӣ рӯй дод. Лутфан, дубора санҷед.',
    supabaseAuthHint: 'Дар Supabase Anonymous Sign-Ins-ро фаъол кунед ё корбарро ворид намоед.',
  },

  ru: {
    ...v8Translations.ru,
    appName: 'Дафтарча',
    appTagline: 'Умная тетрадь магазина',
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

    navAriaLabel: 'Основные разделы',
    navDebts: 'Долги',
    navCashbox: 'Касса',
    navProcurement: 'Закупки',
    navReports: 'Отчет',

    onboardingTitle: 'Добро пожаловать в Дафтарчу',
    onboardingSubtitle: 'Учет долгов, касса, закупки и финансовые отчеты магазина прямо в телефоне.',
    onboardingLangLabel: 'Выберите язык',
    onboardingShopLabel: 'Название магазина',
    onboardingShopPlaceholder: 'Например: Мағозаи Баракат',
    onboardingShopError: 'Введите название магазина',
    onboardingShopExamples: ['Мағозаи Баракат', 'Продукты у дома', 'Магазин Файз'],
    onboardingStartBtn: 'Начать работу',
    onboardingTelegramDetected: (label) => `Telegram подключён: ${label}`,
    onboardingDemoNote: 'В Demo Mode загрузятся тестовые данные за 7 дней (клиенты, касса, поставщики, список закупок).',

    kpiTotalDebtLabel: 'Всего в долгах',
    kpiActiveDebtors: (count) => `Должников: ${count}`,
    kpiTotalCustomers: (count) => `Клиентов: ${count}`,
    searchLabel: 'Поиск клиента',
    searchPlaceholder: 'Имя или номер телефона...',
    searchClear: 'Очистить поиск',
    filterAll: 'Все',
    filterDebt: 'С долгом',
    filterOverdue: 'Просроченные',
    filterPaid: 'Оплачено',
    overdueHintBadge: '>14 дн.',
    limitExceededBadge: 'Превышен лимит',
    creditLimitLabel: (amount) => `Лимит: ${amount}`,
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
    customerCreditLimitLabel: 'Лимит долга (необязательно)',
    customerCreditLimitPlaceholder: 'Например: 500',
    customerCreditLimitHint: 'При превышении лимита появится предупреждение',
    customerCreditLimitError: 'Лимит должен быть больше 0',
    customerInitialDebtLabel: 'Начальный долг (необязательно)',
    customerInitialDebtPlaceholder: '0',
    customerInitialDebtHint: 'Если у клиента уже есть текущий долг',
    customerInitialDebtError: 'Сумма не может быть отрицательной',
    customerInitialDebtComment: 'Начальный долг',
    customerCreatedToast: 'Клиент добавлен',
    customerUpdatedToast: 'Данные обновлены',

    // Cashbox
    cashTitle: 'Касса',
    cashPeriodToday: 'Сегодня',
    cashPeriodWeek: 'Неделя',
    cashPeriodMonth: 'Месяц',
    cashIncomeLabel: 'Приход',
    cashExpenseLabel: 'Расход',
    cashProfitLabel: 'Прибыль',
    cashMethodCash: 'Наличные',
    cashMethodQr: 'QR / Карта',
    cashMethodQrFull: 'QR (Alif/DC)',
    cashMethodLabel: 'Способ оплаты',
    cashBreakdownLabel: 'Разбивка прихода',
    btnAddIncome: 'Приход',
    btnAddExpense: 'Расход',
    cashModalIncomeTitle: 'Записать приход',
    cashModalExpenseTitle: 'Записать расход',
    cashCategoryLabel: 'Категория',
    cashCategories: {
      sales: 'Выручка',
      debt_return: 'Возврат долга',
      wholesale: 'Закуп товара',
      rent: 'Аренда',
      utilities: 'Свет / Вода',
      salary: 'Зарплата',
      personal: 'Личное',
      other: 'Прочее',
    },
    cashCommentPlaceholder: 'Например: дневная выручка или закуп муки...',
    cashEntriesTitle: 'Операции кассы',
    cashEmptyTitle: 'За этот период записей нет',
    cashEmptyHint: 'Добавьте приход или расход с помощью кнопок выше.',
    cashSavedIncome: (amount) => `Приход записан: +${amount}`,
    cashSavedExpense: (amount) => `Расход записан: −${amount}`,
    cashDeleteTitle: 'Удалить запись кассы?',
    cashDeleteBody: (amount) => `Операция на сумму ${amount} будет удалена из кассы.`,
    cashDeletedToast: 'Запись кассы удалена',

    // Procurement
    procurementTitle: 'Закупки и поставщики',
    procurementTabShopping: 'Список на базар',
    procurementTabSuppliers: 'Поставщики',
    shoppingItemPlaceholder: 'Что купить (напр. Мука 50кг)...',
    shoppingQtyPlaceholder: 'Кол-во (3 мешка)',
    shoppingAddAria: 'Добавить в список',
    shoppingSendWhatsApp: 'Отправить список в WhatsApp',
    shoppingClearBought: 'Очистить купленные',
    shoppingEmptyTitle: 'Список закупок пуст',
    shoppingEmptyHint: 'Добавляйте товары, которые нужно докупить на оптовке.',
    shoppingToBuyCount: (count) => `Нужно купить: ${count}`,
    shoppingBoughtCount: (count) => `Куплено: ${count}`,
    shoppingAddedToast: 'Добавлено в список закупок',
    shoppingClearedToast: 'Купленные позиции очищены',
    shoppingNothingToSend: 'Все позиции уже отмечены как купленные',
    shoppingWhatsAppHeader: (shopName) => `Список закупок для «${shopName}»:`,
    shoppingDeleteItemAria: 'Удалить из списка',

    suppliersOwedTotalLabel: 'Мы должны поставщикам',
    suppliersCountLabel: (count) => `Поставщиков: ${count}`,
    suppliersWithDebtCount: (count) => `С долгом: ${count}`,
    addSupplierFab: 'Добавить поставщика',
    suppliersEmptyTitle: 'Поставщиков пока нет',
    suppliersEmptyHint: 'Добавьте оптовиков, чтобы отслеживать долги магазина за товар.',
    supplierOwedShort: 'наш долг',
    supplierSettledBadge: 'Рассчитались',
    supplierCurrentDebt: 'Наш долг поставщику',
    supplierSettledHint: 'Долга перед поставщиком нет',
    supplierBtnGoods: 'Взял товар',
    supplierBtnPaid: 'Оплатил',
    supplierModalGoodsTitle: 'Взял товар в долг',
    supplierModalPaidTitle: 'Оплата поставщику',
    supplierGoodsChips: ['Мука и крупы', 'Масло', 'Напитки', 'Сладости', 'Молочка', 'Опт'],
    supplierPaidChips: ['Наличные', 'QR / Перевод', 'Частично', 'Полностью'],
    supplierTxGoodsLabel: 'Взял товар',
    supplierTxPaidLabel: 'Оплатил',
    supplierSavedGoods: (amount) => `Товар записан: +${amount}`,
    supplierSavedPaid: (amount) => `Оплата записана: −${amount}`,
    supplierTxDeleteTitle: 'Удалить эту запись?',
    supplierTxDeleteBody: (amount) => `Операция на сумму ${amount} будет удалена, а долг поставщику пересчитается.`,
    supplierTxDeletedToast: 'Запись удалена',
    addSupplierTitle: 'Новый поставщик',
    editSupplierTitle: 'Редактировать поставщика',
    supplierNameLabel: 'Имя или база / оптовка',
    supplierNamePlaceholder: 'Например: Склад Муки (Рынок Корвон)',
    supplierNameError: 'Введите название поставщика',
    supplierNotesPlaceholder: 'Например: Поставщик масла и сахара',
    supplierInitialDebtLabel: 'Начальный долг (необязательно)',
    supplierInitialDebtComment: 'Начальный долг поставщику',
    supplierCreatedToast: 'Поставщик добавлен',
    supplierUpdatedToast: 'Данные обновлены',
    supplierDeleteBtn: 'Удалить поставщика',
    supplierDeleteTitle: 'Удалить поставщика?',
    supplierDeleteBody: (name) => `${name} и вся история расчетов с ним будут удалены.`,
    supplierDeletedToast: 'Поставщик удалён',
    supplierNotFound: 'Поставщик не найден',
    backToSuppliers: 'К списку поставщиков',

    // Reports
    reportsTitle: 'Финансовый отчет',
    reportsPeriod7: '7 дней',
    reportsPeriod30: '30 дней',
    reportsPeriod180: '6 мес',
    reportsBusinessBalance: 'Баланс бизнеса',
    reportsNetProfit: 'Чистая прибыль',
    reportsCustomersOweUs: 'Нам должны клиенты',
    reportsWeOweSuppliers: 'Мы должны поставщикам',
    reportsNetDebtPosition: 'Чистая позиция долгов',
    reportsChartTitle: 'Приход и расход',
    reportsChartSubtitle: 'Динамика кассы',
    reportsChartNoData: 'За выбранный период операций в кассе нет',
    reportsTopDebtorsTitle: 'Топ-5 крупных должников',
    reportsTopDebtorsEmpty: 'Активных должников сейчас нет',
    reportsExportBtn: 'Экспорт полного отчета (CSV)',
    reportsExportDone: 'Полный отчет скачан',

    // v8 KPI Carousels & 4 SVG Charts
    carouselDotAria: (index, total) => `Карточка ${index} из ${total}`,
    kpiRiskTitle: 'Риск и просрочки',
    kpiOverdueCount: (n) => `Просрочено: ${n} чел.`,
    kpiDueTodaySum: (amount) => `Сегодня ждут: ${amount}`,
    kpiDebtFlow30Title: 'Движение за 30 дней',
    kpiReturnedLabel: 'Вернули',
    kpiIssuedLabel: 'Выдали',
    kpiReturnRate: (pct) => `Возврат: ${pct}%`,
    kpiCashProfitTitle: 'Чистая прибыль',
    kpiCashVsQrTitle: 'Наличные vs QR / Карта',
    kpiDayPaceTitle: 'Темп дня',
    kpiTodayOpsCount: (n) => `Операций сегодня: ${n}`,
    kpiVsYesterday: (delta) => `${delta} к вчера`,
    kpiNoYesterdayData: 'Нет данных за вчера',
    kpiSuppliersDueSoon: (amount) => `К оплате скоро: ${amount}`,
    kpiProcurementMonthTitle: 'Закупки за месяц',
    kpiPaidSuppliers30d: 'Оплачено поставщикам за 30 дн.',
    kpiShoppingListItems: (n) => `В списке на базар: ${n} поз.`,
    kpiBusinessHealthTitle: 'Здоровье бизнеса',
    kpiBusinessHealthFormula: 'Прибыль + Нам должны − Мы должны',
    kpiPeriodCompareTitle: 'Сравнение периодов',
    kpiRevenueChange: 'Выручка',
    kpiExpenseChange: 'Расходы',
    kpiVsPrevPeriod: 'к пред. периоду',
    kpiNoPrevData: 'Нет данных',
    chartCashFlowTitle: 'Приход и расход',
    chartAvgIncome: (amount) => `Среднее: ${amount}`,
    chartNetShort: 'Чистыми',
    chartTapHint: 'Нажмите на столбик для деталей',
    chartExpenseDonutTitle: 'Куда уходят деньги',
    chartExpenseDonutEmpty: 'Расходов за выбранный период нет',
    chartAllExpenses: 'Все расходы',
    chartDebtFlowTitle: 'Долги: Выдали vs Вернули',
    chartDebtIssued: 'Выдано в долг',
    chartDebtReturned: 'Вернули долг',
    chartDebtNoData: 'Операций по долгам за период нет',
    chartDebtGrowing: (amount) => `Долги растут (+${amount} за период)`,
    chartDebtShrinking: (amount) => `Долги сокращаются (−${amount})`,
    chartDebtBalanced: 'Баланс долгов без изменений',
    chartPaymentMixTitle: 'Наличные vs QR',
    chartBestDaysTitle: 'Лучшие дни недели',
    chartBestDaysSubtitle: 'Средняя выручка за 30 дней',
    chartBestDayBadge: (day) => `Лидер: ${day}`,

    // v9 Performance, Motion, Haptics & Swipe Actions
    settingsAnimationsLabel: 'Плавные анимации и эффекты',
    settingsAnimationsHint: 'Отключите для ускорения на слабых телефонах',
    settingsHapticsLabel: 'Вибрация при нажатиях',
    settingsHapticsHint: 'Лёгкий отклик кнопок и свайпов',
    swipeEditShort: 'Изм.',
    swipeDeleteShort: 'Удал.',
    swipeLeftHint: 'Свайп влево — Изм. / Удал.',

    // Settings
    settingsTitle: 'Настройки',
    settingsAppearanceSection: 'Оформление',
    settingsAppearanceHint: 'Тема, акцентный цвет и размер шрифта.',
    settingsThemeModeLabel: 'Тема экрана',
    settingsThemeLight: 'Светлая',
    settingsThemeDark: 'Тёмная',
    settingsThemeAuto: 'Авто',
    settingsThemeAutoCurrent: (current) => `Сейчас: ${current}`,
    settingsAccentLabel: 'Акцентный цвет',
    settingsAccentNames: {
      emerald: 'Изумрудный',
      blue: 'iOS Синий',
      violet: 'Фиолетовый',
      amber: 'Янтарный',
      rose: 'Коралловый',
    },
    settingsFontSizeLabel: 'Размер шрифта',
    settingsFontNormal: 'Обычный',
    settingsFontLarge: 'Крупный',
    settingsFontXLarge: 'Очень крупный',
    settingsPreviewLabel: 'Живое превью',
    settingsPreviewSampleName: 'Фарҳод Раҳимов',
    settingsPreviewSampleAction: 'Долг',

    dashboardRecentTitle: 'Недавние клиенты',
    allCustomersBtn: (count) => `Все клиенты (${count})`,
    allCustomersTitle: 'Все клиенты',
    allCustomersSortLabel: 'Сортировка',
    allCustomersSortDebt: 'По долгу (сначала крупные)',
    allCustomersSortUpdated: 'По дате обновления',
    allCustomersSortName: 'По алфавиту',
    allCustomersLoadMore: (remaining) => `Показать ещё (+${Math.min(20, remaining)})`,
    allCustomersShowingCount: (shown, total) => `Показано: ${shown} из ${total}`,
    supplierDueDateLabel: 'Когда оплатить (необязательно)',
    dueDateIn14Days: 'Через 14 дней',
    supplierDueBannerTitle: (amount, count) => `Пора оплатить поставщикам: ${amount} (${count})`,
    supplierDueBannerHint: 'Нажмите, чтобы отфильтровать срочные оплаты',
    supplierDueFilterActive: 'Показаны только поставщики со сроком оплаты',
    supplierDueOverduePrefix: (dateLabel) => `Просрочено · ${dateLabel}`,
    supplierDuePayPrefix: (dateLabel) => `Оплатить: ${dateLabel}`,
    settingsLanguageSection: 'Язык интерфейса',
    settingsLanguageHint: 'Все надписи, категории и шаблоны напоминаний переключаются мгновенно.',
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
    settingsResetDemoBody: 'Текущие записи в Demo Mode будут заменены на исходные тестовые данные v2.0.',
    settingsResetDemoDone: 'Тестовые данные восстановлены',

    today: 'Сегодня',
    tomorrow: 'Завтра',
    yesterday: 'Вчера',
    monthsShort: ['янв.', 'фев.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сен.', 'окт.', 'ноя.', 'дек.'],
    weekdaysShort: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],

    privacyHideAria: 'Скрыть суммы',
    privacyShowAria: 'Показать суммы',
    privacyLockedAria: 'Сводные суммы скрыты · Доступно только владельцу',
    ownerOnlyHint: 'Доступно только владельцу',
    maskedAmount: '•••• с.',
    roleOwner: 'Владелец',
    roleSeller: 'Продавец',
    roleSellerTag: 'Продавец',
    switchToSellerBtn: 'Передать смену продавцу',
    switchToOwnerBtn: 'Режим владельца',
    enterOwnerPinBtn: 'Ввести PIN владельца',
    securitySectionTitle: 'Безопасность и доступ',
    securitySectionHint: '4-значный PIN защищает отчеты, настройки, экспорт и позволяет передать смену продавцу.',
    securityPinEnabled: 'PIN установлен',
    securityPinDisabled: 'PIN не задан',
    securitySetPinBtn: 'Установить PIN-код (4 цифры)',
    securityChangePinBtn: 'Изменить PIN',
    securityRemovePinBtn: 'Отключить PIN',
    securityPrivacyDefaultLabel: 'Скрывать суммы по умолчанию',
    securityPrivacyDefaultHint: 'При открытии приложения крупные суммы будут скрыты от покупателей.',
    securitySellerBannerTitle: 'Активен режим продавца',
    securitySellerBannerHint: 'Изменение названия магазина, реквизитов, экспорт базы и удаление записей доступны только владельцу.',
    reportsLockedTitle: 'Отчеты доступны только владельцу',
    reportsLockedDesc: 'В режиме продавца финансовая аналитика и прибыль скрыты. Введите PIN-код владельца, чтобы открыть раздел.',
    pinSetupTitle: 'Задайте PIN-код (4 цифры)',
    pinConfirmTitle: 'Подтвердите PIN-код',
    pinUnlockTitle: 'PIN владельца',
    pinDisableTitle: 'Введите PIN для отключения',
    pinEnterHint: 'Введите 4 цифры',
    pinSetupForSellerHint: 'Чтобы передать смену продавцу, сначала задайте 4-значный PIN владельца',
    pinConfirmHint: 'Введите PIN ещё раз для подтверждения',
    pinMismatchError: 'PIN-коды не совпали. Попробуйте снова.',
    pinWrongError: 'Неверный PIN-код',
    pinSetSuccessToast: 'PIN-код владельца установлен',
    pinRemovedToast: 'PIN-код отключён',
    switchedToSellerToast: 'Смена передана продавцу',
    switchedToOwnerToast: 'Режим владельца активирован',

    btnSendReceipt: 'Отправить чек',
    receiptModalTitle: 'Чек клиента (Расид)',
    receiptTitleBanner: 'ЧЕК • РАСИД',
    receiptCustomerLabel: 'Клиент',
    receiptBalanceLabel: 'Текущий остаток долга',
    receiptLastOpsTitle: 'Последние 5 операций',
    receiptNoOps: 'Операций пока нет',
    receiptFooterThanks: 'Спасибо за доверие! • Daftarcha',
    receiptShareBtn: 'Поделиться',
    receiptDownloadBtn: 'Скачать PNG',
    receiptDownloadedToast: 'Чек (PNG) скачан',
    receiptSharedToast: 'Чек отправлен',

    dueDateLabel: 'Дата возврата (необязательно)',
    dueDateIn3Days: 'Через 3 дня',
    dueDateInWeek: 'Через неделю',
    dueDateFirstOfMonth: '1-го числа',
    dueDatePickCustom: 'Выбрать дату',
    dueDateClear: 'Сбросить',
    dueDateChipPrefix: (dateLabel) => `До ${dateLabel}`,
    dueTodayBannerTitle: (amount, count) => `Сегодня должны вернуть: ${amount} (${count} чел.)`,
    dueTodayBannerHint: 'Нажмите, чтобы отфильтровать и отправить напоминание или чек',
    dueTodayFilterActive: 'Показаны только клиенты с возвратом на сегодня',
    filterDueToday: 'Сегодня',

    calcPreviewPrefix: '=',

    offlineBannerText: 'Офлайн-режим • Данные сохранятся позже',
    offlinePendingCount: (count) => `В очереди: ${count}`,
    offlineSyncingText: 'Синхронизация с сервером...',
    offlineSyncedToast: 'Синхронизировано',
    pendingSyncTag: 'Офлайн',

    paymentSectionTitle: 'Реквизиты и QR для оплаты',
    paymentSectionHint: 'Alif Mobi, DC, Эсхата или Корти Миллӣ для быстрого возврата долгов.',
    paymentBankLabel: 'Банк или кошелёк',
    paymentBankNames: {
      alif: 'Alif Mobi',
      dc: 'DC (Dushanbe City)',
      eskhata: 'Эсхата',
      korti_milli: 'Корти Миллӣ',
      other: 'Другой',
    },
    paymentPhoneLabel: 'Номер для перевода',
    paymentPhonePlaceholder: '+992 90 123-45-67',
    paymentCardLabel: 'Номер карты (необязательно)',
    paymentCardPlaceholder: '5058 2701 0000 0000',
    paymentQrLabel: 'QR-код магазина',
    paymentQrUploadBtn: 'Загрузить фото QR-кода',
    paymentQrReplaceBtn: 'Заменить',
    paymentQrRemoveBtn: 'Удалить',
    paymentQrCompressing: 'Сжатие QR-кода...',
    paymentQrError: 'Не удалось обработать изображение QR. Выберите другой файл.',
    paymentQrHint: 'Фото автоматически сжимается до 400×400px (работает быстро и офлайн).',
    paymentIncludeToggleLabel: 'Добавлять реквизиты и QR в чек и напоминания',
    paymentIncludeToggleHint: 'Отображается на PNG-чеке и в тексте для WhatsApp / Telegram',
    paymentSavedToast: 'Реквизиты для оплаты сохранены',
    paymentReceiptSectionTitle: 'Оплата переводом',
    paymentCardShort: 'Карта',
    reminderPaymentLine: (bank, details) => `\n\nДля перевода (${bank}): ${details}`,
    quickQrButtonAria: 'Показать мой QR',
    quickQrModalTitle: 'QR для оплаты',
    quickQrScanHint: 'Покажите экран покупателю для сканирования QR-кода',
    quickQrCopyPhoneBtn: 'Копировать номер',
    quickQrCopyCardBtn: 'Копировать карту',
    quickQrCopiedToast: 'Реквизиты скопированы',

    voiceButtonAria: 'Голосовой ввод через ИИ',
    voiceModalTitle: 'Голосовой ввод (ИИ)',
    voiceTapToStart: 'Нажмите для записи',
    voiceTapToStop: 'Нажмите для остановки',
    voiceListeningHint: 'Скажите, например: «Фарход 45 сомони в долг, хлеб и масло»',
    voiceProcessingText: 'ИИ распознаёт речь...',
    voiceAutoStopHint: 'Автостоп через 15 секунд',
    voicePermissionDenied: 'Нет доступа к микрофону. Разрешите микрофон в настройках браузера.',
    voiceNotSupported: 'Ваш браузер не поддерживает запись с микрофона. Можно проверить текстом.',
    voiceEmptyRecording: 'Запись слишком короткая. Попробуйте ещё раз.',
    voiceServerUnavailable: 'Голосовой сервер недоступен — используйте тестовые фразы или ввод текстом.',
    voiceDemoModeNotice: 'В Demo Mode нажмите на готовую фразу или введите текст, чтобы протестировать распознавание ИИ:',
    voiceDemoTryExamplesLabel: 'Тестовые фразы (нажмите)',
    voiceDemoExamples: [
      'Фарход 45 сомони взял в долг, хлеб и масло',
      'Мадина вернула 100 сомони',
      'Касса приход 350 сомони наличными',
    ],
    voiceTextFallbackLabel: 'Проверить текстом',
    voiceTextFallbackPlaceholder: 'Например: Алишер 60 сомони в долг, сахар',
    voiceTextAnalyzeBtn: 'Распознать',
    voiceTranscriptLabel: 'Распознанный текст',
    voiceConfirmSectionLabel: 'Проверьте перед сохранением',
    voiceIntentLabel: 'Тип операции',
    voiceIntentDebt: 'Долг',
    voiceIntentPayment: 'Возврат',
    voiceIntentCashIncome: 'Касса +',
    voiceIntentCashExpense: 'Касса −',
    voiceCustomerLabel: 'Клиент',
    voiceCreateNewCustomerOption: (name) => `+ Создать нового клиента: ${name}`,
    voiceSelectCustomerPlaceholder: 'Выберите клиента...',
    voiceNewCustomerNamePlaceholder: 'Имя нового клиента',
    voiceCustomerRequiredError: 'Выберите клиента или введите имя нового клиента',
    voiceConfirmSaveBtn: 'Подтвердить и сохранить',
    voiceRecordAgainBtn: 'Записать заново',
    voiceUnknownIntentHint: 'Не удалось точно определить тип — выберите его вручную.',

    btnCustomerShareLink: 'Ссылка клиенту',
    shareLinkModalTitle: 'Мини-кабинет клиента',
    shareLinkModalHint: 'По этой ссылке клиент без регистрации увидит свой баланс, историю операций и QR-код магазина.',
    shareLinkCopyBtn: 'Копировать ссылку',
    shareLinkCopiedToast: 'Ссылка скопирована',
    shareLinkWhatsAppBtn: 'Отправить в WhatsApp',
    shareLinkPreviewBtn: 'Открыть превью',
    shareLinkToggleLabel: 'Доступ по ссылке включён',
    shareLinkToggleHint: 'Если выключить, текущая ссылка перестанет открываться',
    shareLinkRotateBtn: 'Обновить ссылку (старая перестанет работать)',
    shareLinkRotatedToast: 'Ссылка обновлена',
    shareLinkEnabledToast: 'Доступ по ссылке включён',
    shareLinkDisabledToast: 'Доступ по ссылке отключён',
    shareLinkDisabledWarning: 'Доступ сейчас отключён — клиент не сможет открыть страницу.',
    shareLinkWhatsAppText: (customerName, shopName, url) =>
      `Ассалому алайкум, ${customerName}! Ваша персональная ссылка для просмотра баланса и истории операций в магазине «${shopName}»:\n${url}`,
    publicCabinetLoading: 'Загрузка счёта...',
    publicCabinetNotFoundTitle: 'Ссылка не найдена или отключена',
    publicCabinetNotFoundDesc: 'Возможно, владелец магазина обновил ссылку или закрыл доступ. Запросите актуальную ссылку в магазине.',
    publicCabinetBackToAppBtn: 'Открыть Дафтарча',
    publicCabinetLastUpdated: (dateStr) => `Обновлено: ${dateStr}`,
    publicCabinetPaySectionTitle: 'Оплата переводом или по QR',
    publicCabinetPayScanHint: 'Отсканируйте QR-код или скопируйте номер для перевода',
    publicCabinetHistoryTitle: 'История операций',
    publicCabinetHistoryEmpty: 'Операций пока нет',
    publicCabinetFooterBrand: 'Учёт ведётся в Daftarcha',
    publicCabinetFooterCta: 'Попробовать для своего магазина',

    txDateLabel: 'Дата операции',
    txDateOther: 'Другая дата',
    txModalEditDebtTitle: 'Редактировать долг',
    txModalEditPaymentTitle: 'Редактировать возврат',
    supplierModalEditGoodsTitle: 'Редактировать приём товара',
    supplierModalEditPaidTitle: 'Редактировать оплату поставщику',
    cashModalEditIncomeTitle: 'Редактировать приход',
    cashModalEditExpenseTitle: 'Редактировать расход',
    txUpdatedToast: 'Запись обновлена',
    supplierTxUpdatedToast: 'Операция обновлена',
    cashUpdatedToast: 'Запись кассы обновлена',

    txStatusClosed: (ddmm) => `Закрыто ${ddmm}`,
    txStatusClosedNoDate: 'Закрыто',
    txStatusRemainingDays: (days, ddmm) => `Осталось ${days} дн. (до ${ddmm})`,
    txStatusDueToday: 'Срок сегодня',
    txStatusOverdueDays: (days, ddmm) => `Просрочено ${days} дн. (с ${ddmm})`,
    txStatusOpen: 'Открыт',
    txStatusPaidOn: (ddmm) => `Оплачено ${ddmm}`,
    txStatusPartialLeft: (amount) => `Ост.: ${amount}`,

    swipeEditLabel: 'Изменить',
    swipeDeleteLabel: 'Удалить',
    swipeHint: 'Свайп вправо — изменить · влево — удалить',

    sellerEditPolicyLabel: 'Редактирование и удаление для продавца',
    sellerEditPolicyHint: 'Какие записи продавец может исправлять или удалять свайпом.',
    sellerEditPolicyNone: 'Запрещено',
    sellerEditPolicyOwn15m: 'Свои до 15 мин',
    sellerEditPolicyAll: 'Разрешено',
    sellerStrictPrivacyLabel: 'Строгий режим (скрывать долги клиентов)',
    sellerStrictPrivacyHint: 'В режиме продавца скрывает даже долги и истории отдельных клиентов.',
    sellerPolicySavedToast: 'Настройки доступа сохранены',
    suppliersLockedTitle: 'Поставщики доступны только владельцу',
    suppliersLockedDesc: 'В режиме продавца долги и расчёты с оптовиками скрыты. Список закупок остаётся открытым.',

    loadMoreItems: (step, remaining) => `Показать ещё (+${Math.min(step, remaining)})`,
    showingItemsCount: (shown, total) => `${shown} из ${total}`,
    historySearchPlaceholder: 'Поиск по комментарию...',

    reminderDebtTemplate: (name, shop, amount) =>
      `Ассалому алайкум, ${name}! Напоминаем из магазина «${shop}»: ваш текущий баланс составляет ${amount} сомони. Спасибо!`,
    reminderZeroTemplate: (name, shop) =>
      `Ассалому алайкум, ${name}! Благодарим вас из магазина «${shop}»: на данный момент ваш долг составляет 0 сомони.`,

    csvHeaders: {
      name: 'Имя',
      phone: 'Телефон',
      balance: 'Долг (сомони)',
      creditLimit: 'Лимит (сомони)',
      status: 'Статус',
      notes: 'Заметка',
      updatedAt: 'Обновлено',
      statusDebt: 'С долгом',
      statusPaid: 'Оплачено',
      statusCredit: 'Аванс',
    },
    reportCsv: {
      summarySection: 'Финансовая сводка',
      metricCol: 'Показатель',
      valueCol: 'Сумма (сомони)',
      periodDays: (days) => `Период: ${days} дней`,
      cashSection: 'Операции кассы',
      dateCol: 'Дата',
      typeCol: 'Тип',
      methodCol: 'Оплата',
      categoryCol: 'Категория',
      amountCol: 'Сумма',
      commentCol: 'Комментарий',
      customersSection: 'Долги покупателей',
      suppliersSection: 'Долги поставщикам',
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
