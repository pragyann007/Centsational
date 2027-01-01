import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';

import { getCategoryMeta } from '@/constants/categories';
import { toLocalDateKey } from '@/store/app-store';
import type { PersistedAppState, Transaction } from '@/types/finance';
import { aggregatePeriodStats, filterTransactionsInRange } from '@/utils/analytics';
import { formatMinorUnits, getCurrencyMeta } from '@/utils/money';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export type ExportErrorCode =
  | 'EXP_PDF_RENDER'
  | 'EXP_FILE_VERIFY'
  | 'EXP_FILE_WRITE'
  | 'EXP_SHARE_UNAVAILABLE'
  | 'EXP_SHARE_FAILED';

export class ExportPipelineError extends Error {
  readonly code: ExportErrorCode;
  readonly userTitle: string;
  readonly userMessage: string;
  readonly canFallbackToCsv: boolean;

  constructor(opts: {
    code: ExportErrorCode;
    userTitle: string;
    userMessage: string;
    canFallbackToCsv?: boolean;
    cause?: unknown;
  }) {
    super(opts.userMessage);
    this.name = 'ExportPipelineError';
    this.code = opts.code;
    this.userTitle = opts.userTitle;
    this.userMessage = opts.userMessage;
    this.canFallbackToCsv = Boolean(opts.canFallbackToCsv);
    if (opts.cause !== undefined) {
      this.cause = opts.cause;
    }
  }
}

export interface ExportRequest {
  state: PersistedAppState;
  format: ExportFormat;
  startDate: Date | null;
  endDate: Date | null;
  rangeLabel: string;
  currentNetWorthMinor: number;
  /** Defaults to req.state.hideAmounts so exports always respect privacy masking. */
  hideAmounts?: boolean;
}

export interface ExportResult {
  fileName: string;
  fileUri: string;
  count: number;
  truncatedCount: number;
  masked: boolean;
  shared: boolean;
  printedViaWeb?: boolean;
}

const MAX_PDF_ROWS = 300;
const STALE_TEMP_MS = 60 * 60 * 1000;
const PDF_PAGE_WIDTH = 612;
const PDF_PAGE_HEIGHT = 792;

const FORMULA_TRIGGER_RE = /^[\s\uFEFF]*[=+\-@\t\r]/;

