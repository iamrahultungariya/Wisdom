import { db } from '../../db/dexie'
import type {
  VisionBoard,
  VisionNode,
  VisionNodeType,
  VisionTimelineStage,
} from '../../types/domain'

export const BOARD_CATEGORY_PRESETS = [
  { label: 'Dream Life', color: '#EEF0F2' },
  { label: 'Career', color: '#E8EEF5' },
  { label: 'Financial Freedom', color: '#E9F2EC' },
  { label: 'Health', color: '#F3ECE8' },
  { label: 'Relationships', color: '#F5EBF0' },
  { label: 'Future Self', color: '#EEEAF5' },
] as const

export const TIMELINE_STAGES: Array<{
  id: VisionTimelineStage
  label: string
  hint: string
}> = [
  { id: 'someday', label: 'Someday', hint: 'Long-term dreams & possibilities' },
  { id: 'this_year', label: 'This Year', hint: 'Major milestones for the year' },
  { id: 'next_90_days', label: 'Next 90 Days', hint: 'Quarterly focus targets' },
  { id: 'working_on', label: 'Working On', hint: 'Active right now' },
  { id: 'achieved', label: 'Achieved', hint: 'Moved to My Achievements' },
]

export const STICKY_COLORS = [
  {
    id: 'cream',
    bg: '#F7F3D7',
    text: '#1C1C1C',
    border: '#E5DEC0',
    darkBg: '#2A261B',
    darkText: '#F4F4F6',
    darkBorder: '#443E2B',
  },
  {
    id: 'sage',
    bg: '#E4F0E6',
    text: '#1C1C1C',
    border: '#C9DFCD',
    darkBg: '#1C2A21',
    darkText: '#F4F4F6',
    darkBorder: '#2D4636',
  },
  {
    id: 'sky',
    bg: '#E4EEF7',
    text: '#1C1C1C',
    border: '#C7DAEC',
    darkBg: '#1C2633',
    darkText: '#F4F4F6',
    darkBorder: '#2C3D52',
  },
  {
    id: 'blush',
    bg: '#F6E5E8',
    text: '#1C1C1C',
    border: '#E4C9CE',
    darkBg: '#2D1F24',
    darkText: '#F4F4F6',
    darkBorder: '#4A3139',
  },
  {
    id: 'lavender',
    bg: '#ECE7F6',
    text: '#1C1C1C',
    border: '#D5CBEB',
    darkBg: '#252031',
    darkText: '#F4F4F6',
    darkBorder: '#3C3352',
  },
] as const

export function getDefaultDimensions(type: VisionNodeType): {
  width: number
  height: number
} {
  switch (type) {
    case 'sticky':
      return { width: 220, height: 180 }
    case 'richtext':
      return { width: 280, height: 220 }
    case 'image':
      return { width: 260, height: 220 }
    case 'audio':
    case 'voicenote':
      return { width: 260, height: 112 }
    case 'goal':
      return { width: 280, height: 230 }
    case 'frame':
      return { width: 460, height: 360 }
    case 'link':
      return { width: 260, height: 140 }
    case 'drawing':
      return { width: 260, height: 200 }
  }
}

export async function ensureDefaultVisionBoard(): Promise<VisionBoard> {
  const existing = await db.visionBoards.orderBy('createdAt').toArray()
  if (existing.length > 0) return existing[0]

  const now = Date.now()
  const board: VisionBoard = {
    id: `board-${crypto.randomUUID()}`,
    title: 'Dream Life',
    category: 'Dream Life',
    coverColor: '#EEF0F2',
    viewport: { x: 80, y: 60, zoom: 1 },
    createdAt: now,
    updatedAt: now,
  }
  await db.visionBoards.put(board)

  const seedNodes: VisionNode[] = [
    {
      id: `vnode-${crypto.randomUUID()}`,
      boardId: board.id,
      type: 'sticky',
      x: 40,
      y: 40,
      width: 240,
      height: 190,
      zIndex: 1,
      locked: false,
      timelineStage: 'working_on',
      linkedHabitIds: [],
      data: {
        title: 'North Star',
        text: 'Design a calm, meaningful life where my daily actions match my long-term vision.',
        color: 'cream',
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `vnode-${crypto.randomUUID()}`,
      boardId: board.id,
      type: 'goal',
      x: 330,
      y: 40,
      width: 280,
      height: 220,
      zIndex: 2,
      locked: false,
      timelineStage: 'next_90_days',
      linkedHabitIds: [],
      data: {
        title: 'Build my first meaningful milestone',
        targetDate: '',
        milestones: [
          { id: 'm1', title: 'Define clear weekly focus', done: true },
          { id: 'm2', title: 'Stay consistent for 30 days', done: false },
        ],
        progress: 50,
      },
      createdAt: now,
      updatedAt: now,
    },
  ]

  await db.visionNodes.bulkPut(seedNodes)
  return board
}
