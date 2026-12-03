import Dexie, { type EntityTable } from 'dexie'
import type {
  CalendarPlan,
  MoneyTransaction,
  PostItem,
  ScheduleBlock,
} from '../types/domain'

class WisdomDatabase extends Dexie {
  transactions!: EntityTable<MoneyTransaction, 'id'>
  scheduleBlocks!: EntityTable<ScheduleBlock, 'id'>
  calendarPlans!: EntityTable<CalendarPlan, 'id'>
  posts!: EntityTable<PostItem, 'id'>

  constructor() {
    super('wisdom_personal_os')
    this.version(1).stores({
      transactions: 'id, date, type, account, category, createdAt',
      scheduleBlocks: 'id, date, startTime, completed, createdAt',
      calendarPlans: 'id, date, kind, completed, createdAt',
      posts: 'id, status, platform, scheduledDate, updatedAt, createdAt',
    })
  }
}

export const db = new WisdomDatabase()
