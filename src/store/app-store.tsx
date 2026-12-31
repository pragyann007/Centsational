import Storage from 'expo-sqlite/kv-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';

import { DEFAULT_FAVORITES, STARTER_CATEGORIES } from '@/constants/categories';
import type {
  CategoryBudget,
  CategoryId,
  CategoryMeta,
  CurrencyCode,
  LendBorrowEntry,
  PersistedAppState,
  QuickFavorite,
  SavingsGoal,
  Transaction,
  TrashedTransaction,
  Wallet,
} from '@/types/finance';

const STORAGE_KEY = 'centsational_state_v1';
const CURRENT_SCHEMA_VERSION = 2;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const INITIAL_STATE: PersistedAppState = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  hasCompletedOnboarding: false,
  currencyCode: 'NPR',
  wallets: [],
  transactions: [],
  categories: STARTER_CATEGORIES,
  trash: [],
  monthlyBudgetMinor: 3000000,
  categoryBudgets: [
    { categoryId: 'coffee', limitMinor: 300000 },
    { categoryId: 'lunch', limitMinor: 800000 },
    { categoryId: 'bus', limitMinor: 250000 },
    { categoryId: 'fun', limitMinor: 500000 },
  ],
  savingsGoals: [
    { id: 'goal-1', title: 'Emergency Stash', targetMinor: 5000000, savedMinor: 1250000 },
    { id: 'goal-2', title: 'Weekend Escape', targetMinor: 1500000, savedMinor: 450000 },
  ],
  lendBorrow: [],
  favorites: DEFAULT_FAVORITES,
  hideAmounts: false,
  remindersEnabled: true,
};

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function pruneExpiredTrash(trash: TrashedTransaction[]): TrashedTransaction[] {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  return trash.filter((item) => new Date(item.deletedAt).getTime() >= cutoff);
}

function migratePersistedState(raw: Partial<PersistedAppState>): PersistedAppState {
  const mergedCategories =
    Array.isArray(raw.categories) && raw.categories.length > 0
      ? raw.categories
      : STARTER_CATEGORIES;

  const safeTrash = Array.isArray(raw.trash) ? pruneExpiredTrash(raw.trash) : [];

  return {
    ...INITIAL_STATE,
    ...raw,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    wallets: Array.isArray(raw.wallets)
      ? raw.wallets.map((w) => ({
          ...w,
          balanceMinor: Number.isFinite(w.balanceMinor) ? Math.trunc(w.balanceMinor) : 0,
        }))
      : INITIAL_STATE.wallets,
    transactions: Array.isArray(raw.transactions)
      ? raw.transactions.map((tx) => ({
          ...tx,
          amountMinor: Number.isFinite(tx.amountMinor) ? Math.max(0, Math.trunc(tx.amountMinor)) : 0,
        }))
      : INITIAL_STATE.transactions,
    categories: mergedCategories,
    trash: safeTrash,
    categoryBudgets: Array.isArray(raw.categoryBudgets)
      ? raw.categoryBudgets
      : INITIAL_STATE.categoryBudgets,
    savingsGoals: Array.isArray(raw.savingsGoals) ? raw.savingsGoals : INITIAL_STATE.savingsGoals,
    lendBorrow: Array.isArray(raw.lendBorrow) ? raw.lendBorrow : INITIAL_STATE.lendBorrow,
    favorites:
      Array.isArray(raw.favorites) && raw.favorites.length > 0
        ? raw.favorites
        : INITIAL_STATE.favorites,
  };
}

function loadInitialState(): PersistedAppState {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    return migratePersistedState(parsed);
  } catch {
    return INITIAL_STATE;
  }
}

interface InternalStoreState {
  persisted: PersistedAppState;
  lastDeletedTransaction: Transaction | null;
}