function sanitizeSpreadsheetCell(value: string): string {
  if (!value) return value;
  return FORMULA_TRIGGER_RE.test(value) ? `'${value}` : value;
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function maskedLabel(currencyCode: PersistedAppState['currencyCode']): string {
  return `${getCurrencyMeta(currencyCode).symbol} ***`;
}

function resolveExportTransactions(
  transactions: Transaction[],
  startDate: Date | null,
  endDate: Date | null
): Transaction[] {
  const list =
    startDate && endDate
      ? filterTransactionsInRange(transactions, startDate, endDate)
      : transactions;
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

interface ExportRow {
  date: string;
  time: string;
  type: string;
  category: string;
  account: string;
  destinationAccount: string;
  amountFormatted: string;
  amountMinor: number | string;
  currency: string;
  note: string;
  tags: string;
  reaction: string;
  splits: string;
}

function buildTransactionRows(
  state: PersistedAppState,
  transactions: Transaction[],
  hideAmounts: boolean
): ExportRow[] {
  const walletMap = new Map(state.wallets.map((w) => [w.id, w.name]));
  const hiddenVal = maskedLabel(state.currencyCode);

  return transactions.map((tx) => {
    const d = new Date(tx.createdAt);
    const cat = getCategoryMeta(tx.categoryId, state.categories);
    const walletName = walletMap.get(tx.walletId) ?? tx.walletId;
    const destName = tx.destinationWalletId
      ? walletMap.get(tx.destinationWalletId) ?? tx.destinationWalletId
      : '';
    const signedMinor = tx.type === 'expense' ? -tx.amountMinor : tx.amountMinor;
    const formatted = hideAmounts
      ? hiddenVal
      : formatMinorUnits(
          tx.type === 'transfer' ? tx.amountMinor : signedMinor,
          state.currencyCode,
          { showSign: tx.type !== 'transfer' }
        );
    const splitsText =
      tx.splits && tx.splits.length > 0
        ? tx.splits
            .map((sp) => {
              const spCat = getCategoryMeta(sp.categoryId, state.categories);
              const spAmt = hideAmounts
                ? hiddenVal
                : formatMinorUnits(sp.amountMinor, state.currencyCode);
              return `${spCat.label}: ${spAmt}`;
            })
            .join('; ')
        : '';

    return {
      date: toLocalDateKey(d),
      time: d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
      type: tx.type,
      category: tx.type === 'transfer' ? 'Transfer' : cat.label,
      account: walletName,
      destinationAccount: destName,
      amountFormatted: formatted,
      amountMinor: hideAmounts ? 'HIDDEN' : tx.type === 'transfer' ? tx.amountMinor : signedMinor,
      currency: state.currencyCode,
      note: tx.note || '',
      tags: (tx.tags ?? []).map((t) => `#${t}`).join(' '),
      reaction: tx.reaction ?? '',
      splits: splitsText,
    };
  });
}

export function buildCsvContent(
  state: PersistedAppState,
  transactions: Transaction[],
  hideAmounts = state.hideAmounts
): string {
  const headers = [
    'Date',
    'Time',
    'Type',
    'Category',
    'Account',
    'Destination Account',
    'Amount (Formatted)',
    'Amount (Minor Units)',
    'Currency',
    'Note',
    'Tags',
    'Reaction',
    'Splits',
  ];

  const rows = buildTransactionRows(state, transactions, hideAmounts);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.date,
        r.time,
        sanitizeSpreadsheetCell(r.type),
        sanitizeSpreadsheetCell(r.category),
        sanitizeSpreadsheetCell(r.account),
        sanitizeSpreadsheetCell(r.destinationAccount),
        r.amountFormatted,
        r.amountMinor,
        r.currency,
        sanitizeSpreadsheetCell(r.note),
        sanitizeSpreadsheetCell(r.tags),
        sanitizeSpreadsheetCell(r.reaction),
        sanitizeSpreadsheetCell(r.splits),
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  // UTF-8 BOM for clean Excel/Numbers opening
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildXlsxBytes(
  state: PersistedAppState,
  transactions: Transaction[],
  rangeLabel: string,
  currentNetWorthMinor: number,
  hideAmounts = state.hideAmounts
): Uint8Array {
  const summary = aggregatePeriodStats(transactions);
  const rows = buildTransactionRows(state, transactions, hideAmounts);
  const hiddenVal = maskedLabel(state.currencyCode);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summaryAoa: (string | number)[][] = [
    ['Centsational Financial Report'],
    ['Period', sanitizeSpreadsheetCell(rangeLabel)],
    ['Generated', new Date().toISOString()],
    ['Currency', state.currencyCode],
    ['Amounts Masked', hideAmounts ? 'Yes (Hide Amounts ON)' : 'No'],
    ['Support', 'qortello@gmail.com'],
    [],
    ['Metric', 'Formatted', 'Minor Units'],
    [
      'Total Income',
      hideAmounts ? hiddenVal : formatMinorUnits(summary.totalIncomeMinor, state.currencyCode),
      hideAmounts ? 'HIDDEN' : summary.totalIncomeMinor,
    ],
    [
      'Total Expense',
      hideAmounts ? hiddenVal : formatMinorUnits(summary.totalExpenseMinor, state.currencyCode),
      hideAmounts ? 'HIDDEN' : summary.totalExpenseMinor,
    ],
    [
      'Net Cashflow',
      hideAmounts
        ? hiddenVal
        : formatMinorUnits(summary.netMinor, state.currencyCode, { showSign: true }),
      hideAmounts ? 'HIDDEN' : summary.netMinor,
    ],
    [
      'Current Net Worth',
      hideAmounts ? hiddenVal : formatMinorUnits(currentNetWorthMinor, state.currencyCode),
      hideAmounts ? 'HIDDEN' : currentNetWorthMinor,
    ],
    [],
    ['Category Breakdown', 'Amount (Formatted)', 'Minor Units', '% of Spend'],
    ...summary.byCategory.map((item) => {
      const cat = getCategoryMeta(item.categoryId, state.categories);
      const pct =
        summary.totalExpenseMinor > 0
          ? Number(((item.amountMinor / summary.totalExpenseMinor) * 100).toFixed(1))
          : 0;
      return [
        sanitizeSpreadsheetCell(cat.label),
        hideAmounts ? hiddenVal : formatMinorUnits(item.amountMinor, state.currencyCode),
        hideAmounts ? 'HIDDEN' : item.amountMinor,
        hideAmounts ? 'HIDDEN' : `${pct}%`,
      ];
    }),
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryAoa);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  // Sheet 2: Transactions
  const txAoa: (string | number)[][] = [
    [
      'Date',
      'Time',
      'Type',
      'Category',
      'Account',
      'Destination Account',
      'Amount (Formatted)',
      'Amount (Minor Units)',
      'Currency',
      'Note',
      'Tags',
      'Reaction',
      'Splits',
    ],
    ...rows.map((r) => [
      r.date,
      r.time,
      sanitizeSpreadsheetCell(r.type),
      sanitizeSpreadsheetCell(r.category),
      sanitizeSpreadsheetCell(r.account),
      sanitizeSpreadsheetCell(r.destinationAccount),
      r.amountFormatted,
      r.amountMinor,
      r.currency,
      sanitizeSpreadsheetCell(r.note),
      sanitizeSpreadsheetCell(r.tags),
      sanitizeSpreadsheetCell(r.reaction),
      sanitizeSpreadsheetCell(r.splits),
    ]),
  ];
  const txSheet = XLSX.utils.aoa_to_sheet(txAoa);
  XLSX.utils.book_append_sheet(wb, txSheet, 'Transactions');

  // Sheet 3: Accounts
  const accountAoa: (string | number)[][] = [
    ['Account', 'Type', 'Balance (Formatted)', 'Balance (Minor Units)', 'Currency'],
    ...state.wallets.map((w) => [
      sanitizeSpreadsheetCell(w.name),
      sanitizeSpreadsheetCell(w.type),
      hideAmounts ? hiddenVal : formatMinorUnits(w.balanceMinor, state.currencyCode),
      hideAmounts ? 'HIDDEN' : w.balanceMinor,
      state.currencyCode,
    ]),
  ];
  const accountSheet = XLSX.utils.aoa_to_sheet(accountAoa);
  XLSX.utils.book_append_sheet(wb, accountSheet, 'Accounts');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer | number[];
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

/**
 * Generates print-safe, table-based HTML for Android WebView and iOS WKWebView.
 * Avoids flexbox gap and modern CSS that older Android System WebViews fail to paginate.
 */
export function buildPdfHtml(
  state: PersistedAppState,
  transactions: Transaction[],
  rangeLabel: string,
  currentNetWorthMinor: number,
  hideAmounts = state.hideAmounts
): { html: string; truncatedCount: number } {
  const summary = aggregatePeriodStats(transactions);
  const allRows = buildTransactionRows(state, transactions, hideAmounts);
  const rows = allRows.slice(0, MAX_PDF_ROWS);
  const truncatedCount = Math.max(0, allRows.length - rows.length);
  const hiddenVal = maskedLabel(state.currencyCode);

  const fmt = (minor: number, showSign = false) =>
    hideAmounts
      ? hiddenVal
      : formatMinorUnits(minor, state.currencyCode, { showSign });

  const catRowsHtml = summary.byCategory
    .map((item) => {
      const cat = getCategoryMeta(item.categoryId, state.categories);
      const pct =
        summary.totalExpenseMinor > 0
          ? Math.round((item.amountMinor / summary.totalExpenseMinor) * 100)
          : 0;
      return `<tr>
        <td>${escapeHtml(cat.label)}</td>
        <td class="num">${hideAmounts ? '--' : `${pct}%`}</td>
        <td class="num">${escapeHtml(fmt(item.amountMinor))}</td>
      </tr>`;
    })
    .join('');

  const txRowsHtml = rows
    .map((r) => {
      const acct = r.destinationAccount
        ? `${escapeHtml(r.account)} -&gt; ${escapeHtml(r.destinationAccount)}`
        : escapeHtml(r.account);
      return `<tr>
        <td class="nowrap">${escapeHtml(r.date)}</td>
        <td class="nowrap">${escapeHtml(r.type.toUpperCase())}</td>
        <td>${escapeHtml(r.category)}</td>
        <td>${acct}</td>
        <td class="note">${escapeHtml(r.note || '-')}</td>
        <td class="num nowrap">${escapeHtml(r.amountFormatted)}</td>
      </tr>`;
    })
    .join('');

  const noticeParts: string[] = [];
  if (hideAmounts) {
    noticeParts.push('Privacy mode active: amounts are masked.');
  }
  if (truncatedCount > 0) {
    noticeParts.push(
      `Showing latest ${rows.length} of ${allRows.length} entries (${truncatedCount} older omitted for fast PDF rendering). Export CSV or Excel for the complete ledger.`
    );
  }
  const noticeBanner =
    noticeParts.length > 0
      ? `<div class="notice">${escapeHtml(noticeParts.join(' '))}</div>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  @page {
    size: letter;
    margin: 28px;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #FFFFFF;
    color: #0A0A0A;
    font-family: "Helvetica Neue", Helvetica, Arial, "Noto Sans Devanagari", "Kohinoor Devanagari", sans-serif;
    font-size: 11px;
    line-height: 1.4;
  }
  .page {
    padding: 20px 24px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    border-spacing: 0;
  }
  .header-table {
    border-bottom: 2px solid #0A0A0A;
    margin-bottom: 14px;
  }
  .header-table td {
    padding: 0 0 10px 0;
    border: none;
    vertical-align: bottom;
  }
  .brand {
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.4px;
    color: #000000;
  }
  .tagline {
    font-size: 10px;
    color: #52525B;
    margin-top: 2px;
  }
  .meta {
    text-align: right;
    font-size: 10px;
    color: #52525B;
  }
  .kpi-table {
    margin-bottom: 14px;
    table-layout: fixed;
    page-break-inside: avoid;
  }
  .kpi-table td {
    width: 25%;
    padding: 0 4px 0 0;
    border: none;
    vertical-align: top;
  }
  .kpi-table td:last-child {
    padding-right: 0;
  }
  .kpi-box {
    border: 1px solid #E4E4E7;
    background: #FAFAFA;
    padding: 8px 10px;
  }
  .kpi-label {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #71717A;
  }
  .kpi-val {
    font-size: 13px;
    font-weight: 700;
    color: #0A0A0A;
    margin-top: 3px;
  }
  .notice {
    border: 1px solid #D4D4D8;
    background: #F4F4F5;
    color: #27272A;
    font-size: 10px;
    padding: 7px 10px;
    margin-bottom: 12px;
    page-break-inside: avoid;
  }
  h2 {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    color: #52525B;
    margin: 14px 0 6px 0;
    page-break-after: avoid;
  }
  .data-table {
    margin-bottom: 12px;
    table-layout: fixed;
  }
  .data-table thead {
    display: table-header-group;
  }
  .data-table tr {
    page-break-inside: avoid;
  }
  .data-table th {
    text-align: left;
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: #71717A;
    border-bottom: 1px solid #A1A1AA;
    padding: 5px 4px;
  }
  .data-table td {
    padding: 5px 4px;
    border-bottom: 1px solid #ECECEE;
    vertical-align: top;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }
  .num {
    text-align: right;
  }
  .nowrap {
    white-space: nowrap;
  }
  .note {
    color: #3F3F46;
  }
  .footer {
    margin-top: 14px;
    padding-top: 8px;
    border-top: 1px solid #E4E4E7;
    font-size: 9px;
    color: #71717A;
  }
</style>
</head>
<body>
  <div class="page">
    <table class="header-table">
      <tr>
        <td>
          <div class="brand">Centsational</div>
          <div class="tagline">Offline Personal Money Ledger</div>
        </td>
        <td class="meta">
          <div><strong>Period:</strong> ${escapeHtml(rangeLabel)}</div>
          <div><strong>Generated:</strong> ${escapeHtml(new Date().toLocaleDateString())}</div>
        </td>
      </tr>
    </table>

    <table class="kpi-table">
      <tr>
        <td><div class="kpi-box"><div class="kpi-label">Income</div><div class="kpi-val">${escapeHtml(fmt(summary.totalIncomeMinor))}</div></div></td>
        <td><div class="kpi-box"><div class="kpi-label">Expense</div><div class="kpi-val">${escapeHtml(fmt(summary.totalExpenseMinor))}</div></div></td>
        <td><div class="kpi-box"><div class="kpi-label">Net Flow</div><div class="kpi-val">${escapeHtml(fmt(summary.netMinor, true))}</div></div></td>
        <td><div class="kpi-box"><div class="kpi-label">Net Worth</div><div class="kpi-val">${escapeHtml(fmt(currentNetWorthMinor))}</div></div></td>
      </tr>
    </table>

    ${noticeBanner}

    ${
      summary.byCategory.length > 0
        ? `<h2>Category Breakdown</h2>
           <table class="data-table">
             <thead><tr><th style="width:55%">Category</th><th class="num" style="width:15%">Share</th><th class="num" style="width:30%">Spent</th></tr></thead>
             <tbody>${catRowsHtml}</tbody>
           </table>`
        : ''
    }

    <h2>Transactions (${rows.length}${truncatedCount > 0 ? ` of ${allRows.length}` : ''})</h2>
    <table class="data-table">
      <thead>
        <tr>
          <th style="width:14%">Date</th>
          <th style="width:12%">Type</th>
          <th style="width:18%">Category</th>
          <th style="width:18%">Account</th>
          <th style="width:20%">Note</th>
          <th class="num" style="width:18%">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${txRowsHtml || '<tr><td colspan="6">No transactions in this period.</td></tr>'}
      </tbody>
    </table>

    <div class="footer">
      Generated offline by Centsational &bull; Zero-server local ledger &bull; Currency: ${escapeHtml(state.currencyCode)} &bull; Support: qortello@gmail.com
    </div>
  </div>
</body>
</html>`;

  return { html, truncatedCount };
}

function cleanupStaleExports(): void {
  if (process.env.EXPO_OS === 'web') return;
  try {
    const cacheDir = new Directory(Paths.cache);
    if (!cacheDir.exists) return;
    const cutoff = Date.now() - STALE_TEMP_MS;
    for (const entry of cacheDir.list()) {
      if (entry instanceof File && entry.name.startsWith('centsational-')) {
        if (entry.lastModified && entry.lastModified < cutoff) {
          try {
            entry.delete();
          } catch {
            // Best-effort cleanup only
          }
        }
      }
    }
  } catch {
    // Never block export on cache cleanup failure
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function verifyGeneratedFile(uriOrFile: File | string): Promise<File> {
  const uri = typeof uriOrFile === 'string' ? uriOrFile : uriOrFile.uri;
  let file = typeof uriOrFile === 'string' ? new File(uriOrFile) : uriOrFile;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (file.exists && file.size > 0) {
      return file;
    }
    await sleep(100);
    file = new File(uri);
  }
  throw new ExportPipelineError({
    code: 'EXP_FILE_VERIFY',
    userTitle: 'Export file was empty',
    userMessage: 'We could not confirm the file saved properly. Please try again or export CSV instead.',
    canFallbackToCsv: true,
  });
}

function triggerWebDownload(
  content: string | Uint8Array,
  fileName: string,
  mimeType: string
): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') {
    throw new ExportPipelineError({
      code: 'EXP_SHARE_UNAVAILABLE',
      userTitle: 'Download unavailable',
      userMessage: 'File saving is not supported in this browser view.',
    });
  }
  const part: BlobPart =
    typeof content === 'string'
      ? content
      : new Uint8Array(content).buffer;
  const blob = new Blob([part], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportAndShareReport(req: ExportRequest): Promise<ExportResult> {
  const hideAmounts = req.hideAmounts ?? req.state.hideAmounts;
  const transactions = resolveExportTransactions(
    req.state.transactions,
    req.startDate,
    req.endDate
  );
  const stamp = toLocalDateKey(new Date());
  const suffix = hideAmounts ? '-masked' : '';
  const baseName = `centsational-${stamp}${suffix}`;

  cleanupStaleExports();

  let fileUri = '';
  let fileName = '';
  let mimeType = 'text/csv';
  let uti = 'public.comma-separated-values-text';
  let truncatedCount = 0;

  if (req.format === 'csv') {
    fileName = `${baseName}.csv`;
    mimeType = 'text/csv';
    uti = 'public.comma-separated-values-text';
    const csv = buildCsvContent(req.state, transactions, hideAmounts);

    if (process.env.EXPO_OS === 'web') {
      triggerWebDownload(csv, fileName, mimeType);
      return {
        fileName,
        fileUri: '',
        count: transactions.length,
        truncatedCount: 0,
        masked: hideAmounts,
        shared: true,
      };
    }

    try {
      const file = new File(Paths.cache, fileName);
      file.create({ overwrite: true });
      await file.write(csv);
      await verifyGeneratedFile(file);
      fileUri = file.uri;
    } catch (err) {
      if (err instanceof ExportPipelineError) throw err;
      throw new ExportPipelineError({
        code: 'EXP_FILE_WRITE',
        userTitle: 'Could not save CSV',
        userMessage: 'Your device storage may be full or temporarily unavailable. Please try again.',
        cause: err,
      });
    }
  } else if (req.format === 'xlsx') {
    fileName = `${baseName}.xlsx`;
    mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    uti = 'org.openxmlformats.spreadsheetml.sheet';

    const bytes = buildXlsxBytes(
      req.state,
      transactions,
      req.rangeLabel,
      req.currentNetWorthMinor,
      hideAmounts
    );

    if (process.env.EXPO_OS === 'web') {
      triggerWebDownload(bytes, fileName, mimeType);
      return {
        fileName,
        fileUri: '',
        count: transactions.length,
        truncatedCount: 0,
        masked: hideAmounts,
        shared: true,
      };
    }

    try {
      const file = new File(Paths.cache, fileName);
      file.create({ overwrite: true });
      await file.write(bytes);
      await verifyGeneratedFile(file);
      fileUri = file.uri;
    } catch (err) {
      if (err instanceof ExportPipelineError) throw err;
      throw new ExportPipelineError({
        code: 'EXP_FILE_WRITE',
        userTitle: 'Could not save Excel file',
        userMessage: 'Try exporting CSV instead. It works everywhere and uses less memory.',
        canFallbackToCsv: true,
        cause: err,
      });
    }
  } else {
    fileName = `${baseName}.pdf`;
    mimeType = 'application/pdf';
    uti = 'com.adobe.pdf';

    const pdfDoc = buildPdfHtml(
      req.state,
      transactions,
      req.rangeLabel,
      req.currentNetWorthMinor,
      hideAmounts
    );
    truncatedCount = pdfDoc.truncatedCount;

    if (!pdfDoc.html || pdfDoc.html.trim().length === 0) {
      throw new ExportPipelineError({
        code: 'EXP_PDF_RENDER',
        userTitle: 'PDF could not be created',
        userMessage: 'Generated report content was empty. Try again or export CSV instead.',
        canFallbackToCsv: true,
      });
    }

    if (process.env.EXPO_OS === 'web') {
      try {
        await Print.printAsync({ html: pdfDoc.html });
        return {
          fileName,
          fileUri: '',
          count: transactions.length,
          truncatedCount,
          masked: hideAmounts,
          shared: true,
          printedViaWeb: true,
        };
      } catch (err) {
        throw new ExportPipelineError({
          code: 'EXP_PDF_RENDER',
          userTitle: 'Could not open print preview',
          userMessage: 'Your browser blocked the print view. Try exporting CSV instead.',
          canFallbackToCsv: true,
          cause: err,
        });
      }
    }

    let rawTempFile: File | null = null;
    try {
      const printed = await Print.printToFileAsync({
        html: pdfDoc.html,
        width: PDF_PAGE_WIDTH,
        height: PDF_PAGE_HEIGHT,
        base64: true,
      });

      if (!printed || (!printed.uri && !printed.base64)) {
        throw new ExportPipelineError({
          code: 'EXP_PDF_RENDER',
          userTitle: 'PDF could not be created',
          userMessage: 'The PDF renderer did not return a file. Try again or export CSV instead.',
          canFallbackToCsv: true,
        });
      }

      const targetFile = new File(Paths.cache, fileName);
      let wroteTarget = false;

      if (printed.uri) {
        rawTempFile = new File(printed.uri);
        try {
          const verifiedTemp = await verifyGeneratedFile(rawTempFile);
          await verifiedTemp.copy(targetFile, { overwrite: true });
          await verifyGeneratedFile(targetFile);
          fileUri = targetFile.uri;
          wroteTarget = true;
        } catch {
          // Fall back to base64 buffer or direct temp URI below
        }
      }

      if (!wroteTarget && printed.base64 && printed.base64.length > 0) {
        targetFile.create({ overwrite: true });
        await targetFile.write(printed.base64, { encoding: 'base64' });
        await verifyGeneratedFile(targetFile);
        fileUri = targetFile.uri;
        wroteTarget = true;
      }

      if (!wroteTarget && printed.uri) {
        const directFile = await verifyGeneratedFile(printed.uri);
        fileUri = directFile.uri;
        wroteTarget = true;
      }

      if (!wroteTarget) {
        throw new ExportPipelineError({
          code: 'EXP_FILE_VERIFY',
          userTitle: 'Export file was empty',
          userMessage: 'We could not confirm the file saved properly. Please try again or export CSV instead.',
          canFallbackToCsv: true,
        });
      }
    } catch (err) {
      if (err instanceof ExportPipelineError) throw err;
      throw new ExportPipelineError({
        code: 'EXP_PDF_RENDER',
        userTitle: 'PDF export ran into a snag',
        userMessage:
          'Some devices pause PDF printing when memory is low. Retry or export CSV instead.',
        canFallbackToCsv: true,
        cause: err,
      });
    } finally {
      // Remove raw random-UUID temp file generated by expo-print
      if (rawTempFile && rawTempFile.exists && rawTempFile.uri !== fileUri) {
        try {
          rawTempFile.delete();
        } catch {
          // Best-effort cleanup
        }
      }
    }
  }

  let shared = false;
  try {
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      throw new ExportPipelineError({
        code: 'EXP_SHARE_UNAVAILABLE',
        userTitle: 'Share sheet unavailable',
        userMessage: 'This device cannot open a share sheet right now. Try again in a moment.',
        canFallbackToCsv: req.format !== 'csv',
      });
    }
    await Sharing.shareAsync(fileUri, {
      mimeType,
      UTI: uti,
      dialogTitle: `Share ${fileName}`,
    });
    shared = true;
  } catch (err) {
    if (err instanceof ExportPipelineError) throw err;
    throw new ExportPipelineError({
      code: 'EXP_SHARE_FAILED',
      userTitle: 'Could not open share menu',
      userMessage: 'Your file was created, but sharing was interrupted. Please tap Retry.',
      canFallbackToCsv: req.format !== 'csv',
      cause: err,
    });
  }

  return {
    fileName,
    fileUri,
    count: transactions.length,
    truncatedCount,
    masked: hideAmounts,
    shared,
  };
}
