import type {
  CategoryId,
  CategoryMeta,
  QuickFavorite,
  ReactionId,
  WalletType,
} from '@/types/finance';

export const EXPENSE_CATEGORY_COLOR = '#F87171';
export const INCOME_CATEGORY_COLOR = '#4ADE80';

export const STARTER_CATEGORIES: CategoryMeta[] = [
  // ── EXPENSE: Food & Dining ────────────────────────────────────────────────
  { id: 'groceries', label: 'Groceries', type: 'expense', group: 'Food & Dining', examples: 'Veggies, milk, rice, supermarket', iconName: 'shopping-cart', emoji: '🛒', color: EXPENSE_CATEGORY_COLOR, sortOrder: 0, isStarter: true },
  { id: 'coffee', label: 'Coffee / Tea', type: 'expense', group: 'Food & Dining', examples: 'Latte, chiya, cafe, espresso', iconName: 'coffee', emoji: '☕', color: EXPENSE_CATEGORY_COLOR, sortOrder: 1, isStarter: true },
  { id: 'snacks', label: 'Snacks & Street Food', type: 'expense', group: 'Food & Dining', examples: 'Momos, samosa, boba, street food', iconName: 'utensils', emoji: '🥟', color: EXPENSE_CATEGORY_COLOR, sortOrder: 2, isStarter: true },
  { id: 'lunch', label: 'Restaurants', type: 'expense', group: 'Food & Dining', examples: 'Lunch, dinner, dining out', iconName: 'utensils', emoji: '🍽️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 3, isStarter: true },
  { id: 'delivery', label: 'Delivery', type: 'expense', group: 'Food & Dining', examples: 'Food delivery, takeaway, courier', iconName: 'shopping-bag', emoji: '🛵', color: EXPENSE_CATEGORY_COLOR, sortOrder: 4, isStarter: true },
  { id: 'bakery', label: 'Bakery', type: 'expense', group: 'Food & Dining', examples: 'Bread, pastry, cake, croissants', iconName: 'coffee', emoji: '🥐', color: EXPENSE_CATEGORY_COLOR, sortOrder: 5, isStarter: true },

  // ── EXPENSE: Housing & Bills ──────────────────────────────────────────────
  { id: 'rent', label: 'Rent', type: 'expense', group: 'Housing & Bills', examples: 'Apartment, room rent, lease', iconName: 'home', emoji: '🏠', color: EXPENSE_CATEGORY_COLOR, sortOrder: 6, isStarter: true },
  { id: 'electricity', label: 'Electricity', type: 'expense', group: 'Housing & Bills', examples: 'NEA bill, power, utilities', iconName: 'receipt', emoji: '⚡', color: EXPENSE_CATEGORY_COLOR, sortOrder: 7, isStarter: true },
  { id: 'water', label: 'Water', type: 'expense', group: 'Housing & Bills', examples: 'Water jar, tanker, utility bill', iconName: 'receipt', emoji: '💧', color: EXPENSE_CATEGORY_COLOR, sortOrder: 8, isStarter: true },
  { id: 'internet', label: 'Internet / Wi-Fi', type: 'expense', group: 'Housing & Bills', examples: 'Fiber, Wi-Fi, broadband', iconName: 'receipt', emoji: '📶', color: EXPENSE_CATEGORY_COLOR, sortOrder: 9, isStarter: true },
  { id: 'mobile', label: 'Mobile / Recharge', type: 'expense', group: 'Housing & Bills', examples: 'Ncell, NTC, data pack, top-up', iconName: 'receipt', emoji: '📱', color: EXPENSE_CATEGORY_COLOR, sortOrder: 10, isStarter: true },
  { id: 'gas', label: 'Gas / Cylinder', type: 'expense', group: 'Housing & Bills', examples: 'LPG cylinder, cooking gas', iconName: 'home', emoji: '🔥', color: EXPENSE_CATEGORY_COLOR, sortOrder: 11, isStarter: true },
  { id: 'maintenance', label: 'Maintenance', type: 'expense', group: 'Housing & Bills', examples: 'Plumber, repair, society fee', iconName: 'home', emoji: '🔧', color: EXPENSE_CATEGORY_COLOR, sortOrder: 12, isStarter: true },

  // ── EXPENSE: Transport & Commute ──────────────────────────────────────────
  { id: 'bus', label: 'Bus / Tempo', type: 'expense', group: 'Transport & Commute', examples: 'Micro, safa tempo, local bus', iconName: 'bus', emoji: '🚌', color: EXPENSE_CATEGORY_COLOR, sortOrder: 13, isStarter: true },
  { id: 'taxi', label: 'Taxi / Ride-hailing', type: 'expense', group: 'Transport & Commute', examples: 'Ride-hailing, cab, city taxi', iconName: 'bus', emoji: '🚕', color: EXPENSE_CATEGORY_COLOR, sortOrder: 14, isStarter: true },
  { id: 'fuel', label: 'Fuel / Petrol', type: 'expense', group: 'Transport & Commute', examples: 'Petrol, diesel, EV charge', iconName: 'bus', emoji: '⛽', color: EXPENSE_CATEGORY_COLOR, sortOrder: 15, isStarter: true },
  { id: 'parking', label: 'Parking', type: 'expense', group: 'Transport & Commute', examples: 'Mall parking, toll, ticket', iconName: 'bus', emoji: '🅿️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 16, isStarter: true },
  { id: 'flight', label: 'Metro / Flight', type: 'expense', group: 'Transport & Commute', examples: 'Airlines, train, metro pass', iconName: 'bus', emoji: '✈️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 17, isStarter: true },
  { id: 'vehicle', label: 'Vehicle Service', type: 'expense', group: 'Transport & Commute', examples: 'Servicing, oil change, bike wash', iconName: 'bus', emoji: '🛞', color: EXPENSE_CATEGORY_COLOR, sortOrder: 18, isStarter: true },

  // ── EXPENSE: Shopping & Lifestyle ─────────────────────────────────────────
  { id: 'clothes', label: 'Clothes & Shoes', type: 'expense', group: 'Shopping & Lifestyle', examples: 'Sneakers, hoodie, apparel', iconName: 'shopping-bag', emoji: '👟', color: EXPENSE_CATEGORY_COLOR, sortOrder: 19, isStarter: true },
  { id: 'electronics', label: 'Electronics', type: 'expense', group: 'Shopping & Lifestyle', examples: 'Charger, earbuds, gadgets', iconName: 'laptop', emoji: '🎧', color: EXPENSE_CATEGORY_COLOR, sortOrder: 20, isStarter: true },
  { id: 'homegoods', label: 'Home Goods', type: 'expense', group: 'Shopping & Lifestyle', examples: 'Bedding, kitchenware, decor', iconName: 'home', emoji: '🛋️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 21, isStarter: true },
  { id: 'gifts', label: 'Gifts', type: 'expense', group: 'Shopping & Lifestyle', examples: 'Birthday, present, flowers', iconName: 'sparkles', emoji: '🎁', color: EXPENSE_CATEGORY_COLOR, sortOrder: 22, isStarter: true },
  { id: 'beauty', label: 'Beauty / Salon', type: 'expense', group: 'Shopping & Lifestyle', examples: 'Haircut, skincare, grooming', iconName: 'sparkles', emoji: '✂️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 23, isStarter: true },
  { id: 'subscriptions', label: 'Subscriptions', type: 'expense', group: 'Shopping & Lifestyle', examples: 'Netflix, Spotify, iCloud, ChatGPT', iconName: 'receipt', emoji: '🔁', color: EXPENSE_CATEGORY_COLOR, sortOrder: 24, isStarter: true },

  // ── EXPENSE: Health & Wellness ────────────────────────────────────────────
  { id: 'pharmacy', label: 'Pharmacy / Meds', type: 'expense', group: 'Health & Wellness', examples: 'Medicines, vitamins, first aid', iconName: 'tag', emoji: '💊', color: EXPENSE_CATEGORY_COLOR, sortOrder: 25, isStarter: true },
  { id: 'doctor', label: 'Doctor / Clinic', type: 'expense', group: 'Health & Wellness', examples: 'Checkup, lab test, hospital', iconName: 'tag', emoji: '🩺', color: EXPENSE_CATEGORY_COLOR, sortOrder: 26, isStarter: true },
  { id: 'gym', label: 'Gym / Sports', type: 'expense', group: 'Health & Wellness', examples: 'Membership, futsal, protein', iconName: 'sparkles', emoji: '🏋️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 27, isStarter: true },
  { id: 'dental', label: 'Dental', type: 'expense', group: 'Health & Wellness', examples: 'Cleaning, dentist, braces', iconName: 'tag', emoji: '🦷', color: EXPENSE_CATEGORY_COLOR, sortOrder: 28, isStarter: true },
  { id: 'insurance', label: 'Insurance', type: 'expense', group: 'Health & Wellness', examples: 'Health, life, bike insurance', iconName: 'receipt', emoji: '🛡️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 29, isStarter: true },

  // ── EXPENSE: Fun, Study & Family ──────────────────────────────────────────
  { id: 'fun', label: 'Movies & Gaming', type: 'expense', group: 'Fun, Study & Family', examples: 'Cinema, QFX, Steam, PlayStation', iconName: 'sparkles', emoji: '🎮', color: EXPENSE_CATEGORY_COLOR, sortOrder: 30, isStarter: true },
  { id: 'books', label: 'Books & Courses', type: 'expense', group: 'Fun, Study & Family', examples: 'Books, Udemy, Kindle, stationery', iconName: 'tag', emoji: '📚', color: EXPENSE_CATEGORY_COLOR, sortOrder: 31, isStarter: true },
  { id: 'tuition', label: 'Tuition & Fees', type: 'expense', group: 'Fun, Study & Family', examples: 'College, exam fee, classes', iconName: 'receipt', emoji: '🎓', color: EXPENSE_CATEGORY_COLOR, sortOrder: 32, isStarter: true },
  { id: 'family', label: 'Family & Kids', type: 'expense', group: 'Fun, Study & Family', examples: 'Parents, school, household', iconName: 'home', emoji: '👨‍👩‍👧', color: EXPENSE_CATEGORY_COLOR, sortOrder: 33, isStarter: true },
  { id: 'travel', label: 'Travel & Trips', type: 'expense', group: 'Fun, Study & Family', examples: 'Pokhara, hotel, trek, weekend', iconName: 'sparkles', emoji: '🏔️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 34, isStarter: true },
  { id: 'donations', label: 'Donations', type: 'expense', group: 'Fun, Study & Family', examples: 'Charity, temple, tip', iconName: 'sparkles', emoji: '🫶', color: EXPENSE_CATEGORY_COLOR, sortOrder: 35, isStarter: true },

  // ── INCOME: Core ──────────────────────────────────────────────────────────
  { id: 'salary', label: 'Salary', type: 'income', group: 'Core Income', examples: 'Monthly paycheck, stipend', iconName: 'briefcase', emoji: '💼', color: INCOME_CATEGORY_COLOR, sortOrder: 36, isStarter: true },
  { id: 'freelance', label: 'Freelance / Client', type: 'income', group: 'Core Income', examples: 'Design, dev, consulting', iconName: 'laptop', emoji: '💻', color: INCOME_CATEGORY_COLOR, sortOrder: 37, isStarter: true },
  { id: 'business', label: 'Business / Sales', type: 'income', group: 'Core Income', examples: 'Shop sales, invoice, revenue', iconName: 'briefcase', emoji: '🏪', color: INCOME_CATEGORY_COLOR, sortOrder: 38, isStarter: true },
  { id: 'bonus', label: 'Bonus / Commission', type: 'income', group: 'Core Income', examples: 'Festival bonus, commission', iconName: 'sparkles', emoji: '🎉', color: INCOME_CATEGORY_COLOR, sortOrder: 39, isStarter: true },

  // ── INCOME: Money Moves ───────────────────────────────────────────────────
  { id: 'dividends', label: 'Dividends & Interest', type: 'income', group: 'Money Moves', examples: 'Bank interest, shares, SIP', iconName: 'briefcase', emoji: '📈', color: INCOME_CATEGORY_COLOR, sortOrder: 40, isStarter: true },
  { id: 'rental', label: 'Rental Income', type: 'income', group: 'Money Moves', examples: 'Tenant rent, room lease', iconName: 'home', emoji: '🔑', color: INCOME_CATEGORY_COLOR, sortOrder: 41, isStarter: true },
  { id: 'refunds', label: 'Refunds & Cashback', type: 'income', group: 'Money Moves', examples: 'Wallet cashback, order refund', iconName: 'receipt', emoji: '↩️', color: INCOME_CATEGORY_COLOR, sortOrder: 42, isStarter: true },
  { id: 'gifts_in', label: 'Gifts Received', type: 'income', group: 'Money Moves', examples: 'Dakshina, birthday cash', iconName: 'sparkles', emoji: '🧧', color: INCOME_CATEGORY_COLOR, sortOrder: 43, isStarter: true },
  { id: 'side_hustle', label: 'Side Hustle / Selling', type: 'income', group: 'Money Moves', examples: 'Reselling, thrifting, gigs', iconName: 'shopping-bag', emoji: '⚡', color: INCOME_CATEGORY_COLOR, sortOrder: 44, isStarter: true },

  // ── FALLBACK ──────────────────────────────────────────────────────────────
  { id: 'other', label: 'Other', type: 'both', group: 'General', examples: 'Miscellaneous', iconName: 'tag', emoji: '🏷️', color: EXPENSE_CATEGORY_COLOR, sortOrder: 45, isStarter: true },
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
  EXPENSE_CATEGORY_COLOR,
  INCOME_CATEGORY_COLOR,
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
  { type: 'ewallet', label: 'Digital Wallet', subtitle: 'Digital Wallet & QR', group: 'Asset' },
  { type: 'card', label: 'Credit Card', subtitle: 'Card limit & due day', group: 'Liability' },
  { type: 'loan', label: 'Loan / Liability', subtitle: 'Borrowed or EMI balance', group: 'Liability' },
];

export const DEFAULT_FAVORITES: QuickFavorite[] = [
  { id: 'fav-coffee', label: 'Coffee', categoryId: 'coffee', amountMinor: 15000, type: 'expense' },
  { id: 'fav-bus', label: 'Bus', categoryId: 'bus', amountMinor: 5000, type: 'expense' },
  { id: 'fav-lunch', label: 'Lunch', categoryId: 'lunch', amountMinor: 35000, type: 'expense' },
];
