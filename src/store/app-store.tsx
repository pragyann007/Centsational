import Storage from 'expo-sqlite/kv-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { AppState } from 'react-native';

import { DEFAULT_FAVORITES, STARTER_CATEGORIES } from '@/constants/categories';
import { deleteReceiptFile, pruneOrphanedReceipts } from '@/utils/receipts';
import { syncSmartDailyReminder } from '@/utils/reminders';
import type {
  CategoryBudget,
  CategoryId,
  CategoryMeta,
  CurrencyCode,
  LendBorrowEntry,
  PersistedAppState,
  QuickFavorite,
  RecurringCadence,
  RecurringRule,
  SavingsGoal,
  ThemeMode,
  Transaction,
  TrashedTransaction,
  Wallet,
} from '@/types/finance';

const STORAGE_KEY = 'centsational_state_v1';
const CURRENT_SCHEMA_VERSION = 3;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function toLocalDateKey(date: Date = new Date()): string {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const y = safeDate.getFullYear();
  const m = String(safeDate.getMonth() + 1).padStart(2, '0');
  const d = String(safeDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const INITIAL_STATE: PersistedAppState = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  hasCompletedOnboarding: false,
  hasSeenAppTour: false,
  themeMode: 'dark',
  currencyCode: 'NPR',
  wallets: [],
  transactions: [],
  categories: STARTER_CATEGORIES,
  trash: [],
  monthlyBudgetMinor: 3000000,
  monthlyRolloverEnabled: false,
  categoryBudgets: [
    { categoryId: 'coffee', limitMinor: 300000, period: 'monthly', rolloverEnabled: false },
    { categoryId: 'lunch', limitMinor: 800000, period: 'monthly', rolloverEnabled: false },
    { categoryId: 'bus', limitMinor: 250000, period: 'monthly', rolloverEnabled: false },
    { categoryId: 'fun', limitMinor: 500000, period: 'monthly', rolloverEnabled: false },
  ],
  savingsGoals: [
    { id: 'goal-1', title: 'Emergency Stash', targetMinor: 5000000, savedMinor: 1250000 },
    { id: 'goal-2', title: 'Weekend Escape', targetMinor: 1500000, savedMinor: 450000 },
  ],
  lendBorrow: [],
  recurringRules: [],
  habits: {
    noSpendDates: [],
    forgivenDates: [],
  },
  favorites: DEFAULT_FAVORITES,
  hideAmounts: false,
  remindersEnabled: true,
  reminderHour: 20,
  reminderMinute: 30,
};

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function pruneExpiredTrash(trash: TrashedTransaction[]): TrashedTransaction[] {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  return trash.filter((item) => new Date(item.deletedAt).getTime() >= cutoff);
}

function advanceDateByCadence(isoDate: string, cadence: RecurringCadence): string {
  const parts = isoDate.split('-').map((n) => parseInt(n, 10));
  const d =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();

  if (cadence === 'weekly') {
    d.setDate(d.getDate() + 7);
  } else if (cadence === 'monthly') {
    d.setMonth(d.getMonth() + 1);
  } else {
    d.setFullYear(d.getFullYear() + 1);
  }
  return toLocalDateKey(d);
}

function migratePersistedState(raw: Partial<PersistedAppState>): PersistedAppState {
  // Merge existing custom categories with the expanded Phase 3 starter catalog
  const existingCats = Array.isArray(raw.categories) ? raw.categories : [];
  const customCats = existingCats.filter(
    (c) => !c.isStarter && !STARTER_CATEGORIES.some((s) => s.id === c.id)
  );
  const mergedCategories: CategoryMeta[] = [
    ...STARTER_CATEGORIES,
    ...customCats.map((c, idx) => ({
      ...c,
      group: c.group || 'Custom',
      sortOrder: STARTER_CATEGORIES.length + idx,
    })),
  ];

  const safeTrash = Array.isArray(raw.trash) ? pruneExpiredTrash(raw.trash) : [];

  const safeLendBorrow: LendBorrowEntry[] = Array.isArray(raw.lendBorrow)
    ? raw.lendBorrow.map((entry) => ({
        ...entry,
        amountMinor: Number.isFinite(entry.amountMinor) ? Math.max(0, Math.trunc(entry.amountMinor)) : 0,
        paidMinor: Number.isFinite(entry.paidMinor)
          ? Math.max(0, Math.trunc(entry.paidMinor))
          : entry.settled
          ? Math.max(0, Math.trunc(entry.amountMinor))
          : 0,
      }))
    : [];

  return {
    ...INITIAL_STATE,
    ...raw,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    hasSeenAppTour: Boolean(raw.hasSeenAppTour),
    themeMode: raw.themeMode === 'light' ? 'light' : 'dark',
    wallets: Array.isArray(raw.wallets)
      ? raw.wallets
          .filter((w): w is Wallet => Boolean(w && typeof w === 'object' && typeof w.id === 'string'))
          .map((w) => ({
            ...w,
            balanceMinor: Number.isFinite(w.balanceMinor) ? Math.trunc(w.balanceMinor) : 0,
          }))
      : INITIAL_STATE.wallets,
    transactions: Array.isArray(raw.transactions)
      ? raw.transactions
          .filter((tx): tx is Transaction => Boolean(tx && typeof tx === 'object' && typeof tx.id === 'string'))
          .map((tx) => ({
            ...tx,
            amountMinor: Number.isFinite(tx.amountMinor) ? Math.max(0, Math.trunc(tx.amountMinor)) : 0,
          }))
      : INITIAL_STATE.transactions,
    categories: mergedCategories,
    trash: safeTrash,
    monthlyRolloverEnabled: Boolean(raw.monthlyRolloverEnabled),
    categoryBudgets: Array.isArray(raw.categoryBudgets)
      ? raw.categoryBudgets.map((b) => ({
          ...b,
          period: b.period ?? 'monthly',
          rolloverEnabled: Boolean(b.rolloverEnabled),
        }))
      : INITIAL_STATE.categoryBudgets,
    savingsGoals: Array.isArray(raw.savingsGoals) ? raw.savingsGoals : INITIAL_STATE.savingsGoals,
    lendBorrow: safeLendBorrow,
    recurringRules: Array.isArray(raw.recurringRules) ? raw.recurringRules : [],
    habits: raw.habits
      ? {
          noSpendDates: Array.isArray(raw.habits.noSpendDates) ? raw.habits.noSpendDates : [],
          forgivenDates: Array.isArray(raw.habits.forgivenDates) ? raw.habits.forgivenDates : [],
        }
      : INITIAL_STATE.habits,
    favorites:
      Array.isArray(raw.favorites) && raw.favorites.length > 0
        ? raw.favorites
        : INITIAL_STATE.favorites,
    reminderHour:
      typeof raw.reminderHour === 'number' && Number.isFinite(raw.reminderHour)
        ? Math.min(23, Math.max(0, Math.trunc(raw.reminderHour)))
        : 20,
    reminderMinute:
      typeof raw.reminderMinute === 'number' && Number.isFinite(raw.reminderMinute)
        ? Math.min(59, Math.max(0, Math.trunc(raw.reminderMinute)))
        : 30,
  };
}

function loadInitialState(): PersistedAppState {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return INITIAL_STATE;
    }
    return migratePersistedState(parsed as Partial<PersistedAppState>);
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
  | { type: 'SET_THEME_MODE'; payload: ThemeMode }
  | { type: 'TOGGLE_THEME_MODE' }
  | { type: 'TOGGLE_HIDE_AMOUNTS' }
  | { type: 'TOGGLE_REMINDERS' }
  | { type: 'SET_REMINDER_TIME'; payload: { hour: number; minute: number } }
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
  | { type: 'UPDATE_CATEGORY'; payload: CategoryMeta }
  | { type: 'MOVE_CATEGORY'; payload: { id: CategoryId; direction: 'up' | 'down' } }
  | { type: 'MERGE_CATEGORIES'; payload: { sourceId: CategoryId; targetId: CategoryId } }
  | { type: 'ADD_FAVORITE'; payload: Omit<QuickFavorite, 'id'> }
  | { type: 'REMOVE_FAVORITE'; payload: string }
  | { type: 'SET_MONTHLY_BUDGET'; payload: { limitMinor: number; rolloverEnabled?: boolean } }
  | { type: 'SET_CATEGORY_BUDGET'; payload: CategoryBudget }
  | { type: 'DELETE_CATEGORY_BUDGET'; payload: CategoryId }
  | { type: 'ADD_SAVINGS_GOAL'; payload: Omit<SavingsGoal, 'id'> }
  | { type: 'CONTRIBUTE_SAVINGS_GOAL'; payload: { id: string; amountMinor: number } }
  | {
      type: 'ADD_LEND_BORROW';
      payload: Omit<LendBorrowEntry, 'id' | 'createdAt' | 'settled' | 'paidMinor'>;
    }
  | { type: 'RECORD_DEBT_REPAYMENT'; payload: { id: string; amountMinor: number } }
  | { type: 'TOGGLE_LEND_BORROW_SETTLED'; payload: string }
  | { type: 'ADD_RECURRING_RULE'; payload: Omit<RecurringRule, 'id'> }
  | { type: 'MARK_RECURRING_PAID'; payload: string }
  | { type: 'DELETE_RECURRING_RULE'; payload: string }
  | { type: 'TOGGLE_NO_SPEND_DAY'; payload: string }
  | { type: 'FORGIVE_STREAK_DAY'; payload: string }
  | { type: 'MARK_APP_TOUR_SEEN' }
  | { type: 'RESET_ALL_DATA' };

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

    case 'SET_THEME_MODE':
      return {
        ...state,
        persisted: { ...persisted, themeMode: action.payload },
      };

    case 'TOGGLE_THEME_MODE':
      return {
        ...state,
        persisted: {
          ...persisted,
          themeMode: persisted.themeMode === 'light' ? 'dark' : 'light',
        },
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

    case 'SET_REMINDER_TIME':
      return {
        ...state,
        persisted: {
          ...persisted,
          reminderHour: Math.min(23, Math.max(0, Math.trunc(action.payload.hour))),
          reminderMinute: Math.min(59, Math.max(0, Math.trunc(action.payload.minute))),
        },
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
      const stillInTrash = persisted.trash.some((item) => item.transaction.id === target.id);
      const alreadyActive = persisted.transactions.some((t) => t.id === target.id);
      if (!stillInTrash || alreadyActive) {
        return { ...state, lastDeletedTransaction: null };
      }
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
      const alreadyActive = persisted.transactions.some((t) => t.id === action.payload);
      return {
        lastDeletedTransaction:
          state.lastDeletedTransaction?.id === action.payload
            ? null
            : state.lastDeletedTransaction,
        persisted: {
          ...persisted,
          transactions: alreadyActive
            ? persisted.transactions
            : sortTransactionsDesc([entry.transaction, ...persisted.transactions]),
          trash: persisted.trash.filter((item) => item.transaction.id !== action.payload),
          wallets: alreadyActive
            ? persisted.wallets
            : applyTransactionToWallets(persisted.wallets, entry.transaction, 1),
        },
      };
    }

    case 'PURGE_FROM_TRASH': {
      const target = persisted.trash.find((item) => item.transaction.id === action.payload);
      if (target?.transaction.receiptUri) {
        deleteReceiptFile(target.transaction.receiptUri);
      }
      return {
        lastDeletedTransaction:
          state.lastDeletedTransaction?.id === action.payload
            ? null
            : state.lastDeletedTransaction,
        persisted: {
          ...persisted,
          trash: persisted.trash.filter((item) => item.transaction.id !== action.payload),
        },
      };
    }

    case 'EMPTY_TRASH': {
      for (const item of persisted.trash) {
        if (item.transaction.receiptUri) {
          deleteReceiptFile(item.transaction.receiptUri);
        }
      }
      return {
        lastDeletedTransaction: null,
        persisted: { ...persisted, trash: [] },
      };
    }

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

    case 'UPDATE_CATEGORY':
      return {
        ...state,
        persisted: {
          ...persisted,
          categories: persisted.categories.map((c) =>
            c.id === action.payload.id ? action.payload : c
          ),
        },
      };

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
        persisted: {
          ...persisted,
          monthlyBudgetMinor: Math.max(0, Math.trunc(action.payload.limitMinor)),
          monthlyRolloverEnabled:
            action.payload.rolloverEnabled !== undefined
              ? action.payload.rolloverEnabled
              : persisted.monthlyRolloverEnabled,
        },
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

    case 'DELETE_CATEGORY_BUDGET':
      return {
        ...state,
        persisted: {
          ...persisted,
          categoryBudgets: persisted.categoryBudgets.filter(
            (b) => b.categoryId !== action.payload
          ),
        },
      };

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
        amountMinor: Math.max(0, Math.trunc(action.payload.amountMinor)),
        paidMinor: 0,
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

    case 'RECORD_DEBT_REPAYMENT': {
      const safeAdd = Math.max(0, Math.trunc(action.payload.amountMinor));
      return {
        ...state,
        persisted: {
          ...persisted,
          lendBorrow: persisted.lendBorrow.map((item) => {
            if (item.id !== action.payload.id) return item;
            const nextPaid = Math.min(item.amountMinor, item.paidMinor + safeAdd);
            return {
              ...item,
              paidMinor: nextPaid,
              settled: nextPaid >= item.amountMinor,
            };
          }),
        },
      };
    }

    case 'TOGGLE_LEND_BORROW_SETTLED':
      return {
        ...state,
        persisted: {
          ...persisted,
          lendBorrow: persisted.lendBorrow.map((item) => {
            if (item.id !== action.payload) return item;
            const nextSettled = !item.settled;
            return {
              ...item,
              settled: nextSettled,
              paidMinor: nextSettled ? item.amountMinor : 0,
            };
          }),
        },
      };

    case 'ADD_RECURRING_RULE': {
      const rule: RecurringRule = {
        ...action.payload,
        amountMinor: Math.max(0, Math.trunc(action.payload.amountMinor)),
        id: generateId('rec'),
      };
      return {
        ...state,
        persisted: {
          ...persisted,
          recurringRules: [rule, ...persisted.recurringRules],
        },
      };
    }

    case 'MARK_RECURRING_PAID': {
      const rule = persisted.recurringRules.find((r) => r.id === action.payload);
      if (!rule) return state;

      const tx: Transaction = {
        id: generateId('tx'),
        type: rule.type,
        amountMinor: rule.amountMinor,
        categoryId: rule.categoryId,
        walletId: rule.walletId,
        note: rule.title,
        createdAt: new Date().toISOString(),
      };

      const nextRules = persisted.recurringRules.map((r) =>
        r.id === rule.id
          ? { ...r, nextDueDate: advanceDateByCadence(r.nextDueDate, r.cadence) }
          : r
      );

      return {
        ...state,
        persisted: {
          ...persisted,
          transactions: sortTransactionsDesc([tx, ...persisted.transactions]),
          wallets: applyTransactionToWallets(persisted.wallets, tx, 1),
          recurringRules: nextRules,
        },
      };
    }

    case 'DELETE_RECURRING_RULE':
      return {
        ...state,
        persisted: {
          ...persisted,
          recurringRules: persisted.recurringRules.filter((r) => r.id !== action.payload),
        },
      };

    case 'TOGGLE_NO_SPEND_DAY': {
      const dateKey = action.payload;
      const exists = persisted.habits.noSpendDates.includes(dateKey);
      const nextDates = exists
        ? persisted.habits.noSpendDates.filter((d) => d !== dateKey)
        : [...persisted.habits.noSpendDates, dateKey];
      return {
        ...state,
        persisted: {
          ...persisted,
          habits: { ...persisted.habits, noSpendDates: nextDates },
        },
      };
    }

    case 'FORGIVE_STREAK_DAY': {
      const dateKey = action.payload;
      if (persisted.habits.forgivenDates.includes(dateKey)) return state;
      return {
        ...state,
        persisted: {
          ...persisted,
          habits: {
            ...persisted.habits,
            forgivenDates: [...persisted.habits.forgivenDates, dateKey],
          },
        },
      };
    }

    case 'MARK_APP_TOUR_SEEN':
      if (persisted.hasSeenAppTour) return state;
      return {
        ...state,
        persisted: {
          ...persisted,
          hasSeenAppTour: true,
        },
      };

    case 'RESET_ALL_DATA':
      for (const tx of persisted.transactions) {
        if (tx.receiptUri) deleteReceiptFile(tx.receiptUri);
      }
      for (const item of persisted.trash) {
        if (item.transaction.receiptUri) deleteReceiptFile(item.transaction.receiptUri);
      }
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
  streakCount: number;
  missedYesterdayKey: string | null;
  completeOnboarding: (payload: {
    currencyCode: CurrencyCode;
    wallets: Wallet[];
    firstTransaction?: Omit<Transaction, 'id' | 'createdAt'>;
  }) => void;
  setCurrency: (code: CurrencyCode) => void;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
  toggleHideAmounts: () => void;
  toggleReminders: () => void;
  setReminderTime: (hour: number, minute: number) => void;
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
  updateCategory: (cat: CategoryMeta) => void;
  moveCategory: (id: CategoryId, direction: 'up' | 'down') => void;
  mergeCategories: (sourceId: CategoryId, targetId: CategoryId) => void;
  addFavorite: (fav: Omit<QuickFavorite, 'id'>) => void;
  removeFavorite: (id: string) => void;
  setMonthlyBudget: (limitMinor: number, rolloverEnabled?: boolean) => void;
  setCategoryBudget: (budget: CategoryBudget) => void;
  deleteCategoryBudget: (categoryId: CategoryId) => void;
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  contributeSavingsGoal: (id: string, amountMinor: number) => void;
  addLendBorrow: (
    entry: Omit<LendBorrowEntry, 'id' | 'createdAt' | 'settled' | 'paidMinor'>
  ) => void;
  recordDebtRepayment: (id: string, amountMinor: number) => void;
  toggleLendBorrowSettled: (id: string) => void;
  addRecurringRule: (rule: Omit<RecurringRule, 'id'>) => void;
  markRecurringPaid: (id: string) => void;
  deleteRecurringRule: (id: string) => void;
  toggleNoSpendDay: (dateKey?: string) => void;
  forgiveStreakDay: (dateKey: string) => void;
  markAppTourSeen: () => void;
  resetAllData: () => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [internal, dispatch] = useReducer(reducer, undefined, () => ({
    persisted: loadInitialState(),
    lastDeletedTransaction: null,
  }));
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    try {
      const serialized = JSON.stringify(internal.persisted);
      writeChainRef.current = writeChainRef.current
        .then(() => Storage.setItemAsync(STORAGE_KEY, serialized))
        .catch(() => {});
    } catch {
      // Ignore write errors in restricted environments
    }
  }, [internal.persisted]);

  // Defer orphaned receipt cleanup past first paint so startup stays instant
  useEffect(() => {
    const timer = setTimeout(() => {
      const referenced = new Set<string>();
      for (const tx of internal.persisted.transactions) {
        if (tx.receiptUri) referenced.add(tx.receiptUri);
      }
      for (const item of internal.persisted.trash) {
        if (item.transaction.receiptUri) referenced.add(item.transaction.receiptUri);
      }
      pruneOrphanedReceipts(referenced);
    }, 1500);
    return () => clearTimeout(timer);
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todayKey = toLocalDateKey();
  const hasLoggedToday = useMemo(
    () =>
      internal.persisted.transactions.some(
        (tx) => toLocalDateKey(new Date(tx.createdAt)) === todayKey
      ),
    [internal.persisted.transactions, todayKey]
  );

  // Smart Daily Reminder: skips today automatically if the user already logged or re-opened on a new day
  useEffect(() => {
    const sync = () => {
      const currentKey = toLocalDateKey();
      const loggedToday = internal.persisted.transactions.some(
        (tx) => toLocalDateKey(new Date(tx.createdAt)) === currentKey
      );
      const noSpendToday = internal.persisted.habits.noSpendDates.includes(currentKey);
      syncSmartDailyReminder({
        enabled: internal.persisted.remindersEnabled,
        hasLoggedToday: loggedToday || noSpendToday,
        hour: internal.persisted.reminderHour,
        minute: internal.persisted.reminderMinute,
      }).catch(() => {});
    };

    const timer = setTimeout(sync, 600);
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        sync();
      }
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [
    internal.persisted.habits.noSpendDates,
    internal.persisted.reminderHour,
    internal.persisted.reminderMinute,
    internal.persisted.remindersEnabled,
    internal.persisted.transactions,
    hasLoggedToday,
  ]);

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
        if (w.type === 'loan' && w.balanceMinor > 0) {
          return sum - w.balanceMinor;
        }
        return sum + w.balanceMinor;
      }, 0),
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

  // Streaks with Forgiveness: counts consecutive active days (logged tx, no-spend day, or forgiven day)
  const { streakCount, missedYesterdayKey } = useMemo(() => {
    const activeDates = new Set<string>();
    for (const tx of persisted.transactions) {
      activeDates.add(toLocalDateKey(new Date(tx.createdAt)));
    }
    for (const d of persisted.habits.noSpendDates) activeDates.add(d);
    for (const d of persisted.habits.forgivenDates) activeDates.add(d);

    const today = new Date();
    const todayKey = toLocalDateKey(today);
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const yesterdayKey = toLocalDateKey(yesterday);

    let count = 0;
    let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    // If today isn't logged yet, start counting from yesterday so the streak stays alive
    if (!activeDates.has(todayKey)) {
      cursor = yesterday;
    }

    while (activeDates.has(toLocalDateKey(cursor))) {
      count += 1;
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
    }

    const twoDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2);
    const hadPriorStreak = activeDates.has(toLocalDateKey(twoDaysAgo));
    const canForgiveYesterday = !activeDates.has(yesterdayKey) && hadPriorStreak;

    return {
      streakCount: count,
      missedYesterdayKey: canForgiveYesterday ? yesterdayKey : null,
    };
  }, [persisted.habits.forgivenDates, persisted.habits.noSpendDates, persisted.transactions]);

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

  const setThemeMode = useCallback(
    (mode: ThemeMode) => dispatch({ type: 'SET_THEME_MODE', payload: mode }),
    []
  );

  const toggleThemeMode = useCallback(() => dispatch({ type: 'TOGGLE_THEME_MODE' }), []);

  const toggleHideAmounts = useCallback(() => dispatch({ type: 'TOGGLE_HIDE_AMOUNTS' }), []);
  const toggleReminders = useCallback(() => dispatch({ type: 'TOGGLE_REMINDERS' }), []);
  const setReminderTime = useCallback(
    (hour: number, minute: number) =>
      dispatch({ type: 'SET_REMINDER_TIME', payload: { hour, minute } }),
    []
  );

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

  const updateCategory = useCallback(
    (cat: CategoryMeta) => dispatch({ type: 'UPDATE_CATEGORY', payload: cat }),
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
    (limitMinor: number, rolloverEnabled?: boolean) =>
      dispatch({ type: 'SET_MONTHLY_BUDGET', payload: { limitMinor, rolloverEnabled } }),
    []
  );

  const setCategoryBudget = useCallback(
    (budget: CategoryBudget) => dispatch({ type: 'SET_CATEGORY_BUDGET', payload: budget }),
    []
  );

  const deleteCategoryBudget = useCallback(
    (categoryId: CategoryId) =>
      dispatch({ type: 'DELETE_CATEGORY_BUDGET', payload: categoryId }),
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
    (entry: Omit<LendBorrowEntry, 'id' | 'createdAt' | 'settled' | 'paidMinor'>) =>
      dispatch({ type: 'ADD_LEND_BORROW', payload: entry }),
    []
  );

  const recordDebtRepayment = useCallback(
    (id: string, amountMinor: number) =>
      dispatch({ type: 'RECORD_DEBT_REPAYMENT', payload: { id, amountMinor } }),
    []
  );

  const toggleLendBorrowSettled = useCallback(
    (id: string) => dispatch({ type: 'TOGGLE_LEND_BORROW_SETTLED', payload: id }),
    []
  );

  const addRecurringRule = useCallback(
    (rule: Omit<RecurringRule, 'id'>) => dispatch({ type: 'ADD_RECURRING_RULE', payload: rule }),
    []
  );

  const markRecurringPaid = useCallback(
    (id: string) => dispatch({ type: 'MARK_RECURRING_PAID', payload: id }),
    []
  );

  const deleteRecurringRule = useCallback(
    (id: string) => dispatch({ type: 'DELETE_RECURRING_RULE', payload: id }),
    []
  );

  const toggleNoSpendDay = useCallback(
    (dateKey?: string) =>
      dispatch({ type: 'TOGGLE_NO_SPEND_DAY', payload: dateKey ?? toLocalDateKey() }),
    []
  );

  const forgiveStreakDay = useCallback(
    (dateKey: string) => dispatch({ type: 'FORGIVE_STREAK_DAY', payload: dateKey }),
    []
  );

  const markAppTourSeen = useCallback(() => dispatch({ type: 'MARK_APP_TOUR_SEEN' }), []);

  const resetAllData = useCallback(() => dispatch({ type: 'RESET_ALL_DATA' }), []);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      state: persisted,
      lastDeletedTransaction: internal.lastDeletedTransaction,
      totalBalanceMinor,
      todaySpentMinor,
      monthSpentMinor,
      monthIncomeMinor,
      streakCount,
      missedYesterdayKey,
      completeOnboarding,
      setCurrency,
      setThemeMode,
      toggleThemeMode,
      toggleHideAmounts,
      toggleReminders,
      setReminderTime,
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
      updateCategory,
      moveCategory,
      mergeCategories,
      addFavorite,
      removeFavorite,
      setMonthlyBudget,
      setCategoryBudget,
      deleteCategoryBudget,
      addSavingsGoal,
      contributeSavingsGoal,
      addLendBorrow,
      recordDebtRepayment,
      toggleLendBorrowSettled,
      addRecurringRule,
      markRecurringPaid,
      deleteRecurringRule,
      toggleNoSpendDay,
      forgiveStreakDay,
      markAppTourSeen,
      resetAllData,
    }),
    [
      persisted,
      internal.lastDeletedTransaction,
      totalBalanceMinor,
      todaySpentMinor,
      monthSpentMinor,
      monthIncomeMinor,
      streakCount,
      missedYesterdayKey,
      completeOnboarding,
      setCurrency,
      setThemeMode,
      toggleThemeMode,
      toggleHideAmounts,
      toggleReminders,
      setReminderTime,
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
      updateCategory,
      moveCategory,
      mergeCategories,
      addFavorite,
      removeFavorite,
      setMonthlyBudget,
      setCategoryBudget,
      deleteCategoryBudget,
      addSavingsGoal,
      contributeSavingsGoal,
      addLendBorrow,
      recordDebtRepayment,
      toggleLendBorrowSettled,
      addRecurringRule,
      markRecurringPaid,
      deleteRecurringRule,
      toggleNoSpendDay,
      forgiveStreakDay,
      markAppTourSeen,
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