type Action =
  | {
      type: 'COMPLETE_ONBOARDING';
      payload: {
        currencyCode: CurrencyCode;
        wallets: Wallet[];
        firstTransaction?: Omit<Transaction, 'id' | 'createdAt'>;
      };
    }
  | { type: 'SET_CURRENCY'; payload: CurrencyCode }
  | { type: 'TOGGLE_HIDE_AMOUNTS' }
  | { type: 'TOGGLE_REMINDERS' }
  | { type: 'ADD_TRANSACTION'; payload: Omit<Transaction, 'id' | 'createdAt'> & { createdAt?: string } }
  | { type: 'UPDATE_TRANSACTION'; payload: Transaction }
  | { type: 'DUPLICATE_TRANSACTION'; payload: string }
  | { type: 'DELETE_TRANSACTION'; payload: string }
  | { type: 'UNDO_DELETE_TRANSACTION' }
  | { type: 'CLEAR_UNDO' }
  | { type: 'RESTORE_FROM_TRASH'; payload: string }
  | { type: 'PURGE_FROM_TRASH'; payload: string }
  | { type: 'EMPTY_TRASH' }
  | { type: 'ADD_WALLET'; payload: Omit<Wallet, 'id'> }
  | { type: 'UPDATE_WALLET'; payload: Wallet }
  | { type: 'UPDATE_WALLET_BALANCE'; payload: { id: string; balanceMinor: number } }
  | { type: 'ADD_CATEGORY'; payload: Omit<CategoryMeta, 'id'> }
  | { type: 'MOVE_CATEGORY'; payload: { id: CategoryId; direction: 'up' | 'down' } }
  | { type: 'MERGE_CATEGORIES'; payload: { sourceId: CategoryId; targetId: CategoryId } }
  | { type: 'ADD_FAVORITE'; payload: Omit<QuickFavorite, 'id'> }
  | { type: 'REMOVE_FAVORITE'; payload: string }
  | { type: 'SET_MONTHLY_BUDGET'; payload: number }
  | { type: 'SET_CATEGORY_BUDGET'; payload: CategoryBudget }
  | { type: 'ADD_SAVINGS_GOAL'; payload: Omit<SavingsGoal, 'id'> }
  | { type: 'CONTRIBUTE_SAVINGS_GOAL'; payload: { id: string; amountMinor: number } }
  | { type: 'ADD_LEND_BORROW'; payload: Omit<LendBorrowEntry, 'id' | 'createdAt' | 'settled'> }
  | { type: 'TOGGLE_LEND_BORROW_SETTLED'; payload: string }
  | { type: 'RESET_ALL_DATA' };

/**
 * Double-entry balance application:
 * - income: credits walletId (+amount)
 * - expense: debits walletId (-amount)
 * - transfer: debits walletId (-amount) and credits destinationWalletId (+amount)
 */
function applyTransactionToWallets(
  wallets: Wallet[],
  tx: Pick<Transaction, 'walletId' | 'destinationWalletId' | 'type' | 'amountMinor'>,
  multiplier: 1 | -1
): Wallet[] {
  const safeAmt = Math.max(0, Math.trunc(tx.amountMinor));

  if (tx.type === 'transfer') {
    if (!tx.destinationWalletId || tx.destinationWalletId === tx.walletId) {
      return wallets;
    }
    return wallets.map((w) => {
      if (w.id === tx.walletId) {
        return { ...w, balanceMinor: w.balanceMinor - safeAmt * multiplier };
      }
      if (w.id === tx.destinationWalletId) {
        return { ...w, balanceMinor: w.balanceMinor + safeAmt * multiplier };
      }
      return w;
    });
  }

  const delta = (tx.type === 'income' ? safeAmt : -safeAmt) * multiplier;
  return wallets.map((w) =>
    w.id === tx.walletId ? { ...w, balanceMinor: w.balanceMinor + delta } : w
  );
}

