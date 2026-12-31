import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';

import { getCategoryMeta } from '@/constants/categories';
import { toLocalDateKey } from '@/store/app-store';
import type { PersistedAppState, Transaction } from '@/types/finance';
import { aggregatePeriodStats, filterTransactionsInRange } from '@/utils/analytics';
import { formatMinorUnits } from '@/utils/money';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export interface ExportRequest {
  state: PersistedAppState;
  format: ExportFormat;
  startDate: Date | null;
  endDate: Date | null;
  rangeLabel: string;
  currentNetWorthMinor: number;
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

function buildTransactionRows(state: PersistedAppState, transactions: Transaction[]) {
  const walletMap = new Map(state.wallets.map((w) => [w.id, w.name]));

  return transactions.map((tx) => {
    const d = new Date(tx.createdAt);
    const cat = getCategoryMeta(tx.categoryId, state.categories);
    const walletName = walletMap.get(tx.walletId) ?? tx.walletId;
    const destName = tx.destinationWalletId
      ? walletMap.get(tx.destinationWalletId) ?? tx.destinationWalletId
      : '';
    const signedMinor =
      tx.type === 'expense' ? -tx.amountMinor : tx.amountMinor;
    const formatted = formatMinorUnits(
      tx.type === 'transfer' ? tx.amountMinor : signedMinor,
      state.currencyCode,
      { showSign: tx.type !== 'transfer' }
    );
    const splitsText =
      tx.splits && tx.splits.length > 0
        ? tx.splits
            .map((sp) => {
              const spCat = getCategoryMeta(sp.categoryId, state.categories);
              return `${spCat.label}: ${formatMinorUnits(sp.amountMinor, state.currencyCode)}`;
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
      amountMinor: tx.type === 'transfer' ? tx.amountMinor : signedMinor,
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
  transactions: Transaction[]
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

  const rows = buildTransactionRows(state, transactions);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.date,
        r.time,
        r.type,
        r.category,
        r.account,
        r.destinationAccount,
        r.amountFormatted,
        r.amountMinor,
        r.currency,
        r.note,
        r.tags,
        r.reaction,
        r.splits,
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
  currentNetWorthMinor: number
): Uint8Array {
  const summary = aggregatePeriodStats(transactions);
  const rows = buildTransactionRows(state, transactions);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summaryAoa: (string | number)[][] = [
    ['Centsational Financial Report'],
    ['Period', rangeLabel],
    ['Generated', new Date().toISOString()],
    ['Currency', state.currencyCode],
    [],
    ['Metric', 'Formatted', 'Minor Units'],
    [
      'Total Income',
      formatMinorUnits(summary.totalIncomeMinor, state.currencyCode),
      summary.totalIncomeMinor,
    ],
    [
      'Total Expense',
      formatMinorUnits(summary.totalExpenseMinor, state.currencyCode),
      summary.totalExpenseMinor,
    ],
    [
      'Net Cashflow',
      formatMinorUnits(summary.netMinor, state.currencyCode, { showSign: true }),
      summary.netMinor,
    ],
    [
      'Current Net Worth',
      formatMinorUnits(currentNetWorthMinor, state.currencyCode),
      currentNetWorthMinor,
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
        cat.label,
        formatMinorUnits(item.amountMinor, state.currencyCode),
        item.amountMinor,
        `${pct}%`,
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
      r.type,
      r.category,
      r.account,
      r.destinationAccount,
      r.amountFormatted,
      r.amountMinor,
      r.currency,
      r.note,
      r.tags,
      r.reaction,
      r.splits,
    ]),
  ];
  const txSheet = XLSX.utils.aoa_to_sheet(txAoa);
  XLSX.utils.book_append_sheet(wb, txSheet, 'Transactions');

  // Sheet 3: Accounts
  const accountAoa: (string | number)[][] = [
    ['Account', 'Type', 'Balance (Formatted)', 'Balance (Minor Units)', 'Currency'],
    ...state.wallets.map((w) => [
      w.name,
      w.type,
      formatMinorUnits(w.balanceMinor, state.currencyCode),
      w.balanceMinor,
      state.currencyCode,
    ]),
  ];
  const accountSheet = XLSX.utils.aoa_to_sheet(accountAoa);
  XLSX.utils.book_append_sheet(wb, accountSheet, 'Accounts');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer | number[];
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

export function buildPdfHtml(
  state: PersistedAppState,
  transactions: Transaction[],
  rangeLabel: string,
  currentNetWorthMinor: number
): string {
  const summary = aggregatePeriodStats(transactions);
  const rows = buildTransactionRows(state, transactions).slice(0, 500);

  const catRowsHtml = summary.byCategory
    .map((item) => {
      const cat = getCategoryMeta(item.categoryId, state.categories);
      const pct =
        summary.totalExpenseMinor > 0
          ? Math.round((item.amountMinor / summary.totalExpenseMinor) * 100)
          : 0;
      return `
        <tr>
          <td>${escapeHtml(cat.label)}</td>
          <td class="num">${pct}%</td>
          <td class="num">${escapeHtml(formatMinorUnits(item.amountMinor, state.currencyCode))}</td>
        </tr>`;
    })
    .join('');

  const txRowsHtml = rows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.date)}</td>
        <td>${escapeHtml(r.type.toUpperCase())}</td>
        <td>${escapeHtml(r.category)}</td>
        <td>${escapeHtml(r.account)}${r.destinationAccount ? ` → ${escapeHtml(r.destinationAccount)}` : ''}</td>
        <td>${escapeHtml(r.note)}</td>
        <td class="num">${escapeHtml(r.amountFormatted)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #0A0A0A;
    background: #FFFFFF;
    margin: 28px;
    font-size: 12px;
    line-height: 1.45;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 2px solid #0A0A0A;
    padding-bottom: 12px;
    margin-bottom: 18px;
  }
  .brand { font-size: 20px; font-weight: 800; letter-spacing: -0.5px; }
  .meta { color: #52525B; font-size: 11px; text-align: right; }
  .kpis {
    display: flex;
    gap: 12px;
    margin-bottom: 20px;
  }
  .kpi {
    flex: 1;
    border: 1px solid #E4E4E7;
    background: #FAFAFA;
    border-radius: 8px;
    padding: 10px 12px;
  }
  .kpi-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: #71717A; }
  .kpi-val { font-size: 16px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #52525B; margin: 18px 0 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  th {
    text-align: left;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #71717A;
    border-bottom: 1px solid #D4D4D8;
    padding: 6px 6px;
  }
  td {
    padding: 6px 6px;
    border-bottom: 1px solid #F4F4F5;
    vertical-align: top;
  }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .footer { margin-top: 16px; font-size: 10px; color: #71717A; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Centsational</div>
      <div>Offline Personal Money Ledger</div>
    </div>
    <div class="meta">
      <div><strong>Period:</strong> ${escapeHtml(rangeLabel)}</div>
      <div><strong>Generated:</strong> ${escapeHtml(new Date().toLocaleDateString())}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Income</div>
      <div class="kpi-val">${escapeHtml(formatMinorUnits(summary.totalIncomeMinor, state.currencyCode))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Expense</div>
      <div class="kpi-val">${escapeHtml(formatMinorUnits(summary.totalExpenseMinor, state.currencyCode))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Net Cashflow</div>
      <div class="kpi-val">${escapeHtml(formatMinorUnits(summary.netMinor, state.currencyCode, { showSign: true }))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Net Worth</div>
      <div class="kpi-val">${escapeHtml(formatMinorUnits(currentNetWorthMinor, state.currencyCode))}</div>
    </div>
  </div>

  ${
    summary.byCategory.length > 0
      ? `<h2>Category Breakdown</h2>
         <table>
           <thead><tr><th>Category</th><th class="num">Share</th><th class="num">Spent</th></tr></thead>
           <tbody>${catRowsHtml}</tbody>
         </table>`
      : ''
  }

  <h2>Transactions (${rows.length})</h2>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Type</th>
        <th>Category</th>
        <th>Account</th>
        <th>Note</th>
        <th class="num">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${txRowsHtml || '<tr><td colspan="6">No transactions in this period.</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    Generated offline by Centsational • Zero-server local ledger • Amounts in ${escapeHtml(state.currencyCode)}
  </div>
</body>
</html>`;
}

export async function exportAndShareReport(req: ExportRequest): Promise<{ fileName: string; count: number }> {
  const transactions = resolveExportTransactions(
    req.state.transactions,
    req.startDate,
    req.endDate
  );
  const stamp = toLocalDateKey(new Date());
  const baseName = `centsational-${stamp}`;

  let fileUri = '';
  let fileName = '';
  let mimeType = 'text/csv';
  let uti = 'public.comma-separated-values-text';

  if (req.format === 'csv') {
    fileName = `${baseName}.csv`;
    const csv = buildCsvContent(req.state, transactions);
    const file = new File(Paths.cache, fileName);
    file.create({ overwrite: true });
    file.write(csv);
    fileUri = file.uri;
    mimeType = 'text/csv';
    uti = 'public.comma-separated-values-text';
  } else if (req.format === 'xlsx') {
    fileName = `${baseName}.xlsx`;
    const bytes = buildXlsxBytes(
      req.state,
      transactions,
      req.rangeLabel,
      req.currentNetWorthMinor
    );
    const file = new File(Paths.cache, fileName);
    file.create({ overwrite: true });
    file.write(bytes);
    fileUri = file.uri;
    mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    uti = 'org.openxmlformats.spreadsheetml.sheet';
  } else {
    fileName = `${baseName}.pdf`;
    const html = buildPdfHtml(
      req.state,
      transactions,
      req.rangeLabel,
      req.currentNetWorthMinor
    );
    const printed = await Print.printToFileAsync({ html });
    fileUri = printed.uri;
    mimeType = 'application/pdf';
    uti = 'com.adobe.pdf';
  }

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(fileUri, {
      mimeType,
      UTI: uti,
      dialogTitle: `Share ${fileName}`,
    });
  }

  return { fileName, count: transactions.length };
}
