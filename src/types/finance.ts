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

export type WalletType = 'cash' | 'bank' | 'ewallet' | 'card' | 'loan';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  /** Stored strictly as integer minor units (e.g. cents/paisa) */
  balanceMinor: number;
  providerLabel?: string;
  creditLimitMinor?: number;
  statementDay?: number;
  dueDay?: number;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export type CategoryId = string;

export type CategoryIconName =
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

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  type: 'expense' | 'income' | 'both';
  group: string;
  examples?: string;
  iconName: CategoryIconName;
  emoji?: string;
  color?: string;
  parentId?: string;
  sortOrder?: number;
  isStarter?: boolean;
}

export interface TransactionSplit {
  id: string;
  categoryId: CategoryId;
  amountMinor: number;
}

export type ReactionId = 'worth_it' | 'oops' | 'treat' | 'essential';

export interface Transaction {
  id: string;
  type: TransactionType;
  amountMinor: number;
  categoryId: CategoryId;
  walletId: string;
  destinationWalletId?: string;
  splits?: TransactionSplit[];
  tags?: string[];
  note: string;
  receiptUri?: string;
  reaction?: ReactionId;
  isPending?: boolean;
  createdAt: string;
}

export interface TrashedTransaction {
  transaction: Transaction;
  deletedAt: string;
}

export interface QuickFavorite {
  id: string;
  label: string;
  categoryId: CategoryId;
  amountMinor: number;
  walletId?: string;
  type?: TransactionType;
  note?: string;
  tags?: string[];
}

export type BudgetPeriod = 'weekly' | 'monthly' | 'annual';

export interface CategoryBudget {
  categoryId: CategoryId;
  /** Limit in integer minor units */
  limitMinor: number;
  period?: BudgetPeriod;
  rolloverEnabled?: boolean;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetMinor: number;
  savedMinor: number;
  targetDate?: string;
}

export interface LendBorrowEntry {
  id: string;
  person: string;
  direction: 'lent' | 'borrowed';
  amountMinor: number;
  /** Integer minor units repaid so far */
  paidMinor: number;
  dueDate?: string;
  note: string;
  settled: boolean;
  createdAt: string;
}

export type RecurringCadence = 'weekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  id: string;
  title: string;
  type: 'expense' | 'income';
  amountMinor: number;
  categoryId: CategoryId;
  walletId: string;
  cadence: RecurringCadence;
  /** ISO date YYYY-MM-DD */
  nextDueDate: string;
  isCardSettlement?: boolean;
  active: boolean;
}

export interface HabitState {
  /** YYYY-MM-DD dates marked as No-Spend Days */
  noSpendDates: string[];
  /** YYYY-MM-DD dates repaired using streak forgiveness */
  forgivenDates: string[];
}

export type ThemeMode = 'dark' | 'light';

export interface PersistedAppState {
  schemaVersion: number;
  hasCompletedOnboarding: boolean;
  hasSeenAppTour: boolean;
  themeMode: ThemeMode;
  currencyCode: CurrencyCode;
  wallets: Wallet[];
  transactions: Transaction[];
  categories: CategoryMeta[];
  trash: TrashedTransaction[];
  monthlyBudgetMinor: number;
  monthlyRolloverEnabled: boolean;
  categoryBudgets: CategoryBudget[];
  savingsGoals: SavingsGoal[];
  lendBorrow: LendBorrowEntry[];
  recurringRules: RecurringRule[];
  habits: HabitState;
  favorites: QuickFavorite[];
  hideAmounts: boolean;
  remindersEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
}
