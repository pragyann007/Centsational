import type { CategoryId, CategoryMeta, QuickFavorite, WalletType } from '@/types/finance';

export const CATEGORIES: CategoryMeta[] = [
  { id: 'coffee', label: 'Coffee', type: 'expense', iconName: 'coffee' },
  { id: 'lunch', label: 'Lunch', type: 'expense', iconName: 'utensils' },
  { id: 'bus', label: 'Bus', type: 'expense', iconName: 'bus' },
  { id: 'groceries', label: 'Groceries', type: 'expense', iconName: 'shopping-cart' },
  { id: 'rent', label: 'Rent', type: 'expense', iconName: 'home' },
  { id: 'fun', label: 'Fun', type: 'expense', iconName: 'sparkles' },
  { id: 'bills', label: 'Bills', type: 'expense', iconName: 'receipt' },
  { id: 'shopping', label: 'Shopping', type: 'expense', iconName: 'shopping-bag' },
  { id: 'salary', label: 'Salary', type: 'income', iconName: 'briefcase' },
  { id: 'freelance', label: 'Freelance', type: 'income', iconName: 'laptop' },
  { id: 'other', label: 'Other', type: 'both', iconName: 'tag' },
];

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export const WALLET_TEMPLATES: {
  type: WalletType;
  label: string;
  subtitle: string;
}[] = [
  { type: 'cash', label: 'Cash', subtitle: 'Bills & coins in pocket' },
  { type: 'bank', label: 'Bank', subtitle: 'Checking or savings' },
  { type: 'ewallet', label: 'eSewa / Wallet', subtitle: 'Mobile wallet & QR' },
  { type: 'card', label: 'Card', subtitle: 'Debit or credit card' },
];

export const DEFAULT_FAVORITES: QuickFavorite[] = [
  { id: 'fav-coffee', label: 'Coffee', categoryId: 'coffee', amountMinor: 15000 },
  { id: 'fav-bus', label: 'Bus', categoryId: 'bus', amountMinor: 5000 },
  { id: 'fav-lunch', label: 'Lunch', categoryId: 'lunch', amountMinor: 35000 },
];
