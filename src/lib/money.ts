import type { TransactionType } from '../types/domain'

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/**
 * Converts a rupee decimal/string input (e.g. "1250.50") into integer paise.
 * Returns null if invalid or non-positive.
 */
export function parseRupeesToPaise(raw: string | number): number | null {
  const numeric = typeof raw === 'number' ? raw : Number(raw.replace(/,/g, '').trim())
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return null
  }
  const paise = Math.round(numeric * 100)
  return Number.isSafeInteger(paise) && paise > 0 ? paise : null
}

/**
 * Formats integer paise into Indian Rupee currency string (e.g. ₹1,250.00).
 */
export function formatPaise(
  amountInPaise: number,
  options?: { compact?: boolean; sign?: TransactionType },
): string {
  const rupees = amountInPaise / 100
  const formatted = options?.compact
    ? inrCompactFormatter.format(Math.abs(rupees))
    : inrFormatter.format(Math.abs(rupees))

  if (options?.sign === 'credit') return `+${formatted}`
  if (options?.sign === 'debit') return `-${formatted}`
  if (amountInPaise < 0) return `-${formatted}`
  return formatted
}

/**
 * Computes net balance in paise from a list of transactions.
 */
export function computeBalanceInPaise(
  transactions: ReadonlyArray<{ type: TransactionType; amountInPaise: number }>,
): number {
  let balance = 0
  for (const tx of transactions) {
    balance += tx.type === 'credit' ? tx.amountInPaise : -tx.amountInPaise
  }
  return balance
}
