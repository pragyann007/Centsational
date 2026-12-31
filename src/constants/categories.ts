import type {
  CategoryId,
  CategoryMeta,
  QuickFavorite,
  ReactionId,
  WalletType,
} from '@/types/finance';

export const STARTER_CATEGORIES: CategoryMeta[] = [
  { id: 'coffee', label: 'Coffee', type: 'expense', iconName: 'coffee', color: '#FFFFFF', sortOrder: 0, isStarter: true },
  { id: 'lunch', label: 'Lunch', type: 'expense', iconName: 'utensils', color: '#D4D4D8', sortOrder: 1, isStarter: true },
  { id: 'bus', label: 'Bus', type: 'expense', iconName: 'bus', color: '#A1A1AA', sortOrder: 2, isStarter: true },
  { id: 'groceries', label: 'Groceries', type: 'expense', iconName: 'shopping-cart', color: '#E4E4E7', sortOrder: 3, isStarter: true },
  { id: 'rent', label: 'Rent', type: 'expense', iconName: 'home', color: '#71717A', sortOrder: 4, isStarter: true },
  { id: 'fun', label: 'Fun', type: 'expense', iconName: 'sparkles', color: '#F4F4F5', sortOrder: 5, isStarter: true },
  { id: 'bills', label: 'Bills', type: 'expense', iconName: 'receipt', color: '#A1A1AA', sortOrder: 6, isStarter: true },
  { id: 'shopping', label: 'Shopping', type: 'expense', iconName: 'shopping-bag', color: '#D4D4D8', sortOrder: 7, isStarter: true },
  { id: 'salary', label: 'Salary', type: 'income', iconName: 'briefcase', color: '#4ADE80', sortOrder: 8, isStarter: true },
  { id: 'freelance', label: 'Freelance', type: 'income', iconName: 'laptop', color: '#86EFAC', sortOrder: 9, isStarter: true },
  { id: 'other', label: 'Other', type: 'both', iconName: 'tag', color: '#8E8E93', sortOrder: 10, isStarter: true },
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
  '🍜',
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
