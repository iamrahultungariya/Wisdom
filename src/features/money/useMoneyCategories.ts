import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo } from 'react'
import { db } from '../../db/dexie'
import { useAppStore } from '../../store/useAppStore'
import type { MoneyCategoryRecord } from '../../types/domain'
import type { CategoryIconId, MoneyCategoryItem } from './categoryIcons'

let legacyMigrated = false

/**
 * Reads custom Money categories from Dexie (`db.moneyCategories`) so they sync
 * across devices via Supabase, and one-time migrates any legacy localStorage
 * categories from `useAppStore`.
 */
export function useMoneyCategories() {
  const legacyCategories = useAppStore((s) => s.customMoneyCategories)
  const deleteLegacyCategory = useAppStore((s) => s.deleteCustomMoneyCategory)

  useEffect(() => {
    if (legacyMigrated || legacyCategories.length === 0) return
    legacyMigrated = true

    void (async () => {
      const existing = await db.moneyCategories.toArray()
      const existingNames = new Set(
        existing.map((c) => c.name.trim().toLowerCase()),
      )
      const now = Date.now()
      const toInsert: MoneyCategoryRecord[] = []

      for (const item of legacyCategories) {
        if (!existingNames.has(item.name.trim().toLowerCase())) {
          toInsert.push({
            id: item.id,
            name: item.name.trim(),
            icon: item.icon,
            createdAt: now,
            updatedAt: now,
          })
        }
      }

      if (toInsert.length > 0) {
        await db.moneyCategories.bulkPut(toInsert)
      }
      for (const item of legacyCategories) {
        deleteLegacyCategory(item.id)
      }
    })()
  }, [legacyCategories, deleteLegacyCategory])

  const records = useLiveQuery(() => db.moneyCategories.toArray(), [], [])

  const customMoneyCategories: MoneyCategoryItem[] = useMemo(() => {
    const sorted = [...records].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    )
    return sorted.map((r) => ({
      id: r.id,
      name: r.name,
      icon: r.icon as CategoryIconId,
      builtIn: false,
    }))
  }, [records])

  const addCustomMoneyCategory = useCallback(
    async (name: string, icon: CategoryIconId): Promise<MoneyCategoryItem> => {
      const trimmed = name.trim()
      const now = Date.now()
      const all = await db.moneyCategories.toArray()
      const existing = all.find(
        (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase(),
      )

      const record: MoneyCategoryRecord = existing
        ? { ...existing, name: trimmed, icon, updatedAt: now }
        : {
            id: `custom-${crypto.randomUUID()}`,
            name: trimmed,
            icon,
            createdAt: now,
            updatedAt: now,
          }

      await db.moneyCategories.put(record)
      return {
        id: record.id,
        name: record.name,
        icon: record.icon as CategoryIconId,
        builtIn: false,
      }
    },
    [],
  )

  const deleteCustomMoneyCategory = useCallback(async (id: string) => {
    await db.moneyCategories.delete(id)
  }, [])

  return {
    customMoneyCategories,
    addCustomMoneyCategory,
    deleteCustomMoneyCategory,
  }
}
