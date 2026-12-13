// Categories, colours and limits, unchanged from V2.1 finance-engine.js.

export const INCOME_CATS = ['Pocket money', 'Gifts', 'Rewards', 'Other income'];
export const EXPENSE_CATS = ['Food and snacks', 'Travel', 'Books and education', 'Entertainment', 'Shopping', 'Subscriptions', 'Other expenses'];

/** ₹10,00,000 per entry, in paise. */
export const MAX_PAISE = 100000000;

export const CAT_COLORS: Record<string, string> = {
  'Food and snacks': '#5825D1', 'Entertainment': '#FF952E', 'Travel': '#2C8C99',
  'Other expenses': '#9A93A8', 'Books and education': '#B79CF2', 'Shopping': '#C2410C', 'Subscriptions': '#1F2A6B',
};

export const CAT_ICON: Record<string, string> = {
  'Pocket money': 'wallet', 'Gifts': 'gift', 'Rewards': 'star', 'Other income': 'plus',
  'Food and snacks': 'food', 'Travel': 'bus', 'Books and education': 'book', 'Entertainment': 'ticket',
  'Shopping': 'bag', 'Subscriptions': 'repeat', 'Other expenses': 'dot',
};
