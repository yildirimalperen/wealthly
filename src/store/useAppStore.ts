import { create } from 'zustand'
import { format, subDays, parseISO } from 'date-fns'
import { storage } from '../storage'
import type {
  Transaction,
  Asset,
  AssetPosition,
  AssetValuation,
  Liability,
  AssetSnapshot,
  Goal,
  AppSettings,
  AppStore,
  RecurringRule,
  GoldUnit
} from '../types'
import { GOLD_UNIT_TO_GRAM } from '../types'
import { generateRecurringTransactions } from '../lib/recurring'
import { getTotalAssetsAtDate, recalcCurrentValue } from '../lib/assetCalculations'

interface AppState extends AppStore {
  isLoaded: boolean

  // Load / persist
  loadFromStore: () => Promise<void>
  persistToStore: () => Promise<void>

  // Transactions
  addTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => void
  deleteTransaction: (id: string) => void
  updateTransaction: (id: string, t: Partial<Transaction>) => void

  // Asset Positions
  addAssetPosition: (p: Omit<AssetPosition, 'id' | 'createdAt'>) => void
  updateAssetPosition: (id: string, p: Partial<AssetPosition>) => void
  deleteAssetPosition: (id: string) => void   // also removes all valuations for this position

  // Asset Valuations
  addAssetValuation: (positionId: string, date: string, value: number) => void
  deleteAssetValuation: (id: string) => void
  // Bulk gold update — one valuation per gold position, recalculates from gram price
  bulkUpdateGoldPositions: (unit: GoldUnit, pricePerUnit: number) => void

  // Liabilities
  addLiability: (l: Omit<Liability, 'id' | 'updatedAt'>) => void
  updateLiability: (id: string, l: Partial<Liability>) => void
  deleteLiability: (id: string) => void

  // Goals
  addGoal: (g: Omit<Goal, 'id' | 'createdAt'>) => void
  updateGoal: (id: string, g: Partial<Goal>) => void
  deleteGoal: (id: string) => void

  // Recurring rules
  addRecurringRule: (rule: Omit<RecurringRule, 'id' | 'createdAt' | 'lastGeneratedDate'>) => void
  updateRecurringRule: (id: string, data: Partial<RecurringRule>) => void
  deleteRecurringRule: (id: string, deleteTransactions: boolean) => void
  processRecurringRules: () => void

  // Settings
  updateSettings: (s: Partial<AppSettings>) => void

  // Computed
  getTotalAssets: () => number
  getTotalLiabilities: () => number
  getNetWorth: () => number
  getMonthlyIncome: (year: number, month: number) => number
  getMonthlyExpenses: (year: number, month: number) => number
  getSavingsRate: (year: number, month: number) => number
}

const nanoid = () => Math.random().toString(36).slice(2, 11) + Date.now().toString(36)

const defaultSettings: AppSettings = {
  currency: 'TRY',
  theme: 'dark',
  userName: 'Kullanıcı'
}

