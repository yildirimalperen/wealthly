import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts'
import { Plus, Trash2, Download, RefreshCw, ChevronDown, ChevronUp, Pause, Play } from 'lucide-react'
import { format, startOfMonth, endOfMonth, isWithinInterval, parseISO } from 'date-fns'
import { tr } from 'date-fns/locale'
import { useAppStore } from '../store/useAppStore'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '../components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '../components/ui/dialog'
import { AddTransactionModal } from '../components/modals/AddTransactionModal'
import { formatCurrency, formatDate, formatShortCurrency, CHART_COLORS } from '../lib/utils'
import {
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  FREQUENCY_OPTIONS,
  type Transaction,
  type RecurringRule
} from '../types'

const months = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: format(new Date(2024, i, 1), 'MMMM', { locale: tr })
}))
const currentYear = new Date().getFullYear()
const years = Array.from({ length: 5 }, (_, i) => currentYear - i)

// ─────────────────────────────────────────────────────
// Recurring delete modal (3 choices)
// ─────────────────────────────────────────────────────
interface RecurringDeleteDialogState {
  open: boolean
  transactionId: string
}

function RecurringDeleteDialog({
  state,
  onClose,
  onDeleteSingle
}: {
  state: RecurringDeleteDialogState
  onClose: () => void
  onDeleteSingle: (id: string) => void
}) {
  return (
    <Dialog open={state.open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Tekrarlayan İşlem</DialogTitle>
        </DialogHeader>
        <p className="text-slate-300 text-sm">
          Bu işlem bir tekrarlayan kurala ait. Ne yapmak istersiniz?
        </p>
        <p className="text-slate-500 text-xs mt-1">
          Sadece bu tekil girişi silerseniz kural değişmez — gelecek dönemlerde bu giriş yeniden oluşturulmaz.
        </p>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            variant="destructive"
            onClick={() => {
              onDeleteSingle(state.transactionId)
              onClose()
            }}
          >
            Sadece Bu Girişi Sil
          </Button>
          <Button variant="outline" onClick={onClose}>
            İptal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────
export function Transactions() {
  const { transactions, deleteTransaction, recurringRules, deleteRecurringRule, updateRecurringRule } =
    useAppStore()

  const [addModalOpen, setAddModalOpen] = useState(false)
  const [addType, setAddType] = useState<'income' | 'expense'>('income')
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(currentYear)
  const [rulesExpanded, setRulesExpanded] = useState(false)
  const [recurringDeleteDialog, setRecurringDeleteDialog] = useState<RecurringDeleteDialogState>({
    open: false,
    transactionId: ''
  })

  const filtered = useMemo(() => {
    const start = startOfMonth(new Date(selectedYear, selectedMonth - 1))
    const end = endOfMonth(start)
    return transactions.filter((t) => isWithinInterval(parseISO(t.date), { start, end }))
  }, [transactions, selectedMonth, selectedYear])

  const income = filtered.filter((t) => t.type === 'income')
  const expenses = filtered.filter((t) => t.type === 'expense')
  const totalIncome = income.reduce((s, t) => s + t.amount, 0)
  const totalExpenses = expenses.reduce((s, t) => s + t.amount, 0)
  const net = totalIncome - totalExpenses

  const categoryBreakdown = useMemo(() => {
    const grouped: Record<string, number> = {}
    expenses.forEach((t) => {
      grouped[t.category] = (grouped[t.category] ?? 0) + t.amount
    })
    return Object.entries(grouped)
      .map(([cat, amount]) => {
        const info = EXPENSE_CATEGORIES.find((c) => c.value === cat)
        return { name: info?.label ?? cat, amount }
      })
      .sort((a, b) => b.amount - a.amount)
  }, [expenses])

  const getCategoryLabel = (type: 'income' | 'expense', cat: string) => {
    const cats = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
    const found = cats.find((c) => c.value === cat)
    return found ? `${found.icon} ${found.label}` : cat
  }

  const exportCSV = () => {
    const rows = [
      ['Tarih', 'Tür', 'Kategori', 'Açıklama', 'Tutar', 'Tekrarlayan'],
      ...filtered.map((t) => [
        formatDate(t.date),
        t.type === 'income' ? 'Gelir' : 'Gider',
        getCategoryLabel(t.type, t.category),
        t.description,
        t.amount.toString(),
        t.isRecurring ? 'Evet' : 'Hayır'
      ])
    ]
    const csv = rows.map((r) => r.join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `wealthos-${selectedYear}-${selectedMonth}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleTransactionDelete = (t: Transaction) => {
    if (t.isRecurring) {
      setRecurringDeleteDialog({ open: true, transactionId: t.id })
    } else {
      deleteTransaction(t.id)
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6 h-full overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Gelir / Gider</h1>
          <p className="text-slate-400 text-sm mt-0.5">Aylık harcama takibi</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download size={14} />
            CSV
          </Button>
          <Button
            variant="success"
            size="sm"
            onClick={() => { setAddType('income'); setAddModalOpen(true) }}
          >
            <Plus size={14} />
            Gelir
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => { setAddType('expense'); setAddModalOpen(true) }}
          >
            <Plus size={14} />
            Gider
          </Button>
        </div>
      </div>

      {/* Month/Year selector */}
      <div className="flex items-center gap-3">
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(Number(e.target.value))}
          className="bg-slate-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="bg-slate-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400 text-xs mb-1">Toplam Gelir</p>
            <p className="text-2xl font-bold text-emerald-400">{formatCurrency(totalIncome)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400 text-xs mb-1">Toplam Gider</p>
            <p className="text-2xl font-bold text-rose-400">{formatCurrency(totalExpenses)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400 text-xs mb-1">Net</p>
            <p className={`text-2xl font-bold ${net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatCurrency(net)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Income & Expense lists */}
      <div className="grid grid-cols-2 gap-4">
        <TransactionList
          title="Gelirler"
          transactions={income}
          type="income"
          onDelete={handleTransactionDelete}
          getCategoryLabel={getCategoryLabel}
          emptyMsg="Bu ay henüz gelir eklemediniz"
        />
        <TransactionList
          title="Giderler"
          transactions={expenses}
          type="expense"
          onDelete={handleTransactionDelete}
          getCategoryLabel={getCategoryLabel}
          emptyMsg="Bu ay henüz gider eklemediniz"
        />
      </div>

      {/* Category breakdown chart */}
      {categoryBreakdown.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Gider Kategorileri</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={categoryBreakdown} layout="vertical" barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatShortCurrency(v)}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={100}
                />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                  labelStyle={{ color: '#94a3b8' }}
                  itemStyle={{ color: '#f43f5e' }}
                />
                <Bar dataKey="amount" fill={CHART_COLORS.danger} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* ─── Recurring Rules Panel ─── */}
      <Card>
        <button
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-white/5 transition-all rounded-2xl"
          onClick={() => setRulesExpanded(!rulesExpanded)}
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 flex items-center justify-center">
              <RefreshCw size={15} className="text-indigo-400" />
            </div>
            <div className="text-left">
              <p className="text-slate-100 font-semibold text-sm">Tekrarlayan İşlemler</p>
              <p className="text-slate-500 text-xs">
                {recurringRules.length === 0
                  ? 'Henüz tekrarlayan kural yok'
                  : `${recurringRules.filter((r) => r.isActive).length} aktif, ${recurringRules.length} toplam kural`}
              </p>
            </div>
          </div>
          {rulesExpanded ? (
            <ChevronUp size={16} className="text-slate-400" />
          ) : (
            <ChevronDown size={16} className="text-slate-400" />
          )}
        </button>

        <AnimatePresence>
          {rulesExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-6 pb-5 border-t border-white/5 pt-4">
                {recurringRules.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <RefreshCw size={28} className="text-slate-600 mb-3" />
                    <p className="text-slate-400 text-sm">Henüz tekrarlayan kural eklemediniz.</p>
                    <p className="text-slate-500 text-xs mt-1">
                      Gelir veya gider eklerken "Tekrarlayan mı?" seçeneğini açın.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recurringRules.map((rule) => (
                      <RecurringRuleRow
                        key={rule.id}
                        rule={rule}
                        onToggle={(id, active) => updateRecurringRule(id, { isActive: active })}
                        onDelete={deleteRecurringRule}
                        getCategoryLabel={getCategoryLabel}
                      />
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* Modals */}
      <AddTransactionModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        defaultType={addType}
      />

      <RecurringDeleteDialog
        state={recurringDeleteDialog}
        onClose={() => setRecurringDeleteDialog({ open: false, transactionId: '' })}
        onDeleteSingle={deleteTransaction}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────
// Transaction list (income or expense column)
// ─────────────────────────────────────────────────────
function TransactionList({
  title,
  transactions,
  type,
  onDelete,
  getCategoryLabel,
  emptyMsg
}: {
  title: string
  transactions: Transaction[]
  type: 'income' | 'expense'
  onDelete: (t: Transaction) => void
  getCategoryLabel: (type: 'income' | 'expense', cat: string) => string
  emptyMsg: string
}) {
  const isIncome = type === 'income'

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{title}</CardTitle>
          <Badge variant={isIncome ? 'success' : 'destructive'}>
            {transactions.length} kayıt
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {transactions.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-slate-500 text-sm">
            {emptyMsg}
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            <AnimatePresence>
              {[...transactions].sort((a, b) => b.date.localeCompare(a.date)).map((t) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-800/50 border border-white/5 group hover:border-white/10 transition-all"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs text-slate-500">{formatDate(t.date)}</p>
                      {t.isRecurring && (
                        <span title="Tekrarlayan işlem">
                          <RefreshCw
                            size={10}
                            className="text-indigo-400 shrink-0"
                            strokeWidth={2.5}
                          />
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-200 font-medium truncate">{t.description}</p>
                    <p className="text-xs text-slate-500">{getCategoryLabel(t.type, t.category)}</p>
                  </div>

                  <div className="flex items-center gap-2 ml-2">
                    <span
                      className={`text-sm font-semibold ${isIncome ? 'text-emerald-400' : 'text-rose-400'}`}
                    >
                      {isIncome ? '+' : '-'}{formatCurrency(t.amount)}
                    </span>

                    {/* Delete button — regular vs recurring */}
                    {t.isRecurring ? (
                      <button
                        className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 transition-all p-1 rounded-lg hover:bg-rose-500/10"
                        onClick={() => onDelete(t)}
                        title="Tekrarlayan işlemi sil"
                      >
                        <Trash2 size={13} />
                      </button>
                    ) : (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <button className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 transition-all p-1 rounded-lg hover:bg-rose-500/10">
                            <Trash2 size={13} />
                          </button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Kaydı Sil</AlertDialogTitle>
                            <AlertDialogDescription>
                              Bu {isIncome ? 'gelir' : 'gider'} kaydı kalıcı olarak silinecek. Emin misiniz?
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>İptal</AlertDialogCancel>
                            <AlertDialogAction onClick={() => onDelete(t)}>Sil</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ─────────────────────────────────────────────────────
// Single recurring rule row in the management panel
// ─────────────────────────────────────────────────────
function RecurringRuleRow({
  rule,
  onToggle,
  onDelete,
  getCategoryLabel
}: {
  rule: RecurringRule
  onToggle: (id: string, active: boolean) => void
  onDelete: (id: string, deleteTransactions: boolean) => void
  getCategoryLabel: (type: 'income' | 'expense', cat: string) => string
}) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const freqLabel = FREQUENCY_OPTIONS.find((f) => f.value === rule.frequency)?.label ?? rule.frequency
  const isIncome = rule.type === 'income'

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
          rule.isActive
            ? 'bg-slate-800/50 border-white/5 hover:border-white/10'
            : 'bg-slate-900/50 border-white/5 opacity-60'
        }`}
      >
        {/* Type badge */}
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold ${
            isIncome ? 'bg-emerald-600/20 text-emerald-400' : 'bg-rose-600/20 text-rose-400'
          }`}
        >
          {isIncome ? '+' : '-'}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm text-slate-200 font-medium truncate">{rule.description}</p>
            {!rule.isActive && (
              <span className="text-xs text-slate-500 bg-slate-700 rounded-md px-1.5 py-0.5 shrink-0">
                Duraklatıldı
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 truncate">
            {getCategoryLabel(rule.type, rule.category)} · {freqLabel} · {formatDate(rule.startDate)}
          </p>
        </div>

        {/* Amount */}
        <span
          className={`text-sm font-semibold shrink-0 ${isIncome ? 'text-emerald-400' : 'text-rose-400'}`}
        >
          {isIncome ? '+' : '-'}{formatCurrency(rule.amount)}
        </span>

        {/* Pause/resume toggle */}
        <button
          onClick={() => onToggle(rule.id, !rule.isActive)}
          className={`p-1.5 rounded-lg transition-all shrink-0 ${
            rule.isActive
              ? 'text-slate-400 hover:text-amber-400 hover:bg-amber-500/10'
              : 'text-emerald-400 hover:bg-emerald-500/10'
          }`}
          title={rule.isActive ? 'Duraklat' : 'Devam Ettir'}
        >
          {rule.isActive ? <Pause size={13} /> : <Play size={13} />}
        </button>

        {/* Delete */}
        <button
          onClick={() => setDeleteDialogOpen(true)}
          className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/10 transition-all shrink-0"
          title="Kuralı sil"
        >
          <Trash2 size={13} />
        </button>
      </motion.div>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Tekrarlayan Kuralı Sil</DialogTitle>
          </DialogHeader>
          <p className="text-slate-300 text-sm">
            <span className="font-semibold text-white">"{rule.description}"</span> kuralını silmek
            istiyorsunuz.
          </p>
          <p className="text-slate-400 text-sm mt-1">
            Bu kurala ait geçmiş işlemler ne olsun?
          </p>
          <DialogFooter className="flex-col gap-2 sm:flex-col mt-4">
            <Button
              variant="destructive"
              onClick={() => { onDelete(rule.id, true); setDeleteDialogOpen(false) }}
            >
              Kuralı ve Tüm Geçmiş İşlemleri Sil
            </Button>
            <Button
              variant="outline"
              onClick={() => { onDelete(rule.id, false); setDeleteDialogOpen(false) }}
            >
              Sadece Kuralı Sil (Geçmişi Koru)
            </Button>
            <Button variant="ghost" onClick={() => setDeleteDialogOpen(false)}>
              İptal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
