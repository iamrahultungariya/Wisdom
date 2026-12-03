import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { db } from '../../db/dexie'
import { computeBalanceInPaise, formatPaise } from '../../lib/money'
import type { AccountKind, MoneyTransaction } from '../../types/domain'

export interface LedgerRow extends MoneyTransaction {
  runningBalanceInPaise: number
}

type QueryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; items: MoneyTransaction[] }

const LOADING_STATE: QueryState = { status: 'loading' }

export function useLedger(accountFilter: AccountKind | 'all') {
  const [retryTick, setRetryTick] = useState(0)

  const rawQueryState = useLiveQuery<QueryState>(async () => {
    try {
      const items = await db.transactions.toArray()
      return { status: 'ready', items }
    } catch (err) {
      return {
        status: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to load local ledger.',
      }
    }
  }, [retryTick])

  const queryState = rawQueryState ?? LOADING_STATE

  const retry = useCallback(() => {
    setRetryTick((t) => t + 1)
  }, [])

  const summary = useMemo(() => {
    if (queryState.status !== 'ready') {
      return {
        allItems: [] as MoneyTransaction[],
        rows: [] as LedgerRow[],
        netBalanceInPaise: 0,
        bankBalanceInPaise: 0,
        cashBalanceInPaise: 0,
        filteredCreditInPaise: 0,
        filteredDebitInPaise: 0,
        filteredNetInPaise: 0,
      }
    }

    const allItems = queryState.items
    const bankItems = allItems.filter((t) => t.account === 'bank')
    const cashItems = allItems.filter((t) => t.account === 'cash')

    const netBalanceInPaise = computeBalanceInPaise(allItems)
    const bankBalanceInPaise = computeBalanceInPaise(bankItems)
    const cashBalanceInPaise = computeBalanceInPaise(cashItems)

    const filtered =
      accountFilter === 'all'
        ? allItems
        : allItems.filter((t) => t.account === accountFilter)

    // Sort chronologically (oldest first) to compute accurate running balance
    const chronological = [...filtered].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date)
      return a.createdAt - b.createdAt
    })

    let running = 0
    let filteredCreditInPaise = 0
    let filteredDebitInPaise = 0
    const withRunning: LedgerRow[] = []

    for (const tx of chronological) {
      if (tx.type === 'credit') {
        running += tx.amountInPaise
        filteredCreditInPaise += tx.amountInPaise
      } else {
        running -= tx.amountInPaise
        filteredDebitInPaise += tx.amountInPaise
      }
      withRunning.push({
        ...tx,
        runningBalanceInPaise: running,
      })
    }

    // Display newest first
    const rows = withRunning.reverse()

    return {
      allItems,
      rows,
      netBalanceInPaise,
      bankBalanceInPaise,
      cashBalanceInPaise,
      filteredCreditInPaise,
      filteredDebitInPaise,
      filteredNetInPaise: running,
    }
  }, [queryState, accountFilter])

  const deleteTransaction = useCallback(async (tx: MoneyTransaction) => {
    await db.transactions.delete(tx.id)
    toast(`Deleted "${tx.note}"`, {
      description: `${formatPaise(tx.amountInPaise, { sign: tx.type })} · ${tx.date}`,
      action: {
        label: 'Undo',
        onClick: () => {
          void db.transactions.put(tx)
        },
      },
    })
  }, [])

  const importTransactions = useCallback(async (items: MoneyTransaction[]) => {
    if (items.length === 0) return
    await db.transactions.bulkPut(items)
  }, [])

  return {
    status: queryState.status,
    errorMessage: queryState.status === 'error' ? queryState.message : null,
    retry,
    ...summary,
    deleteTransaction,
    importTransactions,
  }
}
