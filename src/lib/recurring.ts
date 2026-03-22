import { parseISO, format, addDays, isAfter, getDaysInMonth, subDays } from 'date-fns'
import type { RecurringRule, Transaction } from '../types'

const nanoid = () => Math.random().toString(36).slice(2, 11) + Date.now().toString(36)

/**
 * Advance `current` by one recurrence interval.
 * `anchorDay` = day-of-month from startDate (e.g. 31)
 * `anchorMonth` = month from startDate (0-indexed, for yearly rules)
 */
function nextOccurrence(
  current: Date,
  frequency: RecurringRule['frequency'],
  anchorDay: number,
  anchorMonth: number
): Date {
  switch (frequency) {
    case 'weekly':
      return addDays(current, 7)

    case 'monthly': {
      // Move to the same anchor day in the next calendar month
      const nextMonth = current.getMonth() === 11 ? 0 : current.getMonth() + 1
      const nextYear = current.getMonth() === 11 ? current.getFullYear() + 1 : current.getFullYear()
      const maxDay = getDaysInMonth(new Date(nextYear, nextMonth, 1))
      return new Date(nextYear, nextMonth, Math.min(anchorDay, maxDay))
    }

    case 'yearly': {
      const nextYear = current.getFullYear() + 1
      const maxDay = getDaysInMonth(new Date(nextYear, anchorMonth, 1))
      return new Date(nextYear, anchorMonth, Math.min(anchorDay, maxDay))
    }
  }
}

/**
 * Generate all Transaction instances for a RecurringRule from its startDate
 * up to (and including) `upToDate`, skipping any dates already generated
 * (i.e., those on or before `rule.lastGeneratedDate`).
 */
export function generateRecurringTransactions(
  rule: RecurringRule,
  upToDate: string
): Transaction[] {
  if (!rule.isActive) return []

  const upTo = parseISO(upToDate)
  const start = parseISO(rule.startDate)
  const anchorDay = start.getDate()
  const anchorMonth = start.getMonth()

  // lastGeneratedDate is '' on brand-new rules → treat as one day before startDate
  // so the first occurrence (startDate itself) is always included
  const lastGenerated = rule.lastGeneratedDate
    ? parseISO(rule.lastGeneratedDate)
    : subDays(start, 1)

  const generated: Transaction[] = []
  let current = start

  while (!isAfter(current, upTo)) {
    // Only include occurrences strictly after the last generated date
    if (isAfter(current, lastGenerated)) {
      const dateStr = format(current, 'yyyy-MM-dd')
      generated.push({
        id: `rec-${rule.id}-${dateStr}-${nanoid()}`,
        date: dateStr,
        type: rule.type,
        category: rule.category,
        description: rule.description,
        amount: rule.amount,
        createdAt: new Date().toISOString(),
        isRecurring: true,
        recurringRuleId: rule.id
      })
    }

    const next = nextOccurrence(current, rule.frequency, anchorDay, anchorMonth)
    // Guard against infinite loop (should never happen, but be safe)
    if (!isAfter(next, current)) break
    current = next
  }

  return generated
}
