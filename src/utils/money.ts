import type { CurrencyCode } from '@/types/finance';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  minorUnits: number;
  flag: string;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'NPR', symbol: 'Rs.', name: 'Nepalese Rupee', minorUnits: 2, flag: '🇳🇵' },
  { code: 'USD', symbol: '$', name: 'US Dollar', minorUnits: 2, flag: '🇺🇸' },
  { code: 'EUR', symbol: '€', name: 'Euro', minorUnits: 2, flag: '🇪🇺' },
  { code: 'GBP', symbol: '£', name: 'British Pound', minorUnits: 2, flag: '🇬🇧' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', minorUnits: 2, flag: '🇮🇳' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', minorUnits: 2, flag: '🇦🇺' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', minorUnits: 2, flag: '🇨🇦' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', minorUnits: 0, flag: '🇯🇵' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', minorUnits: 2, flag: '🇸🇬' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', minorUnits: 2, flag: '🇦🇪' },
];

export function getCurrencyMeta(code: CurrencyCode): CurrencyMeta {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

function addThousandsSeparators(intStr: string): string {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Formats an integer minor-unit amount without floating-point arithmetic.
 */
export function formatMinorUnits(
  amountMinor: number,
  currencyCode: CurrencyCode,
  options?: {
    showSign?: boolean;
    hidden?: boolean;
    omitDecimalsIfZero?: boolean;
  }
): string {
  const meta = getCurrencyMeta(currencyCode);
  if (options?.hidden) {
    return `${meta.symbol} ••••`;
  }

  const safeInt = Math.trunc(amountMinor);
  const isNegative = safeInt < 0;
  const absInt = Math.abs(safeInt);

  const sign = isNegative ? '-' : options?.showSign && safeInt > 0 ? '+' : '';

  if (meta.minorUnits === 0) {
    return `${sign}${meta.symbol} ${addThousandsSeparators(String(absInt))}`;
  }

  const divisor = 10 ** meta.minorUnits;
  const majorPart = Math.trunc(absInt / divisor);
  const minorPart = absInt % divisor;

  const majorFormatted = addThousandsSeparators(String(majorPart));

  if (options?.omitDecimalsIfZero && minorPart === 0) {
    return `${sign}${meta.symbol} ${majorFormatted}`;
  }

  const minorFormatted = String(minorPart).padStart(meta.minorUnits, '0');
  return `${sign}${meta.symbol} ${majorFormatted}.${minorFormatted}`;
}

/**
 * Parses a decimal string (e.g. "250.50") into integer minor units using pure string math.
 */
export function parseMajorToMinor(input: string, currencyCode: CurrencyCode): number {
  const cleaned = input.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;

  const meta = getCurrencyMeta(currencyCode);
  const [wholeRaw = '0', fracRaw = ''] = cleaned.split('.');
  const whole = parseInt(wholeRaw || '0', 10) || 0;

  if (meta.minorUnits === 0) {
    return whole;
  }

  const factor = 10 ** meta.minorUnits;
  const fracPadded = fracRaw.slice(0, meta.minorUnits).padEnd(meta.minorUnits, '0');
  const frac = parseInt(fracPadded || '0', 10) || 0;

  return whole * factor + frac;
}

/**
 * Converts integer minor units into an editable major-unit string (e.g. 25000 -> "250" or 25050 -> "250.50").
 */
export function minorToInputString(amountMinor: number, currencyCode: CurrencyCode): string {
  const meta = getCurrencyMeta(currencyCode);
  const absInt = Math.abs(Math.trunc(amountMinor));
  if (absInt === 0) return '';
  if (meta.minorUnits === 0) return String(absInt);

  const factor = 10 ** meta.minorUnits;
  const major = Math.trunc(absInt / factor);
  const minor = absInt % factor;
  if (minor === 0) return String(major);
  return `${major}.${String(minor).padStart(meta.minorUnits, '0').replace(/0+$/, '')}`;
}

/**
 * Evaluates a simple arithmetic expression like "250+90+40" into integer minor units.
 * Uses scaled integer arithmetic (scale = 10^minorUnits) to avoid floating-point drift.
 */
export function evaluateCalculatorExpression(
  expression: string,
  currencyCode: CurrencyCode
): { totalMinor: number; isValid: boolean; hasOperator: boolean } {
  const trimmed = expression.replace(/\s+/g, '');
  if (!trimmed) {
    return { totalMinor: 0, isValid: false, hasOperator: false };
  }

  const hasOperator = /[+\-*/]/.test(trimmed.slice(1));

  // Tokenize numbers and + - * / operators
  const tokens = trimmed.match(/(\d+(?:\.\d*)?|\.\d+|[+\-*/])/g);
  if (!tokens || tokens.join('') !== trimmed) {
    return { totalMinor: 0, isValid: false, hasOperator };
  }

  // Handle trailing operator gracefully while typing (e.g. "250+")
  const working = [...tokens];
  while (working.length > 0 && /^[+\-*/]$/.test(working[working.length - 1])) {
    working.pop();
  }
  if (working.length === 0) {
    return { totalMinor: 0, isValid: false, hasOperator };
  }

  // Reject consecutive binary operators (e.g. "250++50" or "250*/2")
  for (let k = 1; k < working.length; k++) {
    if (/^[+\-*/]$/.test(working[k]) && /^[+\-*/]$/.test(working[k - 1])) {
      return { totalMinor: 0, isValid: false, hasOperator };
    }
  }

  // Convert numbers to integer minor units first
  const meta = getCurrencyMeta(currencyCode);
  const factor = 10 ** meta.minorUnits;

  // First pass: * and /
  const afterMulDiv: (number | string)[] = [];
  let i = 0;
  while (i < working.length) {
    const token = working[i];
    if (token === '*' || token === '/') {
      const prev = afterMulDiv.pop();
      const nextRaw = working[i + 1];
      if (typeof prev !== 'number' || !nextRaw || /^[+\-*/]$/.test(nextRaw)) {
        return { totalMinor: 0, isValid: false, hasOperator };
      }
      const rhsMinor = parseMajorToMinor(nextRaw, currencyCode);
      if (token === '*') {
        // prev is in minor units, rhs is scalar in minor units -> divide by factor
        afterMulDiv.push(Math.round((prev * rhsMinor) / factor));
      } else {
        if (rhsMinor === 0) {
          return { totalMinor: 0, isValid: false, hasOperator };
        }
        afterMulDiv.push(Math.round((prev * factor) / rhsMinor));
      }
      i += 2;
    } else if (/^[+\-]$/.test(token)) {
      afterMulDiv.push(token);
      i += 1;
    } else {
      afterMulDiv.push(parseMajorToMinor(token, currencyCode));
      i += 1;
    }
  }

  // Second pass: + and -
  let total = typeof afterMulDiv[0] === 'number' ? afterMulDiv[0] : 0;
  let idx = afterMulDiv[0] === '-' ? 0 : 1;
  if (afterMulDiv[0] === '+') {
    total = 0;
    idx = 0;
  }

  while (idx < afterMulDiv.length) {
    const op = afterMulDiv[idx];
    const rhs = afterMulDiv[idx + 1];
    if ((op === '+' || op === '-') && typeof rhs === 'number') {
      total = op === '+' ? total + rhs : total - rhs;
      idx += 2;
    } else {
      idx += 1;
    }
  }

  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.trunc(total)) : 0;
  const MAX_SAFE_MINOR = 999_999_999_999;
  const clamped = Math.min(safeTotal, MAX_SAFE_MINOR);

  return {
    totalMinor: clamped,
    isValid: clamped > 0,
    hasOperator,
  };
}

/**
 * Computes integer-safe split remainder: totalMinor - sum(allocatedMinor).
 * Guards against NaN or non-integer values.
 */
export function computeSplitRemainderMinor(
  totalMinor: number,
  allocatedAmountsMinor: number[]
): number {
  const safeTotal = Number.isFinite(totalMinor) ? Math.trunc(totalMinor) : 0;
  const allocated = allocatedAmountsMinor.reduce((sum, amt) => {
    const safeAmt = Number.isFinite(amt) ? Math.max(0, Math.trunc(amt)) : 0;
    return sum + safeAmt;
  }, 0);
  return safeTotal - allocated;
}

