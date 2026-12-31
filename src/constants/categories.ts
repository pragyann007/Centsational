import type {
  CategoryId,
  CategoryMeta,
  QuickFavorite,
  ReactionId,
  WalletType,
} from '@/types/finance';

export const STARTER_CATEGORIES: CategoryMeta[] = [
  // ── EXPENSE: Food & Dining ────────────────────────────────────────────────
  { id: 'groceries', label: 'Groceries', type: 'expense', group: 'Food & Dining', examples: 'veggies, milk, rice, supermarket', iconName: 'shopping-cart', emoji: '🛒', color: '#FFFFFF', sortOrder: 0, isStarter: true },
  { id: 'coffee', label: 'Coffee / Tea', type: 'expense', group: 'Food & Dining', examples: 'latte, chiya, cafe, espresso', iconName: 'coffee', emoji: '☕', color: '#E4E4E7', sortOrder: 1, isStarter: true },
  { id: 'snacks', label: 'Snacks & Street Food', type: 'expense', group: 'Food & Dining', examples: 'momos, samosa, boba, street food', iconName: 'utensils', emoji: '🥟', color: '#D4D4D8', sortOrder: 2, isStarter: true },
  { id: 'lunch', label: 'Restaurants', type: 'expense', group: 'Food & Dining', examples: 'lunch, dinner, dining out', iconName: 'utensils', emoji: '🍽️', color: '#D4D4D8', sortOrder: 3, isStarter: true },
  { id: 'delivery', label: 'Delivery', type: 'expense', group: 'Food & Dining', examples: 'foodmandu, pathao food, uber eats', iconName: 'shopping-bag', emoji: '🛵', color: '#A1A1AA', sortOrder: 4, isStarter: true },
  { id: 'bakery', label: 'Bakery', type: 'expense', group: 'Food & Dining', examples: 'bread, pastry, cake, croissants', iconName: 'coffee', emoji: '🥐', color: '#A1A1AA', sortOrder: 5, isStarter: true },

  // ── EXPENSE: Housing & Bills ──────────────────────────────────────────────
  { id: 'rent', label: 'Rent', type: 'expense', group: 'Housing & Bills', examples: 'apartment, room rent, lease', iconName: 'home', emoji: '🏠', color: '#71717A', sortOrder: 6, isStarter: true },
  { id: 'electricity', label: 'Electricity', type: 'expense', group: 'Housing & Bills', examples: 'NEA bill, power, utilities', iconName: 'receipt', emoji: '⚡', color: '#A1A1AA', sortOrder: 7, isStarter: true },
  { id: 'water', label: 'Water', type: 'expense', group: 'Housing & Bills', examples: 'water jar, tanker, khanepani', iconName: 'receipt', emoji: '💧', color: '#A1A1AA', sortOrder: 8, isStarter: true },
  { id: 'internet', label: 'Internet / Wi-Fi', type: 'expense', group: 'Housing & Bills', examples: 'worldlink, fiber, broadband', iconName: 'receipt', emoji: '📶', color: '#D4D4D8', sortOrder: 9, isStarter: true },
  { id: 'mobile', label: 'Mobile / Recharge', type: 'expense', group: 'Housing & Bills', examples: 'ncell, ntc, data pack, topup', iconName: 'receipt', emoji: '📱', color: '#D4D4D8', sortOrder: 10, isStarter: true },
  { id: 'gas', label: 'Gas / Cylinder', type: 'expense', group: 'Housing & Bills', examples: 'lpg cylinder, cooking gas', iconName: 'home', emoji: '🔥', color: '#71717A', sortOrder: 11, isStarter: true },
  { id: 'maintenance', label: 'Maintenance', type: 'expense', group: 'Housing & Bills', examples: 'plumber, repair, society fee', iconName: 'home', emoji: '🔧', color: '#71717A', sortOrder: 12, isStarter: true },

  // ── EXPENSE: Transport & Commute ──────────────────────────────────────────
  { id: 'bus', label: 'Bus / Tempo', type: 'expense', group: 'Transport & Commute', examples: 'micro, safa tempo, local bus', iconName: 'bus', emoji: '🚌', color: '#A1A1AA', sortOrder: 13, isStarter: true },
  { id: 'taxi', label: 'Taxi / Ride-hailing', type: 'expense', group: 'Transport & Commute', examples: 'indrive, pathao, uber, cab', iconName: 'bus', emoji: '🚕', color: '#D4D4D8', sortOrder: 14, isStarter: true },
  { id: 'fuel', label: 'Fuel / Petrol', type: 'expense', group: 'Transport & Commute', examples: 'petrol, diesel, ev charge', iconName: 'bus', emoji: '⛽', color: '#71717A', sortOrder: 15, isStarter: true },
  { id: 'parking', label: 'Parking', type: 'expense', group: 'Transport & Commute', examples: 'mall parking, toll, ticket', iconName: 'bus', emoji: '🅿️', color: '#71717A', sortOrder: 16, isStarter: true },
  { id: 'flight', label: 'Metro / Flight', type: 'expense', group: 'Transport & Commute', examples: 'airlines, train, metro pass', iconName: 'bus', emoji: '✈️', color: '#E4E4E7', sortOrder: 17, isStarter: true },
  { id: 'vehicle', label: 'Vehicle Service', type: 'expense', group: 'Transport & Commute', examples: 'servicing, oil change, bike wash', iconName: 'bus', emoji: '🛞', color: '#71717A', sortOrder: 18, isStarter: true },

  // ── EXPENSE: Shopping & Lifestyle ─────────────────────────────────────────
  { id: 'clothes', label: 'Clothes & Shoes', type: 'expense', group: 'Shopping & Lifestyle', examples: 'sneakers, hoodie, apparel', iconName: 'shopping-bag', emoji: '👟', color: '#D4D4D8', sortOrder: 19, isStarter: true },
  { id: 'electronics', label: 'Electronics', type: 'expense', group: 'Shopping & Lifestyle', examples: 'charger, earbuds, gadgets', iconName: 'laptop', emoji: '🎧', color: '#E4E4E7', sortOrder: 20, isStarter: true },
  { id: 'homegoods', label: 'Home Goods', type: 'expense', group: 'Shopping & Lifestyle', examples: 'bedding, kitchenware, decor', iconName: 'home', emoji: '🛋️', color: '#A1A1AA', sortOrder: 21, isStarter: true },
  { id: 'gifts', label: 'Gifts', type: 'expense', group: 'Shopping & Lifestyle', examples: 'birthday, present, flowers', iconName: 'sparkles', emoji: '🎁', color: '#F4F4F5', sortOrder: 22, isStarter: true },
  { id: 'beauty', label: 'Beauty / Salon', type: 'expense', group: 'Shopping & Lifestyle', examples: 'haircut, skincare, grooming', iconName: 'sparkles', emoji: '✂️', color: '#D4D4D8', sortOrder: 23, isStarter: true },
  { id: 'subscriptions', label: 'Subscriptions', type: 'expense', group: 'Shopping & Lifestyle', examples: 'netflix, spotify, icloud, chatgpt', iconName: 'receipt', emoji: '🔁', color: '#A1A1AA', sortOrder: 24, isStarter: true },

  // ── EXPENSE: Health & Wellness ────────────────────────────────────────────
  { id: 'pharmacy', label: 'Pharmacy / Meds', type: 'expense', group: 'Health & Wellness', examples: 'medicines, vitamins, first aid', iconName: 'tag', emoji: '💊', color: '#E4E4E7', sortOrder: 25, isStarter: true },
  { id: 'doctor', label: 'Doctor / Clinic', type: 'expense', group: 'Health & Wellness', examples: 'checkup, lab test, hospital', iconName: 'tag', emoji: '🩺', color: '#D4D4D8', sortOrder: 26, isStarter: true },
  { id: 'gym', label: 'Gym / Sports', type: 'expense', group: 'Health & Wellness', examples: 'membership, futsal, protein', iconName: 'sparkles', emoji: '🏋️', color: '#FFFFFF', sortOrder: 27, isStarter: true },
  { id: 'dental', label: 'Dental', type: 'expense', group: 'Health & Wellness', examples: 'cleaning, dentist, braces', iconName: 'tag', emoji: '🦷', color: '#D4D4D8', sortOrder: 28, isStarter: true },
  { id: 'insurance', label: 'Insurance', type: 'expense', group: 'Health & Wellness', examples: 'health, life, bike insurance', iconName: 'receipt', emoji: '🛡️', color: '#71717A', sortOrder: 29, isStarter: true },

  // ── EXPENSE: Fun, Study & Family ──────────────────────────────────────────
  { id: 'fun', label: 'Movies & Gaming', type: 'expense', group: 'Fun, Study & Family', examples: 'cinema, qfx, steam, playstation', iconName: 'sparkles', emoji: '🎮', color: '#F4F4F5', sortOrder: 30, isStarter: true },
  { id: 'books', label: 'Books & Courses', type: 'expense', group: 'Fun, Study & Family', examples: 'books, udemy, kindle, stationery', iconName: 'tag', emoji: '📚', color: '#D4D4D8', sortOrder: 31, isStarter: true },
  { id: 'tuition', label: 'Tuition & Fees', type: 'expense', group: 'Fun, Study & Family', examples: 'college, exam fee, classes', iconName: 'receipt', emoji: '🎓', color: '#A1A1AA', sortOrder: 32, isStarter: true },
  { id: 'family', label: 'Family & Kids', type: 'expense', group: 'Fun, Study & Family', examples: 'parents, school, household', iconName: 'home', emoji: '👨‍👩‍👧', color: '#E4E4E7', sortOrder: 33, isStarter: true },
  { id: 'travel', label: 'Travel & Trips', type: 'expense', group: 'Fun, Study & Family', examples: 'pokhara, hotel, trek, weekend', iconName: 'sparkles', emoji: '🏔️', color: '#FFFFFF', sortOrder: 34, isStarter: true },
  { id: 'donations', label: 'Donations', type: 'expense', group: 'Fun, Study & Family', examples: 'charity, temple, tip', iconName: 'sparkles', emoji: '🫶', color: '#A1A1AA', sortOrder: 35, isStarter: true },

  // ── INCOME: Core ──────────────────────────────────────────────────────────
  { id: 'salary', label: 'Salary', type: 'income', group: 'Core Income', examples: 'monthly paycheck, stipend', iconName: 'briefcase', emoji: '💼', color: '#4ADE80', sortOrder: 36, isStarter: true },
  { id: 'freelance', label: 'Freelance / Client', type: 'income', group: 'Core Income', examples: 'design, dev, consulting', iconName: 'laptop', emoji: '💻', color: '#86EFAC', sortOrder: 37, isStarter: true },
  { id: 'business', label: 'Business / Sales', type: 'income', group: 'Core Income', examples: 'shop sales, invoice, revenue', iconName: 'briefcase', emoji: '🏪', color: '#4ADE80', sortOrder: 38, isStarter: true },
  { id: 'bonus', label: 'Bonus / Commission', type: 'income', group: 'Core Income', examples: 'dashain bonus, commission', iconName: 'sparkles', emoji: '🎉', color: '#86EFAC', sortOrder: 39, isStarter: true },

  // ── INCOME: Money Moves ───────────────────────────────────────────────────
  { id: 'dividends', label: 'Dividends & Interest', type: 'income', group: 'Money Moves', examples: 'bank interest, shares, sip', iconName: 'briefcase', emoji: '📈', color: '#4ADE80', sortOrder: 40, isStarter: true },
  { id: 'rental', label: 'Rental Income', type: 'income', group: 'Money Moves', examples: 'tenant rent, room lease', iconName: 'home', emoji: '🔑', color: '#86EFAC', sortOrder: 41, isStarter: true },
  { id: 'refunds', label: 'Refunds & Cashback', type: 'income', group: 'Money Moves', examples: 'esewa cashback, order refund', iconName: 'receipt', emoji: '↩️', color: '#4ADE80', sortOrder: 42, isStarter: true },
  { id: 'gifts_in', label: 'Gifts Received', type: 'income', group: 'Money Moves', examples: 'dakshina, birthday cash', iconName: 'sparkles', emoji: '🧧', color: '#86EFAC', sortOrder: 43, isStarter: true },
  { id: 'side_hustle', label: 'Side Hustle / Selling', type: 'income', group: 'Money Moves', examples: 'hamrobazar, thrifting, gigs', iconName: 'shopping-bag', emoji: '⚡', color: '#4ADE80', sortOrder: 44, isStarter: true },

  // ── FALLBACK ──────────────────────────────────────────────────────────────
  { id: 'other', label: 'Other', type: 'both', group: 'General', examples: 'miscellaneous', iconName: 'tag', emoji: '🏷️', color: '#8E8E93', sortOrder: 45, isStarter: true },
];

