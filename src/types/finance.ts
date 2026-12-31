export type CurrencyCode =
  | 'NPR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'INR'
  | 'AUD'
  | 'CAD'
  | 'JPY'
  | 'SGD'
  | 'AED';

export type WalletType = 'cash' | 'bank' | 'ewallet' | 'card';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  /** Stored strictly as integer minor units (e.g. cents/paisa) */
  balanceMinor: number;
}

export type TransactionType = 'expense' | 'income';

export type CategoryId =
  | 'coffee'
  | 'lunch'
  | 'bus'
  | 'groceries'
  | 'rent'
  | 'fun'
  | 'bills'
  | 'shopping'
  | 'salary'
  | 'freelance'
  | 'other';

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Positive integer minor units */
  amountMinor: number;
  categoryId: CategoryId;
  walletId: string;
  note: string;
  /** ISO 8601 timestamp */
  createdAt: string;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  type: TransactionType | 'both';
  iconName:
    | 'coffee'
    | 'utensils'
    | 'bus'
    | 'shopping-cart'
    | 'home'
    | 'sparkles'
    | 'receipt'
    | 'shopping-bag'
    | 'briefcase'
    | 'laptop'
    | 'tag';
}

export interface QuickFavorite {
  id: string;
  label: string;
  categoryId: CategoryId;
  amountMinor: number;
  walletId?: string;
}

export interface CategoryBudget {
  categoryId: CategoryId;
  /** Monthly limit in integer minor units */
  limitMinor: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetMinor: number;
  savedMinor: number;
}

export interface LendBorrowEntry {
  id: string;
  person: string;
  direction: 'lent' | 'borrowed';
  amountMinor: number;
  note: string;
  settled: boolean;
  createdAt: string;
}

export interface PersistedAppState {
  hasCompletedOnboarding: boolean;
  currencyCode: CurrencyCode;
  wallets: Wallet[];
  transactions: Transaction[];
  monthlyBudgetMinor: number;
  categoryBudgets: CategoryBudget[];
  savingsGoals: SavingsGoal[];
  lendBorrow: LendBorrowEntry[];
  favorites: QuickFavorite[];
  hideAmounts: boolean;
  remindersEnabled: boolean;
}
