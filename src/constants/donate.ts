export interface DonateWallet {
  id: 'alif' | 'dc' | 'eskhata';
  label: string;
  phone: string;
  badgeColor: string;
}

/**
 * Easy-to-edit config for "Чойпулӣ" (developer support) & support contact links.
 */
export const DONATE_WALLETS: DonateWallet[] = [
  {
    id: 'alif',
    label: 'Alif Mobi',
    phone: '+992 90 000-00-00',
    badgeColor: '#10b981',
  },
  {
    id: 'dc',
    label: 'Dushanbe City',
    phone: '+992 90 000-00-00',
    badgeColor: '#0284c7',
  },
  {
    id: 'eskhata',
    label: 'Эсхата Онлайн',
    phone: '+992 90 000-00-00',
    badgeColor: '#2563eb',
  },
];

export const SUPPORT_TELEGRAM_URL = 'https://t.me/daftarcha_support';
export const SUPPORT_WHATSAPP_URL = 'https://wa.me/992900000000';
