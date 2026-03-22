import { parseISO, isAfter, isValid, endOfMonth } from 'date-fns'
import type { AssetPosition, AssetValuation } from '../types'

/**
 * Current value of a single position at `targetDate`.
 *
 * Resolution order:
 *  1. Most-recent AssetValuation with date ≤ targetDate → its `value`
 *  2. No valuation but purchaseDate ≤ targetDate        → `purchaseValue`
 *  3. Position didn't exist yet                          → 0
 */
export function getPositionValueAtDate(
  position: AssetPosition,
  valuations: AssetValuation[],
  targetDate: Date
): number {
  const pd = parseISO(position.purchaseDate)
  if (!isValid(pd) || isAfter(pd, targetDate)) return 0

  const relevant = valuations
    .filter((v) => v.positionId === position.id && isValid(parseISO(v.date)))
    .filter((v) => !isAfter(parseISO(v.date), targetDate))
    .sort((a, b) => b.date.localeCompare(a.date))

  return relevant.length > 0 ? relevant[0].value : position.purchaseValue
}

/**
 * Sum of all position values at `targetDate`.
 * No deduplication required — each AssetPosition is a distinct holding.
 */
export function getTotalAssetsAtDate(
  positions: AssetPosition[],
  valuations: AssetValuation[],
  targetDate: Date
): number {
  return positions.reduce((sum, p) => sum + getPositionValueAtDate(p, valuations, targetDate), 0)
}

/**
 * Build a time-series of total portfolio value.
 * One data point per unique date across all purchase dates and valuation dates.
 * Result sorted ascending by date.
 */
export function getAssetHistoryTimeline(
  positions: AssetPosition[],
  valuations: AssetValuation[]
): Array<{ date: string; totalAssets: number }> {
  const allDates = [
    ...positions.map((p) => p.purchaseDate),
    ...valuations.map((v) => v.date)
  ].filter((d) => isValid(parseISO(d)))

  const uniqueDates = [...new Set(allDates)].sort()
  if (uniqueDates.length === 0) return []

  return uniqueDates.map((dateStr) => {
    const upTo = new Date(parseISO(dateStr))
    upTo.setHours(23, 59, 59, 999)
    return { date: dateStr, totalAssets: getTotalAssetsAtDate(positions, valuations, upTo) }
  })
}

/**
 * Portfolio value at the end of a given calendar month.
 */
export function getPortfolioValueAtEndOfMonth(
  positions: AssetPosition[],
  valuations: AssetValuation[],
  monthDate: Date
): number {
  return getTotalAssetsAtDate(positions, valuations, endOfMonth(monthDate))
}

/**
 * Recalculate a position's currentValue from its remaining valuations.
 * Call this after adding or deleting a valuation.
 * Returns the most recent valuation value, or purchaseValue if none exist.
 */
export function recalcCurrentValue(
  position: AssetPosition,
  valuations: AssetValuation[]
): number {
  const posValuations = valuations
    .filter((v) => v.positionId === position.id && isValid(parseISO(v.date)))
    .sort((a, b) => b.date.localeCompare(a.date))
  return posValuations.length > 0 ? posValuations[0].value : position.purchaseValue
}
