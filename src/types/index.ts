export interface Transaction {
  id: string
  date: string // ISO date
  type: 'income' | 'expense'
  category: string
  description: string
  amount: number // in TRY
  createdAt: string
  isRecurring?: boolean
  recurringRuleId?: string
}

export interface RecurringRule {
  id: string
  type: 'income' | 'expense'
  category: string
  description: string
  amount: number
  frequency: 'monthly' | 'weekly' | 'yearly'
  startDate: string       // ISO date — anchor date
  lastGeneratedDate: string // ISO date — last date generated up to
  isActive: boolean
  createdAt: string
}

/** @deprecated kept only for one-time migration from old store data */
export interface Asset {
  id: string
  name: string
  category: AssetCategory
  currentValue: number
  date: string
  updatedAt: string
}

export type AssetCategory = 'cash_try' | 'cash_usd' | 'cash_eur' | 'gold' | 'stocks' | 'real_estate' | 'crypto' | 'other'

export type GoldUnit = 'gram' | 'ceyrek' | 'yarim' | 'tam'

/** Gram-equivalents for each gold unit (fixed physical constants). */
export const GOLD_UNIT_TO_GRAM: Record<GoldUnit, number> = {
  gram:   1,
  ceyrek: 1.75,
  yarim:  3.5,
  tam:    7.0
}

export const GOLD_UNIT_LABELS: Record<GoldUnit, string> = {
  gram:   'Gram',
  ceyrek: 'Çeyrek',
  yarim:  'Yarım',
  tam:    'Tam'
}

/** A single purchased holding — its purchaseValue never changes. */
export interface AssetPosition {
  id: string
  name: string
  category: AssetCategory
  purchaseDate: string   // ISO date — when this was bought
  purchaseValue: number  // original cost in TRY, immutable
  currentValue: number   // latest known value (updated when a valuation is added)
  createdAt: string
  // Gold-specific — only present when category === 'gold'
  goldUnit?: GoldUnit
  goldQuantity?: number  // how many units purchased
  goldUnitPrice?: number // purchase price per unit in TRY
}

/** A user-recorded market-value update for an existing position. */
export interface AssetValuation {
  id: string
  positionId: string    // references AssetPosition.id
  date: string          // ISO date of this valuation
  value: number         // TRY value at this date
  createdAt: string
}

export interface Liability {
  id: string
  name: string
  amount: number
  updatedAt: string
}

export interface AssetSnapshot {
  date: string
  totalAssets: number
  totalLiabilities: number
  netWorth: number
}

export interface Goal {
  id: string
  title: string
  type: 'net_worth' | 'savings_monthly' | 'custom'
  targetAmount: number
  currentAmount: number
  targetDate?: string
  createdAt: string
}

export interface AppSettings {
  currency: string
  theme: 'dark' | 'light'
  userName: string
}

export interface AppStore {
  transactions: Transaction[]
  assetPositions: AssetPosition[]
  assetValuations: AssetValuation[]
  liabilities: Liability[]
  assetSnapshots: AssetSnapshot[]   // kept for export/import compat; not used for live calcs
  goals: Goal[]
  settings: AppSettings
  recurringRules: RecurringRule[]
}

export const FREQUENCY_OPTIONS = [
  { value: 'monthly', label: 'Aylık', icon: '📅' },
  { value: 'weekly', label: 'Haftalık', icon: '📅' },
  { value: 'yearly', label: 'Yıllık', icon: '📅' }
] as const

export type Tab = 'dashboard' | 'transactions' | 'investments' | 'goals' | 'reports' | 'settings'

export const INCOME_CATEGORIES = [
  { value: 'salary', label: 'Maaş', icon: '💼' },
  { value: 'freelance', label: 'Serbest Çalışma', icon: '💻' },
  { value: 'rental', label: 'Kira Geliri', icon: '🏠' },
  { value: 'dividend', label: 'Temettü', icon: '📈' },
  { value: 'other', label: 'Diğer', icon: '💰' }
] as const

export const EXPENSE_CATEGORIES = [
  { value: 'housing', label: 'Konut', icon: '🏠' },
  { value: 'food', label: 'Yiyecek', icon: '🍔' },
  { value: 'transport', label: 'Ulaşım', icon: '🚗' },
  { value: 'health', label: 'Sağlık', icon: '🏥' },
  { value: 'entertainment', label: 'Eğlence', icon: '🎬' },
  { value: 'clothing', label: 'Giyim', icon: '👕' },
  { value: 'education', label: 'Eğitim', icon: '📚' },
  { value: 'subscriptions', label: 'Abonelikler', icon: '📱' },
  { value: 'other', label: 'Diğer', icon: '💳' }
] as const

export const ASSET_CATEGORIES: Array<{ value: AssetCategory; label: string; icon: string; color: string }> = [
  { value: 'cash_try', label: 'Nakit (TRY)', icon: '💵', color: '#10B981' },
  { value: 'cash_usd', label: 'Nakit (USD)', icon: '💵', color: '#6366F1' },
  { value: 'cash_eur', label: 'Nakit (EUR)', icon: '💵', color: '#8B5CF6' },
  { value: 'gold', label: 'Altın', icon: '🥇', color: '#F59E0B' },
  { value: 'stocks', label: 'Hisse Senetleri', icon: '📈', color: '#3B82F6' },
  { value: 'real_estate', label: 'Gayrimenkul', icon: '🏘️', color: '#EC4899' },
  { value: 'crypto', label: 'Kripto Para', icon: '₿', color: '#F97316' },
  { value: 'other', label: 'Diğer', icon: '💼', color: '#64748B' }
]
