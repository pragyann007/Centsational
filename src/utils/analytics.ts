import { toLocalDateKey } from '@/store/app-store';
import type { CategoryId, Transaction } from '@/types/finance';

export type StatsPeriod = 'daily' | 'calendar' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface DateRange {
  startDate: Date;
  endDate: Date;
  label: string;
}

export interface CategoryBreakdownItem {
  categoryId: CategoryId;
  amountMinor: number;
  transactions: Transaction[];
}

export interface PeriodStatsSummary {
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  netMinor: number;
  expenseCount: number;
  incomeCount: number;
  byCategory: CategoryBreakdownItem[];
}

export interface CalendarDayCell {
  dateKey: string;
  dayNum: number;
  inMonth: boolean;
  expenseMinor: number;
  incomeMinor: number;
  netMinor: number;
  txCount: number;
  isNoSpend: boolean;
  isToday: boolean;
}

export interface NetWorthPoint {
  dateKey: string;
  label: string;
  netWorthMinor: number;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

export function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export function parseLocalDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) return null;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return d;
}

export function shiftAnchorDate(period: StatsPeriod, anchor: Date, delta: -1 | 1): Date {
  const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  if (period === 'daily') {
    d.setDate(d.getDate() + delta);
  } else if (period === 'weekly') {
    d.setDate(d.getDate() + delta * 7);
  } else if (period === 'monthly' || period === 'calendar') {
    d.setMonth(d.getMonth() + delta);
  } else if (period === 'yearly') {
    d.setFullYear(d.getFullYear() + delta);
  }
  return d;
}

export function getPeriodRange(
  period: StatsPeriod,
  anchor: Date,
  customStartKey?: string,
  customEndKey?: string
): DateRange {
  if (period === 'daily') {
    const s = startOfDay(anchor);
    const e = endOfDay(anchor);
    const todayKey = toLocalDateKey(new Date());
    const key = toLocalDateKey(s);
    const label =
      key === todayKey
        ? 'Today'
        : s.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    return { startDate: s, endDate: e, label };
  }

  if (period === 'weekly') {
    // Monday-start 7-day week
    const dayOfWeek = anchor.getDay(); // 0=Sun..6=Sat
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const s = startOfDay(new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + diffToMonday));
    const e = endOfDay(new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6));
    const startFmt = s.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const endFmt = e.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return { startDate: s, endDate: e, label: `${startFmt} – ${endFmt}` };
  }

  if (period === 'yearly') {
    const s = new Date(anchor.getFullYear(), 0, 1, 0, 0, 0, 0);
    const e = new Date(anchor.getFullYear(), 11, 31, 23, 59, 59, 999);
    return { startDate: s, endDate: e, label: String(anchor.getFullYear()) };
  }

  if (period === 'custom') {
    const parsedStart = customStartKey ? parseLocalDateKey(customStartKey) : null;
    const parsedEnd = customEndKey ? parseLocalDateKey(customEndKey) : null;
    const rawStart = parsedStart ?? new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const rawEnd = parsedEnd ?? anchor;
    const [orderedStart, orderedEnd] =
      rawStart.getTime() <= rawEnd.getTime() ? [rawStart, rawEnd] : [rawEnd, rawStart];
    const s = startOfDay(orderedStart);
    const e = endOfDay(orderedEnd);
    const startFmt = s.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const endFmt = e.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' });
    return { startDate: s, endDate: e, label: `${startFmt} – ${endFmt}` };
  }

  // 'monthly' or 'calendar'
  const s = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 0, 0, 0, 0);
  const e = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59, 999);
  const label = s.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return { startDate: s, endDate: e, label };
}

export function getPreviousPeriodRange(
  period: StatsPeriod,
  anchor: Date,
  customStartKey?: string,
  customEndKey?: string
): DateRange {
  if (period === 'custom') {
    const current = getPeriodRange('custom', anchor, customStartKey, customEndKey);
    const durationMs = Math.max(24 * 60 * 60 * 1000, current.endDate.getTime() - current.startDate.getTime() + 1);
    const prevEnd = new Date(current.startDate.getTime() - 1);
    const prevStart = startOfDay(new Date(prevEnd.getTime() - durationMs + 1));
    return {
      startDate: prevStart,
      endDate: endOfDay(prevEnd),
      label: 'Previous period',
    };
  }
  const prevAnchor = shiftAnchorDate(period, anchor, -1);
  return getPeriodRange(period, prevAnchor);
}

function parseTransactionTimestamp(createdAt: string): number {
  const dateOnly = parseLocalDateKey(createdAt);
  if (dateOnly) {
    dateOnly.setHours(12, 0, 0, 0);
    return dateOnly.getTime();
  }
  return new Date(createdAt).getTime();
}

export function filterTransactionsInRange(
  transactions: Transaction[],
  startDate: Date,
  endDate: Date
): Transaction[] {
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  return transactions.filter((tx) => {
    const t = parseTransactionTimestamp(tx.createdAt);
    return Number.isFinite(t) && t >= startMs && t <= endMs;
  });
}

/**
 * Aggregates expense/income totals and category breakdown.
 * Transfers are strictly excluded per double-entry rules.
 */
