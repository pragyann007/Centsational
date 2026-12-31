import Storage from 'expo-sqlite/kv-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';

import { DEFAULT_FAVORITES } from '@/constants/categories';
import type {
  CategoryBudget,
  CategoryId,
  CurrencyCode,
  LendBorrowEntry,
  PersistedAppState,
  SavingsGoal,
  Transaction,
  Wallet,
} from '@/types/finance';

const STORAGE_KEY = 'centsational_state_v1';

const INITIAL_STATE: PersistedAppState = {
  hasCompletedOnboarding: false,
  currencyCode: 'NPR',
  wallets: [],
  transactions: [],
  monthlyBudgetMinor: 3000000, // 30,000.00 default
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

function loadInitialState(): PersistedAppState {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      wallets: Array.isArray(parsed.wallets) ? parsed.wallets : INITIAL_STATE.wallets,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : INITIAL_STATE.transactions,
      categoryBudgets: Array.isArray(parsed.categoryBudgets)
        ? parsed.categoryBudgets
        : INITIAL_STATE.categoryBudgets,
      savingsGoals: Array.isArray(parsed.savingsGoals) ? parsed.savingsGoals : INITIAL_STATE.savingsGoals,
      lendBorrow: Array.isArray(parsed.lendBorrow) ? parsed.lendBorrow : INITIAL_STATE.lendBorrow,
      favorites:
        Array.isArray(parsed.favorites) && parsed.favorites.length > 0
          ? parsed.favorites
          : INITIAL_STATE.favorites,
    };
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
  | { type: 'DELETE_TRANSACTION'; payload: string }
  | { type: 'UNDO_DELETE_TRANSACTION' }
  | { type: 'CLEAR_UNDO' }
  | { type: 'ADD_WALLET'; payload: Omit<Wallet, 'id'> }
  | { type: 'UPDATE_WALLET_BALANCE'; payload: { id: string; balanceMinor: number } }
  | { type: 'SET_MONTHLY_BUDGET'; payload: number }
  | { type: 'SET_CATEGORY_BUDGET'; payload: CategoryBudget }
  | { type: 'ADD_SAVINGS_GOAL'; payload: Omit<SavingsGoal, 'id'> }
  | { type: 'CONTRIBUTE_SAVINGS_GOAL'; payload: { id: string; amountMinor: number } }
  | { type: 'ADD_LEND_BORROW'; payload: Omit<LendBorrowEntry, 'id' | 'createdAt' | 'settled'> }
  | { type: 'TOGGLE_LEND_BORROW_SETTLED'; payload: string }
  | { type: 'RESET_ALL_DATA' };

function applyTransactionToWallets(
  wallets: Wallet[],
  tx: Pick<Transaction, 'walletId' | 'type' | 'amountMinor'>,
  multiplier: 1 | -1
): Wallet[] {
  const delta = (tx.type === 'income' ? tx.amountMinor : -tx.amountMinor) * multiplier;
  return wallets.map((w) =>
    w.id === tx.walletId ? { ...w, balanceMinor: w.balanceMinor + delta } : w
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
        id: generateId('tx'),
        createdAt: action.payload.createdAt ?? new Date().toISOString(),
      };
      return {
        ...state,
        persisted: {
          ...persisted,
          transactions: [tx, ...persisted.transactions],
          wallets: applyTransactionToWallets(persisted.wallets, tx, 1),
        },
      };
    }

    case 'UPDATE_TRANSACTION': {
      const existing = persisted.transactions.find((t) => t.id === action.payload.id);
      if (!existing) return state;

      // Revert old tx from wallets, apply new tx
      const revertedWallets = applyTransactionToWallets(persisted.wallets, existing, -1);
      const nextWallets = applyTransactionToWallets(revertedWallets, action.payload, 1);

      return {
        ...state,
        persisted: {
          ...persisted,
          transactions: persisted.transactions.map((t) =>
            t.id === action.payload.id ? action.payload : t
          ),
          wallets: nextWallets,
        },
      };
    }

    case 'DELETE_TRANSACTION': {
      const target = persisted.transactions.find((t) => t.id === action.payload);
      if (!target) return state;
      return {
        lastDeletedTransaction: target,
        persisted: {
          ...persisted,
          transactions: persisted.transactions.filter((t) => t.id !== action.payload),
          wallets: applyTransactionToWallets(persisted.wallets, target, -1),
        },
      };
    }

    case 'UNDO_DELETE_TRANSACTION': {
      const target = state.lastDeletedTransaction;
      if (!target) return state;
      const restored = [target, ...persisted.transactions].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      return {
        lastDeletedTransaction: null,
        persisted: {
          ...persisted,
          transactions: restored,
          wallets: applyTransactionToWallets(persisted.wallets, target, 1),
        },
      };
    }

    case 'CLEAR_UNDO':
      return { ...state, lastDeletedTransaction: null };

    case 'ADD_WALLET': {
      const wallet: Wallet = { ...action.payload, id: generateId('wal') };
      return {
        ...state,
        persisted: {
          ...persisted,
          wallets: [...persisted.wallets, wallet],
        },
      };
    }

    case 'UPDATE_WALLET_BALANCE':
      return {
        ...state,
        persisted: {
          ...persisted,
          wallets: persisted.wallets.map((w) =>
            w.id === action.payload.id ? { ...w, balanceMinor: action.payload.balanceMinor } : w
          ),
        },
      };

    case 'SET_MONTHLY_BUDGET':
      return {
        ...state,
        persisted: { ...persisted, monthlyBudgetMinor: Math.max(0, action.payload) },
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
              ? { ...g, savedMinor: g.savedMinor + action.payload.amountMinor }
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
  deleteTransaction: (id: string) => void;
  undoDeleteTransaction: () => void;
  clearUndo: () => void;
  addWallet: (wallet: Omit<Wallet, 'id'>) => void;
  updateWalletBalance: (id: string, balanceMinor: number) => void;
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

  const { persisted } = internal;

  const totalBalanceMinor = useMemo(
    () => persisted.wallets.reduce((sum, w) => sum + w.balanceMinor, 0),
    [persisted.wallets]
  );

  const { todaySpentMinor, monthSpentMinor, monthIncomeMinor } = useMemo(() => {
    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = now.getMonth();
    const todayD = now.getDate();

    let todayExp = 0;
    let monthExp = 0;
    let monthInc = 0;

    for (const tx of persisted.transactions) {
      const d = new Date(tx.createdAt);
      const isSameMonth = d.getFullYear() === todayY && d.getMonth() === todayM;
      const isToday = isSameMonth && d.getDate() === todayD;

      if (tx.type === 'expense') {
        if (isToday) todayExp += tx.amountMinor;
        if (isSameMonth) monthExp += tx.amountMinor;
      } else if (isSameMonth) {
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

  const deleteTransaction = useCallback(
    (id: string) => dispatch({ type: 'DELETE_TRANSACTION', payload: id }),
    []
  );

  const undoDeleteTransaction = useCallback(
    () => dispatch({ type: 'UNDO_DELETE_TRANSACTION' }),
    []
  );

  const clearUndo = useCallback(() => dispatch({ type: 'CLEAR_UNDO' }), []);

  const addWallet = useCallback(
    (wallet: Omit<Wallet, 'id'>) => dispatch({ type: 'ADD_WALLET', payload: wallet }),
    []
  );

  const updateWalletBalance = useCallback(
    (id: string, balanceMinor: number) =>
      dispatch({ type: 'UPDATE_WALLET_BALANCE', payload: { id, balanceMinor } }),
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
      deleteTransaction,
      undoDeleteTransaction,
      clearUndo,
      addWallet,
      updateWalletBalance,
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
      deleteTransaction,
      undoDeleteTransaction,
      clearUndo,
      addWallet,
      updateWalletBalance,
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