export const useAppStore = create<AppState>((set, get) => ({
  transactions: [],
  assetPositions: [],
  assetValuations: [],
  liabilities: [],
  assetSnapshots: [],
  goals: [],
  recurringRules: [],
  settings: defaultSettings,
  isLoaded: false,

  loadFromStore: async () => {
    try {
      const today = format(new Date(), 'yyyy-MM-dd')

      // ── Migration: convert legacy `assets` array → assetPositions ───────────
      const legacyAssets = storage.get<Asset[]>('assets', [])
      let assetPositions = storage.get<AssetPosition[]>('assetPositions', [])
      let assetValuations = storage.get<AssetValuation[]>('assetValuations', [])

      if (legacyAssets.length > 0 && assetPositions.length === 0) {
        assetPositions = legacyAssets.map((a) => ({
          id: a.id,
          name: a.name,
          category: a.category,
          purchaseDate: a.date || (a.updatedAt ? a.updatedAt.split('T')[0] : today),
          purchaseValue: a.currentValue,
          currentValue: a.currentValue,
          createdAt: a.updatedAt ?? new Date().toISOString()
        }))
        storage.set('assetPositions', assetPositions)
        storage.set('assetValuations', assetValuations)
        storage.remove('assets')
      }

      set({
        transactions: storage.get<Transaction[]>('transactions', []),
        assetPositions,
        assetValuations,
        liabilities: storage.get<Liability[]>('liabilities', []),
        assetSnapshots: storage.get<AssetSnapshot[]>('assetSnapshots', []),
        goals: storage.get<Goal[]>('goals', []),
        recurringRules: storage.get<RecurringRule[]>('recurringRules', []),
        settings: storage.get<AppSettings>('settings', defaultSettings),
        isLoaded: true
      })
    } catch {
      set({ isLoaded: true })
    }
  },

  persistToStore: async () => {
    const {
      transactions, assetPositions, assetValuations, liabilities,
      assetSnapshots, goals, settings, recurringRules
    } = get()
    storage.set('transactions', transactions)
    storage.set('assetPositions', assetPositions)
    storage.set('assetValuations', assetValuations)
    storage.set('liabilities', liabilities)
    storage.set('assetSnapshots', assetSnapshots)
    storage.set('goals', goals)
    storage.set('settings', settings)
    storage.set('recurringRules', recurringRules)
  },

  // ── Transactions ─────────────────────────────────────────────────────────────
  addTransaction: (t) => {
    const newT: Transaction = { ...t, id: nanoid(), createdAt: new Date().toISOString() }
    set((s) => ({ transactions: [...s.transactions, newT] }))
    get().persistToStore()
  },
  deleteTransaction: (id) => {
    set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) }))
    get().persistToStore()
  },
  updateTransaction: (id, data) => {
    set((s) => ({
      transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...data } : t))
    }))
    get().persistToStore()
  },

  // ── Asset Positions ───────────────────────────────────────────────────────────
  addAssetPosition: (p) => {
    const pos: AssetPosition = { ...p, id: nanoid(), createdAt: new Date().toISOString() }
    set((s) => ({ assetPositions: [...s.assetPositions, pos] }))
    get().persistToStore()
  },

  updateAssetPosition: (id, data) => {
    set((s) => ({
      assetPositions: s.assetPositions.map((p) =>
        p.id === id ? { ...p, ...data } : p
      )
    }))
    get().persistToStore()
  },

  deleteAssetPosition: (id) => {
    set((s) => ({
      assetPositions: s.assetPositions.filter((p) => p.id !== id),
      assetValuations: s.assetValuations.filter((v) => v.positionId !== id)
    }))
    get().persistToStore()
  },

  // ── Asset Valuations ──────────────────────────────────────────────────────────
  addAssetValuation: (positionId, date, value) => {
    const newVal: AssetValuation = {
      id: nanoid(),
      positionId,
      date,
      value,
      createdAt: new Date().toISOString()
    }
    set((s) => {
      const newValuations = [...s.assetValuations, newVal]
      // Recalc currentValue for the affected position
      const newPositions = s.assetPositions.map((p) =>
        p.id === positionId
          ? { ...p, currentValue: recalcCurrentValue(p, newValuations) }
          : p
      )
      return { assetValuations: newValuations, assetPositions: newPositions }
    })
    get().persistToStore()
  },

  bulkUpdateGoldPositions: (unit, pricePerUnit) => {
    const { assetPositions, assetValuations } = get()
    const today = format(new Date(), 'yyyy-MM-dd')
    const pricePerGram = pricePerUnit / GOLD_UNIT_TO_GRAM[unit]
    const newValuations: AssetValuation[] = []

    const updatedPositions = assetPositions.map((p) => {
      // Only update gold positions that have the unit system applied
      if (p.category !== 'gold' || !p.goldUnit || p.goldQuantity == null) return p
      const posGrams = p.goldQuantity * GOLD_UNIT_TO_GRAM[p.goldUnit]
      const newValue = Math.round(posGrams * pricePerGram * 100) / 100
      newValuations.push({
        id: nanoid(),
        positionId: p.id,
        date: today,
        value: newValue,
        createdAt: new Date().toISOString()
      })
      return { ...p, currentValue: newValue }
    })

    set({ assetPositions: updatedPositions, assetValuations: [...assetValuations, ...newValuations] })
    get().persistToStore()
  },

  deleteAssetValuation: (id) => {
    set((s) => {
      const val = s.assetValuations.find((v) => v.id === id)
      const newValuations = s.assetValuations.filter((v) => v.id !== id)
      if (!val) return { assetValuations: newValuations }
      const newPositions = s.assetPositions.map((p) =>
        p.id === val.positionId
          ? { ...p, currentValue: recalcCurrentValue(p, newValuations) }
          : p
      )
      return { assetValuations: newValuations, assetPositions: newPositions }
    })
    get().persistToStore()
  },

  // ── Liabilities ───────────────────────────────────────────────────────────────
  addLiability: (l) => {
    const newL: Liability = { ...l, id: nanoid(), updatedAt: new Date().toISOString() }
    set((s) => ({ liabilities: [...s.liabilities, newL] }))
    get().persistToStore()
  },
  updateLiability: (id, data) => {
    set((s) => ({
      liabilities: s.liabilities.map((l) =>
        l.id === id ? { ...l, ...data, updatedAt: new Date().toISOString() } : l
      )
    }))
    get().persistToStore()
  },
  deleteLiability: (id) => {
    set((s) => ({ liabilities: s.liabilities.filter((l) => l.id !== id) }))
    get().persistToStore()
  },

  // ── Goals ─────────────────────────────────────────────────────────────────────
  addGoal: (g) => {
    const newG: Goal = { ...g, id: nanoid(), createdAt: new Date().toISOString() }
    set((s) => ({ goals: [...s.goals, newG] }))
    get().persistToStore()
  },
  updateGoal: (id, data) => {
    set((s) => ({
      goals: s.goals.map((g) => (g.id === id ? { ...g, ...data } : g))
    }))
    get().persistToStore()
  },
  deleteGoal: (id) => {
    set((s) => ({ goals: s.goals.filter((g) => g.id !== id) }))
    get().persistToStore()
  },

  // ── Recurring Rules ───────────────────────────────────────────────────────────
  addRecurringRule: (ruleData) => {
    const today = format(new Date(), 'yyyy-MM-dd')
    const lastGeneratedDate = format(subDays(parseISO(ruleData.startDate), 1), 'yyyy-MM-dd')
    const rule: RecurringRule = {
      ...ruleData,
      id: nanoid(),
      createdAt: new Date().toISOString(),
      lastGeneratedDate
    }
    const newTransactions = generateRecurringTransactions(rule, today)
    const updatedRule: RecurringRule = { ...rule, lastGeneratedDate: today }
    set((s) => ({
      recurringRules: [...s.recurringRules, updatedRule],
      transactions: [...s.transactions, ...newTransactions]
    }))
    get().persistToStore()
  },

  updateRecurringRule: (id, data) => {
    set((s) => ({
      recurringRules: s.recurringRules.map((r) => (r.id === id ? { ...r, ...data } : r))
    }))
    get().persistToStore()
  },

  deleteRecurringRule: (id, deleteTransactions) => {
    set((s) => ({
      recurringRules: s.recurringRules.filter((r) => r.id !== id),
      transactions: deleteTransactions
        ? s.transactions.filter((t) => t.recurringRuleId !== id)
        : s.transactions
    }))
    get().persistToStore()
  },

  processRecurringRules: () => {
    const { recurringRules, transactions } = get()
    if (recurringRules.length === 0) return
    const today = format(new Date(), 'yyyy-MM-dd')
    const allNew: Transaction[] = []
    const updatedRules = recurringRules.map((rule) => {
      if (!rule.isActive) return rule
      if (rule.lastGeneratedDate === today) return rule
      const newTxs = generateRecurringTransactions(rule, today)
      allNew.push(...newTxs)
      return { ...rule, lastGeneratedDate: today }
    })
    const hasNewTx = allNew.length > 0
    const rulesChanged = updatedRules.some((r, i) => r.lastGeneratedDate !== recurringRules[i].lastGeneratedDate)
    if (hasNewTx || rulesChanged) {
      set({
        transactions: hasNewTx ? [...transactions, ...allNew] : transactions,
        recurringRules: updatedRules
      })
      get().persistToStore()
    }
  },

  // ── Settings ──────────────────────────────────────────────────────────────────
  updateSettings: (s) => {
    set((state) => ({ settings: { ...state.settings, ...s } }))
    get().persistToStore()
  },

  // ── Computed helpers ──────────────────────────────────────────────────────────
  getTotalAssets: () =>
    getTotalAssetsAtDate(get().assetPositions, get().assetValuations, new Date()),

  getTotalLiabilities: () =>
    get().liabilities.reduce((sum, l) => sum + l.amount, 0),

  getNetWorth: () => get().getTotalAssets() - get().getTotalLiabilities(),

  getMonthlyIncome: (year, month) =>
    get()
      .transactions.filter((t) => {
        const d = new Date(t.date)
        return t.type === 'income' && d.getFullYear() === year && d.getMonth() + 1 === month
      })
      .reduce((sum, t) => sum + t.amount, 0),

  getMonthlyExpenses: (year, month) =>
    get()
      .transactions.filter((t) => {
        const d = new Date(t.date)
        return t.type === 'expense' && d.getFullYear() === year && d.getMonth() + 1 === month
      })
      .reduce((sum, t) => sum + t.amount, 0),

  getSavingsRate: (year, month) => {
    const income = get().getMonthlyIncome(year, month)
    const expenses = get().getMonthlyExpenses(year, month)
    if (income === 0) return 0
    return Math.max(0, ((income - expenses) / income) * 100)
  }
}))