function sortTransactionsDesc(list: Transaction[]): Transaction[] {
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function reducer(state: InternalStoreState, action: Action): InternalStoreState {
  const { persisted } = state;

  switch (action.type) {
    case 'COMPLETE_ONBOARDING': {
      const { currencyCode, wallets, firstTransaction } = action.payload;
      const safeWallets =
        wallets.length > 0
          ? wallets
          : [{ id: generateId('wal'), name: 'Cash', type: 'cash' as const, balanceMinor: 0 }];

      let nextWallets = safeWallets;
      let nextTransactions = persisted.transactions;

      if (firstTransaction && firstTransaction.amountMinor > 0) {
        const tx: Transaction = {
          ...firstTransaction,
          id: generateId('tx'),
          createdAt: new Date().toISOString(),
        };
        nextTransactions = [tx, ...nextTransactions];
        nextWallets = applyTransactionToWallets(nextWallets, tx, 1);
      }

      return {
        ...state,
        persisted: {
          ...persisted,
          hasCompletedOnboarding: true,
          currencyCode,
          wallets: nextWallets,
          transactions: nextTransactions,
        },
      };
    }

    case 'SET_CURRENCY':
      return {
        ...state,
        persisted: { ...persisted, currencyCode: action.payload },
      };

    case 'TOGGLE_HIDE_AMOUNTS':
      return {
        ...state,
        persisted: { ...persisted, hideAmounts: !persisted.hideAmounts },
      };

    case 'TOGGLE_REMINDERS':
      return {
        ...state,
        persisted: { ...persisted, remindersEnabled: !persisted.remindersEnabled },
      };

    case 'ADD_TRANSACTION': {
      const tx: Transaction = {
        ...action.payload,
        amountMinor: Math.max(0, Math.trunc(action.payload.amountMinor)),
        id: generateId('tx'),
        createdAt: action.payload.createdAt ?? new Date().toISOString(),
      };
      return {
        ...state,
        persisted: {
          ...persisted,
          transactions: sortTransactionsDesc([tx, ...persisted.transactions]),
          wallets: applyTransactionToWallets(persisted.wallets, tx, 1),
        },
      };
    }

    case 'UPDATE_TRANSACTION': {
      const existing = persisted.transactions.find((t) => t.id === action.payload.id);
      if (!existing) return state;

      const updated: Transaction = {
        ...action.payload,
        amountMinor: Math.max(0, Math.trunc(action.payload.amountMinor)),
      };

      const revertedWallets = applyTransactionToWallets(persisted.wallets, existing, -1);
      const nextWallets = applyTransactionToWallets(revertedWallets, updated, 1);

      return {
        ...state,
        persisted: {
          ...persisted,
          transactions: sortTransactionsDesc(
            persisted.transactions.map((t) => (t.id === updated.id ? updated : t))
          ),
          wallets: nextWallets,
        },
      };
    }

    case 'DUPLICATE_TRANSACTION': {
      const source = persisted.transactions.find((t) => t.id === action.payload);
      if (!source) return state;
      const clone: Transaction = {
        ...source,
        id: generateId('tx'),
        createdAt: new Date().toISOString(),
      };
      return {
        ...state,
        persisted: {
          ...persisted,
          transactions: sortTransactionsDesc([clone, ...persisted.transactions]),
          wallets: applyTransactionToWallets(persisted.wallets, clone, 1),
        },
      };
    }

    case 'DELETE_TRANSACTION': {
      const target = persisted.transactions.find((t) => t.id === action.payload);
      if (!target) return state;
      const trashed: TrashedTransaction = {
        transaction: target,
        deletedAt: new Date().toISOString(),
      };
      return {
        lastDeletedTransaction: target,
        persisted: {
          ...persisted,
          transactions: persisted.transactions.filter((t) => t.id !== action.payload),
          trash: pruneExpiredTrash([trashed, ...persisted.trash]),
          wallets: applyTransactionToWallets(persisted.wallets, target, -1),
        },
      };
    }

    case 'UNDO_DELETE_TRANSACTION': {
      const target = state.lastDeletedTransaction;
      if (!target) return state;
      return {
        lastDeletedTransaction: null,
        persisted: {
          ...persisted,
          transactions: sortTransactionsDesc([target, ...persisted.transactions]),
          trash: persisted.trash.filter((item) => item.transaction.id !== target.id),
          wallets: applyTransactionToWallets(persisted.wallets, target, 1),
        },
      };
    }

    case 'CLEAR_UNDO':
      return { ...state, lastDeletedTransaction: null };

    case 'RESTORE_FROM_TRASH': {
      const entry = persisted.trash.find((item) => item.transaction.id === action.payload);
      if (!entry) return state;
      return {
        ...state,
        persisted: {
          ...persisted,
          transactions: sortTransactionsDesc([entry.transaction, ...persisted.transactions]),
          trash: persisted.trash.filter((item) => item.transaction.id !== action.payload),
          wallets: applyTransactionToWallets(persisted.wallets, entry.transaction, 1),
        },
      };
    }

    case 'PURGE_FROM_TRASH':
      return {
        ...state,
        persisted: {
          ...persisted,
          trash: persisted.trash.filter((item) => item.transaction.id !== action.payload),
        },
      };

    case 'EMPTY_TRASH':
      return {
        ...state,
        persisted: { ...persisted, trash: [] },
      };

    case 'ADD_WALLET': {
      const wallet: Wallet = {
        ...action.payload,
        balanceMinor: Math.trunc(action.payload.balanceMinor),
        id: generateId('wal'),
      };
      return {
        ...state,
        persisted: {
          ...persisted,
          wallets: [...persisted.wallets, wallet],
        },
      };
    }

    case 'UPDATE_WALLET':
      return {
        ...state,
        persisted: {
          ...persisted,
          wallets: persisted.wallets.map((w) =>
            w.id === action.payload.id ? action.payload : w
          ),
        },
      };

    case 'UPDATE_WALLET_BALANCE':
      return {
        ...state,
        persisted: {
          ...persisted,
          wallets: persisted.wallets.map((w) =>
            w.id === action.payload.id
              ? { ...w, balanceMinor: Math.trunc(action.payload.balanceMinor) }
              : w
          ),
        },
      };

    case 'ADD_CATEGORY': {
      const nextCat: CategoryMeta = {
        ...action.payload,
        id: generateId('cat'),
        sortOrder: persisted.categories.length,
        isStarter: false,
      };
      return {
        ...state,
        persisted: {
          ...persisted,
          categories: [...persisted.categories, nextCat],
        },
      };
    }

    case 'MOVE_CATEGORY': {
      const idx = persisted.categories.findIndex((c) => c.id === action.payload.id);
      if (idx === -1) return state;
      const swapIdx = action.payload.direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= persisted.categories.length) return state;

      const copy = [...persisted.categories];
      const temp = copy[idx];
      copy[idx] = copy[swapIdx];
      copy[swapIdx] = temp;

      return {
        ...state,
        persisted: {
          ...persisted,
          categories: copy.map((c, order) => ({ ...c, sortOrder: order })),
        },
      };
    }

    case 'MERGE_CATEGORIES': {
      const { sourceId, targetId } = action.payload;
      if (sourceId === targetId) return state;

      const updatedTransactions = persisted.transactions.map((tx) => ({
        ...tx,
        categoryId: tx.categoryId === sourceId ? targetId : tx.categoryId,
        splits: tx.splits?.map((s) => ({
          ...s,
          categoryId: s.categoryId === sourceId ? targetId : s.categoryId,
        })),
      }));

      return {
        ...state,
        persisted: {
          ...persisted,
          transactions: updatedTransactions,
          categories: persisted.categories.filter((c) => c.id !== sourceId),
          categoryBudgets: persisted.categoryBudgets.filter((b) => b.categoryId !== sourceId),
        },
      };
    }

    case 'ADD_FAVORITE': {
      const fav: QuickFavorite = { ...action.payload, id: generateId('fav') };
      return {
        ...state,
        persisted: {
          ...persisted,
          favorites: [fav, ...persisted.favorites],
        },
      };
    }

    case 'REMOVE_FAVORITE':
      return {
        ...state,
        persisted: {
          ...persisted,
          favorites: persisted.favorites.filter((f) => f.id !== action.payload),
        },
      };

    case 'SET_MONTHLY_BUDGET':
      return {
        ...state,
        persisted: { ...persisted, monthlyBudgetMinor: Math.max(0, Math.trunc(action.payload)) },
      };

    case 'SET_CATEGORY_BUDGET': {
      const exists = persisted.categoryBudgets.some(
        (b) => b.categoryId === action.payload.categoryId
      );
      const nextBudgets = exists
        ? persisted.categoryBudgets.map((b) =>
            b.categoryId === action.payload.categoryId ? action.payload : b
          )
        : [...persisted.categoryBudgets, action.payload];
      return {
        ...state,
        persisted: { ...persisted, categoryBudgets: nextBudgets },
      };
    }

    case 'ADD_SAVINGS_GOAL': {
      const goal: SavingsGoal = { ...action.payload, id: generateId('goal') };
      return {
        ...state,
        persisted: {
          ...persisted,
          savingsGoals: [...persisted.savingsGoals, goal],
        },
      };
    }

    case 'CONTRIBUTE_SAVINGS_GOAL':
      return {
        ...state,
        persisted: {
          ...persisted,
          savingsGoals: persisted.savingsGoals.map((g) =>
            g.id === action.payload.id
              ? { ...g, savedMinor: g.savedMinor + Math.trunc(action.payload.amountMinor) }
              : g
          ),
        },
      };

    case 'ADD_LEND_BORROW': {
      const entry: LendBorrowEntry = {
        ...action.payload,
        id: generateId('lb'),
        settled: false,
        createdAt: new Date().toISOString(),
      };
      return {
        ...state,
        persisted: {
          ...persisted,
          lendBorrow: [entry, ...persisted.lendBorrow],
        },
      };
    }

    case 'TOGGLE_LEND_BORROW_SETTLED':
      return {
        ...state,
        persisted: {
          ...persisted,
          lendBorrow: persisted.lendBorrow.map((item) =>
            item.id === action.payload ? { ...item, settled: !item.settled } : item
          ),
        },
      };

    case 'RESET_ALL_DATA':
      return {
        lastDeletedTransaction: null,
        persisted: INITIAL_STATE,
      };

    default:
      return state;
  }
}