export const CATEGORIES = STARTER_CATEGORIES;

export function getCategoryMeta(
  id: CategoryId,
  customCategories?: CategoryMeta[]
): CategoryMeta {
  const list = customCategories && customCategories.length > 0 ? customCategories : STARTER_CATEGORIES;
  return list.find((c) => c.id === id) ?? STARTER_CATEGORIES[STARTER_CATEGORIES.length - 1];
}

export const CATEGORY_SWATCHES = [
  '#FFFFFF',
  '#D4D4D8',
  '#A1A1AA',
  '#4ADE80',
  '#FBBF24',
  '#F87171',
] as const;

export const CATEGORY_EMOJIS = [
  '☕',
  '🥟',
  '🚌',
  '🛒',
  '🏠',
  '✨',
  '🧾',
  '🛍️',
  '💼',
  '💻',
  '🎮',
  '💊',
  '✈️',
  '🎁',
] as const;

export const REACTIONS: { id: ReactionId; label: string; emoji: string }[] = [
  { id: 'worth_it', label: 'Worth it', emoji: '👌' },
  { id: 'treat', label: 'Treat', emoji: '🧁' },
  { id: 'essential', label: 'Essential', emoji: '⚡' },
  { id: 'oops', label: 'Oops', emoji: '😅' },
];

export const WALLET_TEMPLATES: {
  type: WalletType;
  label: string;
  subtitle: string;
  group: 'Asset' | 'Liability';
}[] = [
  { type: 'cash', label: 'Cash', subtitle: 'Bills & coins in pocket', group: 'Asset' },
  { type: 'bank', label: 'Bank', subtitle: 'Checking or savings', group: 'Asset' },
  { type: 'ewallet', label: 'eSewa / Wallet', subtitle: 'eSewa, Khalti & QR', group: 'Asset' },
  { type: 'card', label: 'Credit Card', subtitle: 'Card limit & due day', group: 'Liability' },
  { type: 'loan', label: 'Loan / Liability', subtitle: 'Borrowed or EMI balance', group: 'Liability' },
];

export const DEFAULT_FAVORITES: QuickFavorite[] = [
  { id: 'fav-coffee', label: 'Coffee', categoryId: 'coffee', amountMinor: 15000, type: 'expense' },
  { id: 'fav-bus', label: 'Bus', categoryId: 'bus', amountMinor: 5000, type: 'expense' },
  { id: 'fav-lunch', label: 'Lunch', categoryId: 'lunch', amountMinor: 35000, type: 'expense' },
];
