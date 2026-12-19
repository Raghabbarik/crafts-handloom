export const ADMIN_SECTION_OPTIONS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'ads', label: 'Ads & Offers' },
  { key: 'gallery', label: 'Media & Public Gallery' },
  { key: 'gift-cards', label: 'Gift Cards & Wallets' },
  { key: 'sellers', label: 'Verify Sellers' },
  { key: 'messages', label: 'Message Sellers' },
  { key: 'products', label: 'Approve Stories' },
  { key: 'orders', label: 'All Orders' },
  { key: 'problems', label: 'Problems' },
  { key: 'returns', label: 'Returns & Refunds' },
  { key: 'payouts', label: 'Payouts' },
  { key: 'reviews', label: 'Buyer Reviews' },
  { key: 'buyer-analytics', label: 'Buyer Analytics' },
  { key: 'support', label: 'Support & Complaints' },
  { key: 'email-campaigns', label: 'Email Campaigns' },
  { key: 'admin-profile', label: 'Admin Profile' },
  { key: 'ai-agent', label: 'AI Health & Agent' },
  { key: 'site-editor', label: 'Public Site Editor' },
  { key: 'system-health', label: 'System Health & APIs' },
  { key: 'payment-settings', label: 'Payment Controls' },
] as const;

export const ALL_ADMIN_SECTION_KEYS: string[] = ADMIN_SECTION_OPTIONS.map((s) => s.key);