interface AppStoreContextValue {
  state: PersistedAppState;
  lastDeletedTransaction: Transaction | null;
  totalBalanceMinor: number;
  todaySpentMinor: number;
  monthSpentMinor: number;
  monthIncomeMinor: number;
  completeOnboarding: (payload: {
    currencyCode: CurrencyCode;
    wallets: Wallet[];
    firstTransaction?: Omit<Transaction, 'id' | 'createdAt'>;
  }) => void;
  setCurrency: (code: CurrencyCode) => void;
  toggleHideAmounts: () => void;
  toggleReminders: () => void;
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'> & { createdAt?: string }) => void;
  updateTransaction: (tx: Transaction) => void;
  duplicateTransaction: (id: string) => void;
  deleteTransaction: (id: string) => void;
  undoDeleteTransaction: () => void;
  clearUndo: () => void;
  restoreFromTrash: (id: string) => void;
  purgeFromTrash: (id: string) => void;
  emptyTrash: () => void;
  addWallet: (wallet: Omit<Wallet, 'id'>) => void;
  updateWallet: (wallet: Wallet) => void;
  updateWalletBalance: (id: string, balanceMinor: number) => void;
  addCategory: (cat: Omit<CategoryMeta, 'id'>) => void;
  moveCategory: (id: CategoryId, direction: 'up' | 'down') => void;
  mergeCategories: (sourceId: CategoryId, targetId: CategoryId) => void;
  addFavorite: (fav: Omit<QuickFavorite, 'id'>) => void;
  removeFavorite: (id: string) => void;
  setMonthlyBudget: (limitMinor: number) => void;
  setCategoryBudget: (categoryId: CategoryId, limitMinor: number) => void;
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  contributeSavingsGoal: (id: string, amountMinor: number) => void;
  addLendBorrow: (entry: Omit<LendBorrowEntry, 'id' | 'createdAt' | 'settled'>) => void;
  toggleLendBorrowSettled: (id: string) => void;
  resetAllData: () => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [internal, dispatch] = useReducer(reducer, undefined, () => ({
    persisted: loadInitialState(),
    lastDeletedTransaction: null,
  }));