export function aggregatePeriodStats(transactions: Transaction[]): PeriodStatsSummary {
  let totalExpenseMinor = 0;
  let totalIncomeMinor = 0;
  let expenseCount = 0;
  let incomeCount = 0;

  const catMap = new Map<CategoryId, { amountMinor: number; txMap: Map<string, Transaction> }>();

  const addCatTx = (categoryId: CategoryId, amountMinor: number, tx: Transaction) => {
    if (amountMinor <= 0) return;
    const existing = catMap.get(categoryId) ?? { amountMinor: 0, txMap: new Map<string, Transaction>() };
    existing.amountMinor += amountMinor;
    existing.txMap.set(tx.id, tx);
    catMap.set(categoryId, existing);
  };

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    if (tx.type === 'expense') {
      totalExpenseMinor += tx.amountMinor;
      expenseCount += 1;
      if (tx.splits && tx.splits.length > 0) {
        let splitSum = 0;
        for (const sp of tx.splits) {
          addCatTx(sp.categoryId, sp.amountMinor, tx);
          splitSum += sp.amountMinor;
        }
        const remainder = Math.max(0, tx.amountMinor - splitSum);
        if (remainder > 0) {
          addCatTx(tx.categoryId, remainder, tx);
        }
      } else {
        addCatTx(tx.categoryId, tx.amountMinor, tx);
      }
    } else if (tx.type === 'income') {
      totalIncomeMinor += tx.amountMinor;
      incomeCount += 1;
    }
  }

  const byCategory: CategoryBreakdownItem[] = Array.from(catMap.entries())
    .map(([categoryId, data]) => ({
      categoryId,
      amountMinor: data.amountMinor,
      transactions: Array.from(data.txMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);

  return {
    totalExpenseMinor,
    totalIncomeMinor,
    netMinor: totalIncomeMinor - totalExpenseMinor,
    expenseCount,
    incomeCount,
    byCategory,
  };
}

export function buildCalendarMonthGrid(
  anchor: Date,
  transactions: Transaction[],
  noSpendDates: string[],
  forgivenDates: string[]
): CalendarDayCell[] {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);
  const startOffset = firstOfMonth.getDay(); // 0=Sun
  const totalDays = lastOfMonth.getDate();
  const totalCells = startOffset + totalDays > 35 ? 42 : 35;

  // Group non-transfer transactions by local dateKey
  const dayStats = new Map<string, { expenseMinor: number; incomeMinor: number; txCount: number }>();
  for (const tx of transactions) {
    const d = new Date(tx.createdAt);
    const key = toLocalDateKey(d);
    const cur = dayStats.get(key) ?? { expenseMinor: 0, incomeMinor: 0, txCount: 0 };
    cur.txCount += 1;
    if (tx.type === 'expense') {
      cur.expenseMinor += tx.amountMinor;
    } else if (tx.type === 'income') {
      cur.incomeMinor += tx.amountMinor;
    }
    dayStats.set(key, cur);
  }

  const noSpendSet = new Set([...noSpendDates, ...forgivenDates]);
  const todayKey = toLocalDateKey(new Date());
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, month, 1 - startOffset + i);
    const dateKey = toLocalDateKey(cellDate);
    const stats = dayStats.get(dateKey);
    const expenseMinor = stats?.expenseMinor ?? 0;
    const incomeMinor = stats?.incomeMinor ?? 0;
    cells.push({
      dateKey,
      dayNum: cellDate.getDate(),
      inMonth: cellDate.getMonth() === month,
      expenseMinor,
      incomeMinor,
      netMinor: incomeMinor - expenseMinor,
      txCount: stats?.txCount ?? 0,
      isNoSpend: noSpendSet.has(dateKey),
      isToday: dateKey === todayKey,
    });
  }

  return cells;
}

/**
 * Reconstructs net worth over time by walking backwards from currentNetWorthMinor
 * across evenly spaced checkpoints within [startDate, endDate].
 */
export function computeNetWorthTrend(
  transactions: Transaction[],
  currentNetWorthMinor: number,
  startDate: Date,
  endDate: Date,
  pointCount = 8
): NetWorthPoint[] {
  const nowEnd = endOfDay(new Date());
  const effectiveEnd = endDate.getTime() > nowEnd.getTime() ? nowEnd : endDate;
  const effectiveStart =
    startDate.getTime() >= effectiveEnd.getTime()
      ? startOfDay(new Date(effectiveEnd.getTime() - 6 * 24 * 60 * 60 * 1000))
      : startDate;

  const spanMs = Math.max(24 * 60 * 60 * 1000, effectiveEnd.getTime() - effectiveStart.getTime());
  const count = Math.max(2, pointCount);
  const checkpoints: Date[] = [];

  for (let i = 0; i < count; i++) {
    const ratio = i / (count - 1);
    checkpoints.push(new Date(effectiveStart.getTime() + spanMs * ratio));
  }

  // Pre-filter non-transfer transactions after effectiveStart
  const relevantTx = transactions.filter((tx) => tx.type !== 'transfer');

  return checkpoints.map((cp, idx) => {
    const cpMs = cp.getTime();
    let deltaSinceCp = 0;
    for (const tx of relevantTx) {
      const txMs = new Date(tx.createdAt).getTime();
      if (txMs > cpMs) {
        if (tx.type === 'income') deltaSinceCp += tx.amountMinor;
        else if (tx.type === 'expense') deltaSinceCp -= tx.amountMinor;
      }
    }
    const netWorthAtCp = currentNetWorthMinor - deltaSinceCp;
    const label =
      idx === 0 || idx === count - 1 || idx === Math.floor(count / 2)
        ? cp.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        : '';
    return {
      dateKey: toLocalDateKey(cp),
      label,
      netWorthMinor: netWorthAtCp,
    };
  });
}
