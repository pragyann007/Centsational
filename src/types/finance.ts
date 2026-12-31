export type CurrencyCode =
  | "NPR"
  | "USD"
  | "EUR"
  | "GBP"
  | "INR"
  | "AUD"
  | "CAD"
  | "JPY"
  | "SGD"
  | "AED";

export type WalletType = 'cash' | 'bank' | 'ewallet' | 'card' | 'loan';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  /** Stored strictly as integer minor units (e.g. cents/paisa) */
  balanceMinor: number;
  /** Optional provider label e.g. eSewa, Khalti */
  providerLabel?: string;
  /** Optional credit limit in integer minor units (for credit cards) */
  creditLimitMinor?: number;
  /** Optional statement day of month (1-31) */
  statementDay?: number;
  /** Optional due day of month (1-31) */
  dueDay?: number;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export type StarterCategoryId =
  | "coffee"
  | "lunch"
  | "bus"
  | "groceries"
  | "rent"
  | "fun"
  | "bills"
  | "shopping"
  | "salary"
  | "freelance"
  | "other";

export type CategoryId = StarterCategoryId | (string & {});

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
  /** Positive integer minor units */
  amountMinor: number;
}

export type ReactionId = 'worth_it' | 'oops' | 'treat' | 'essential';

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Positive integer minor units */
  amountMinor: number;
  categoryId: CategoryId;
  /** Source account for expense/transfer, destination account for income */
  walletId: string;
  /** Destination account for transfer */
  destinationWalletId?: string;
  /** Optional integer-safe split breakdown */
  splits?: TransactionSplit[];
  /** Optional tags without leading # */
  tags?: string[];
  note: string;
  /** Optional local receipt photo URI */
  receiptUri?: string;
  /** Optional micro-delight reaction */
  reaction?: ReactionId;
  /** Optional pending flag for backdated/unsettled entries */
  isPending?: boolean;
  /** ISO 8601 timestamp */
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
  direction: "lent" | "borrowed";
  amountMinor: number;
  note: string;
  settled: boolean;
  createdAt: string;
}

export interface PersistedAppState {
  schemaVersion: number;
  hasCompletedOnboarding: boolean;
  currencyCode: CurrencyCode;
  wallets: Wallet[];
  transactions: Transaction[];
  categories: CategoryMeta[];
  trash: TrashedTransaction[];
  monthlyBudgetMinor: number;
  categoryBudgets: CategoryBudget[];
  savingsGoals: SavingsGoal[];
  lendBorrow: LendBorrowEntry[];
  favorites: QuickFavorite[];
  hideAmounts: boolean;
  remindersEnabled: boolean;
}
