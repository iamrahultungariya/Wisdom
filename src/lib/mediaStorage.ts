import { useEffect, useState } from 'react'
import { db } from '../db/dexie'
import type { MediaBlobRecord } from '../types/domain'

export async function saveMediaBlob(
  blob: Blob,
  fileName: string,
  durationMs?: number,
): Promise<MediaBlobRecord> {
  const record: MediaBlobRecord = {
    id: `media-${crypto.randomUUID()}`,
    mimeType: blob.type || 'application/octet-stream',
    blob,
    sizeBytes: blob.size,
    durationMs,
    fileName,
    createdAt: Date.now(),
  }
  await db.mediaBlobs.put(record)
  return record
}

export async function deleteMediaBlob(id: string): Promise<void> {
  await db.mediaBlobs.delete(id)
}

export function useMediaUrl(assetId?: string): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!assetId) return

    let cancelled = false
    let createdUrl: string | null = null

    void db.mediaBlobs.get(assetId).then((record) => {
      if (cancelled || !record) return
      createdUrl = URL.createObjectURL(record.blob)
      setUrl(createdUrl)
    })

    return () => {
      cancelled = true
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [assetId])

  return assetId ? url : null
}

export function formatDurationMs(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '0:00'
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}