  useEffect(() => {
    try {
      Storage.setItemSync(STORAGE_KEY, JSON.stringify(internal.persisted));
    } catch {
      // Ignore write errors in restricted environments
    }
  }, [internal.persisted]);

  // Auto-dismiss Undo toast after 5 seconds
  useEffect(() => {
    if (!internal.lastDeletedTransaction) return;
    const timer = setTimeout(() => {
      dispatch({ type: 'CLEAR_UNDO' });
    }, 5000);
    return () => clearTimeout(timer);
  }, [internal.lastDeletedTransaction]);

  const { persisted } = internal;

  const totalBalanceMinor = useMemo(
    () =>
      persisted.wallets.reduce((sum, w) => {
        // Liabilities/loans reduce net stash if stored as positive debt or negative balance
        if (w.type === 'loan' && w.balanceMinor > 0) {
          return sum - w.balanceMinor;
        }
        return sum + w.balanceMinor;
      }, 0),
    [persisted.wallets]
  );

  // Transfers never inflate Expense or Income totals
  const { todaySpentMinor, monthSpentMinor, monthIncomeMinor } = useMemo(() => {
    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = now.getMonth();
    const todayD = now.getDate();

    let todayExp = 0;
    let monthExp = 0;
    let monthInc = 0;

    for (const tx of persisted.transactions) {
      if (tx.type === 'transfer') continue;
      const d = new Date(tx.createdAt);
      const isSameMonth = d.getFullYear() === todayY && d.getMonth() === todayM;
      const isToday = isSameMonth && d.getDate() === todayD;

      if (tx.type === 'expense') {
        if (isToday) todayExp += tx.amountMinor;
        if (isSameMonth) monthExp += tx.amountMinor;
      } else if (tx.type === 'income' && isSameMonth) {
        monthInc += tx.amountMinor;
      }
    }

    return {
      todaySpentMinor: todayExp,
      monthSpentMinor: monthExp,
      monthIncomeMinor: monthInc,
    };
  }, [persisted.transactions]);

  const completeOnboarding = useCallback(
    (payload: {
      currencyCode: CurrencyCode;
      wallets: Wallet[];
      firstTransaction?: Omit<Transaction, 'id' | 'createdAt'>;
    }) => dispatch({ type: 'COMPLETE_ONBOARDING', payload }),
    []
  );

  const setCurrency = useCallback(
    (code: CurrencyCode) => dispatch({ type: 'SET_CURRENCY', payload: code }),
    []
  );

  const toggleHideAmounts = useCallback(() => dispatch({ type: 'TOGGLE_HIDE_AMOUNTS' }), []);
  const toggleReminders = useCallback(() => dispatch({ type: 'TOGGLE_REMINDERS' }), []);

  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id' | 'createdAt'> & { createdAt?: string }) =>
      dispatch({ type: 'ADD_TRANSACTION', payload: tx }),
    []
  );

  const updateTransaction = useCallback(
    (tx: Transaction) => dispatch({ type: 'UPDATE_TRANSACTION', payload: tx }),
    []
  );

  const duplicateTransaction = useCallback(
    (id: string) => dispatch({ type: 'DUPLICATE_TRANSACTION', payload: id }),
    []
  );

  const deleteTransaction = useCallback(
    (id: string) => dispatch({ type: 'DELETE_TRANSACTION', payload: id }),
    []
  );

  const undoDeleteTransaction = useCallback(
    () => dispatch({ type: 'UNDO_DELETE_TRANSACTION' }),
    []
  );

  const clearUndo = useCallback(() => dispatch({ type: 'CLEAR_UNDO' }), []);

  const restoreFromTrash = useCallback(
    (id: string) => dispatch({ type: 'RESTORE_FROM_TRASH', payload: id }),
    []
  );

  const purgeFromTrash = useCallback(
    (id: string) => dispatch({ type: 'PURGE_FROM_TRASH', payload: id }),
    []
  );

  const emptyTrash = useCallback(() => dispatch({ type: 'EMPTY_TRASH' }), []);

  const addWallet = useCallback(
    (wallet: Omit<Wallet, 'id'>) => dispatch({ type: 'ADD_WALLET', payload: wallet }),
    []
  );

  const updateWallet = useCallback(
    (wallet: Wallet) => dispatch({ type: 'UPDATE_WALLET', payload: wallet }),
    []
  );

  const updateWalletBalance = useCallback(
    (id: string, balanceMinor: number) =>
      dispatch({ type: 'UPDATE_WALLET_BALANCE', payload: { id, balanceMinor } }),
    []
  );

  const addCategory = useCallback(
    (cat: Omit<CategoryMeta, 'id'>) => dispatch({ type: 'ADD_CATEGORY', payload: cat }),
    []
  );

  const moveCategory = useCallback(
    (id: CategoryId, direction: 'up' | 'down') =>
      dispatch({ type: 'MOVE_CATEGORY', payload: { id, direction } }),
    []
  );

  const mergeCategories = useCallback(
    (sourceId: CategoryId, targetId: CategoryId) =>
      dispatch({ type: 'MERGE_CATEGORIES', payload: { sourceId, targetId } }),
    []
  );

  const addFavorite = useCallback(
    (fav: Omit<QuickFavorite, 'id'>) => dispatch({ type: 'ADD_FAVORITE', payload: fav }),
    []
  );

  const removeFavorite = useCallback(
    (id: string) => dispatch({ type: 'REMOVE_FAVORITE', payload: id }),
    []
  );

  const setMonthlyBudget = useCallback(
    (limitMinor: number) => dispatch({ type: 'SET_MONTHLY_BUDGET', payload: limitMinor }),
    []
  );

  const setCategoryBudget = useCallback(
    (categoryId: CategoryId, limitMinor: number) =>
      dispatch({ type: 'SET_CATEGORY_BUDGET', payload: { categoryId, limitMinor } }),
    []
  );

  const addSavingsGoal = useCallback(
    (goal: Omit<SavingsGoal, 'id'>) => dispatch({ type: 'ADD_SAVINGS_GOAL', payload: goal }),
    []
  );

  const contributeSavingsGoal = useCallback(
    (id: string, amountMinor: number) =>
      dispatch({ type: 'CONTRIBUTE_SAVINGS_GOAL', payload: { id, amountMinor } }),
    []
  );

  const addLendBorrow = useCallback(
    (entry: Omit<LendBorrowEntry, 'id' | 'createdAt' | 'settled'>) =>
      dispatch({ type: 'ADD_LEND_BORROW', payload: entry }),
    []
  );

  const toggleLendBorrowSettled = useCallback(
    (id: string) => dispatch({ type: 'TOGGLE_LEND_BORROW_SETTLED', payload: id }),
    []
  );

  const resetAllData = useCallback(() => dispatch({ type: 'RESET_ALL_DATA' }), []);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      state: persisted,
      lastDeletedTransaction: internal.lastDeletedTransaction,
      totalBalanceMinor,
      todaySpentMinor,
      monthSpentMinor,
      monthIncomeMinor,
      completeOnboarding,
      setCurrency,
      toggleHideAmounts,
      toggleReminders,
      addTransaction,
      updateTransaction,
      duplicateTransaction,
      deleteTransaction,
      undoDeleteTransaction,
      clearUndo,
      restoreFromTrash,
      purgeFromTrash,
      emptyTrash,
      addWallet,
      updateWallet,
      updateWalletBalance,
      addCategory,
      moveCategory,
      mergeCategories,
      addFavorite,
      removeFavorite,
      setMonthlyBudget,
      setCategoryBudget,
      addSavingsGoal,
      contributeSavingsGoal,
      addLendBorrow,
      toggleLendBorrowSettled,
      resetAllData,
    }),
    [
      persisted,
      internal.lastDeletedTransaction,
      totalBalanceMinor,
      todaySpentMinor,
      monthSpentMinor,
      monthIncomeMinor,
      completeOnboarding,
      setCurrency,
      toggleHideAmounts,
      toggleReminders,
      addTransaction,
      updateTransaction,
      duplicateTransaction,
      deleteTransaction,
      undoDeleteTransaction,
      clearUndo,
      restoreFromTrash,
      purgeFromTrash,
      emptyTrash,
      addWallet,
      updateWallet,
      updateWalletBalance,
      addCategory,
      moveCategory,
      mergeCategories,
      addFavorite,
      removeFavorite,
      setMonthlyBudget,
      setCategoryBudget,
      addSavingsGoal,
      contributeSavingsGoal,
      addLendBorrow,
      toggleLendBorrowSettled,
      resetAllData,
    ]
  );

  return <AppStoreContext value={value}>{children}</AppStoreContext>;
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
