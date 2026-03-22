import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Target, Trash2, Pencil, Trophy, Star } from 'lucide-react'
import { format, differenceInMonths, parseISO } from 'date-fns'
import { tr } from 'date-fns/locale'
import confetti from 'canvas-confetti'
import { useAppStore } from '../store/useAppStore'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Progress } from '../components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '../components/ui/dialog'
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
import { formatCurrency } from '../lib/utils'
import type { Goal } from '../types'

const MILESTONES = [25, 50, 75, 100]

const getMilestoneColor = (pct: number) => {
  if (pct >= 100) return 'from-emerald-500 to-teal-500'
  if (pct >= 75) return 'from-indigo-500 to-violet-500'
  if (pct >= 50) return 'from-amber-500 to-orange-500'
  if (pct >= 25) return 'from-blue-500 to-indigo-500'
  return 'from-slate-600 to-slate-500'
}

export function Goals() {
  const { goals, addGoal, updateGoal, deleteGoal, getNetWorth, getSavingsRate } = useAppStore()
  const [modalOpen, setModalOpen] = useState(false)
  const [editGoal, setEditGoal] = useState<Goal | undefined>()

  const netWorth = getNetWorth()
  const now = new Date()
  const savingsRate = getSavingsRate(now.getFullYear(), now.getMonth() + 1)

  // Fire confetti for newly completed goals
  useEffect(() => {
    goals.forEach((g) => {
      const pct = g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0
      if (pct >= 100) {
        // Only fire once per session by checking localStorage
        const key = `confetti-${g.id}`
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, '1')
          confetti({
            particleCount: 150,
            spread: 70,
            origin: { x: 0.5, y: 0.5 },
            colors: ['#6366F1', '#10B981', '#F59E0B', '#F43F5E']
          })
        }
      }
    })
  }, [goals])

  const netWorthGoal = goals.find((g) => g.type === 'net_worth')
  const savingsGoal = goals.find((g) => g.type === 'savings_monthly')
  const customGoals = goals.filter((g) => g.type === 'custom')

  const getProgress = (goal: Goal) => {
    if (goal.type === 'net_worth') {
      return { current: netWorth, target: goal.targetAmount }
    }
    if (goal.type === 'savings_monthly') {
      const monthIncome = useAppStore.getState().getMonthlyIncome(now.getFullYear(), now.getMonth() + 1)
      const monthExpenses = useAppStore.getState().getMonthlyExpenses(now.getFullYear(), now.getMonth() + 1)
      return { current: Math.max(0, monthIncome - monthExpenses), target: goal.targetAmount }
    }
    return { current: goal.currentAmount, target: goal.targetAmount }
  }

  const estimateMonths = (goal: Goal) => {
    if (goal.type !== 'net_worth') return null
    const remaining = goal.targetAmount - netWorth
    if (remaining <= 0) return 0
    const store = useAppStore.getState()
    const monthlyIncome = store.getMonthlyIncome(now.getFullYear(), now.getMonth() + 1)
    const monthlyExpenses = store.getMonthlyExpenses(now.getFullYear(), now.getMonth() + 1)
    const monthlySavings = monthlyIncome - monthlyExpenses
    if (monthlySavings <= 0) return null
    return Math.ceil(remaining / monthlySavings)
  }

  return (
    <div className="flex flex-col gap-6 p-6 h-full overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Hedefler & İlerleme</h1>
          <p className="text-slate-400 text-sm mt-0.5">Finansal hedeflerinizi takip edin</p>
        </div>
        <Button onClick={() => { setEditGoal(undefined); setModalOpen(true) }}>
          <Plus size={16} />
          Hedef Ekle
        </Button>
      </div>

      {/* Special goals */}
      <div className="grid grid-cols-2 gap-4">
        {/* Net worth goal */}
        {netWorthGoal ? (
          <GoalCard
            goal={netWorthGoal}
            progress={getProgress(netWorthGoal)}
            estimatedMonths={estimateMonths(netWorthGoal)}
            onEdit={() => { setEditGoal(netWorthGoal); setModalOpen(true) }}
            onDelete={() => deleteGoal(netWorthGoal.id)}
          />
        ) : (
          <EmptyGoalCard
            icon={<Target size={20} />}
            title="Net Değer Hedefi"
            desc="Ulaşmak istediğiniz toplam net değeri belirleyin"
            onClick={() => { setEditGoal(undefined); setModalOpen(true) }}
          />
        )}

        {/* Monthly savings goal */}
        {savingsGoal ? (
          <GoalCard
            goal={savingsGoal}
            progress={getProgress(savingsGoal)}
            onEdit={() => { setEditGoal(savingsGoal); setModalOpen(true) }}
            onDelete={() => deleteGoal(savingsGoal.id)}
          />
        ) : (
          <EmptyGoalCard
            icon={<Star size={20} />}
            title="Aylık Tasarruf Hedefi"
            desc="Bu ay ne kadar tasarruf etmek istediğinizi belirleyin"
            onClick={() => { setEditGoal(undefined); setModalOpen(true) }}
          />
        )}
      </div>

      {/* Custom goals */}
      {customGoals.length > 0 && (
        <div>
          <h2 className="text-slate-300 font-semibold mb-3">Özel Hedefler</h2>
          <div className="grid grid-cols-2 gap-4">
            <AnimatePresence>
              {customGoals.map((goal) => (
                <motion.div
                  key={goal.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <GoalCard
                    goal={goal}
                    progress={getProgress(goal)}
                    onEdit={() => { setEditGoal(goal); setModalOpen(true) }}
                    onDelete={() => deleteGoal(goal.id)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      {goals.length === 0 && (
        <div className="flex flex-col items-center justify-center flex-1 text-center py-20">
          <div className="w-20 h-20 rounded-3xl bg-indigo-600/10 flex items-center justify-center mb-4">
            <Trophy size={36} className="text-indigo-400" />
          </div>
          <h3 className="text-white font-semibold text-lg mb-2">Henüz hedef yok</h3>
          <p className="text-slate-400 text-sm mb-6 max-w-sm">
            İlk finansal hedefinizi ekleyin ve ilerlemenizi takip etmeye başlayın.
          </p>
          <Button onClick={() => setModalOpen(true)}>
            <Plus size={16} />
            İlk Hedefi Ekle
          </Button>
        </div>
      )}

      <GoalModal
        open={modalOpen}
        goal={editGoal}
        onClose={() => { setModalOpen(false); setEditGoal(undefined) }}
        onSave={(data) => {
          if (editGoal) {
            updateGoal(editGoal.id, data)
          } else {
            addGoal(data)
          }
          setModalOpen(false)
          setEditGoal(undefined)
        }}
      />
    </div>
  )
}

function GoalCard({
  goal,
  progress,
  estimatedMonths,
  onEdit,
  onDelete
}: {
  goal: Goal
  progress: { current: number; target: number }
  estimatedMonths?: number | null
  onEdit: () => void
  onDelete: () => void
}) {
  const pct = progress.target > 0 ? Math.min(100, (progress.current / progress.target) * 100) : 0
  const gradient = getMilestoneColor(pct)

  const typeLabels: Record<Goal['type'], string> = {
    net_worth: '🎯 Net Değer',
    savings_monthly: '💰 Aylık Tasarruf',
    custom: '⭐ Özel Hedef'
  }

  return (
    <Card className={pct >= 100 ? 'border-emerald-500/40' : pct >= 75 ? 'border-indigo-500/30' : ''}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">{typeLabels[goal.type]}</p>
            <h3 className="text-slate-100 font-semibold">{goal.title}</h3>
            {goal.targetDate && (
              <p className="text-xs text-slate-500 mt-0.5">
                Hedef: {format(parseISO(goal.targetDate), 'MMMM yyyy', { locale: tr })}
              </p>
            )}
          </div>
          <div className="flex gap-1">
            <button onClick={onEdit} className="text-slate-500 hover:text-indigo-400 p-1.5 rounded-lg hover:bg-indigo-500/10 transition-all">
              <Pencil size={13} />
            </button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/10 transition-all">
                  <Trash2 size={13} />
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Hedefi Sil</AlertDialogTitle>
                  <AlertDialogDescription>Bu hedef kalıcı olarak silinecek.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>İptal</AlertDialogCancel>
                  <AlertDialogAction onClick={onDelete}>Sil</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Progress */}
        <div className="mb-3">
          <div className="flex justify-between text-xs text-slate-400 mb-1.5">
            <span>{formatCurrency(progress.current)}</span>
            <span className="font-semibold text-slate-200">{pct.toFixed(1)}%</span>
            <span>{formatCurrency(progress.target)}</span>
          </div>
          <div className="relative h-3 bg-slate-700/50 rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full bg-gradient-to-r ${gradient}`}
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
            />
          </div>
        </div>

        {/* Milestone badges */}
        <div className="flex gap-1.5">
          {MILESTONES.map((m) => (
            <div
              key={m}
              className={`text-xs px-2 py-0.5 rounded-lg font-medium transition-all ${
                pct >= m
                  ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/30'
                  : 'bg-slate-800 text-slate-600 border border-slate-700'
              }`}
            >
              %{m}
            </div>
          ))}
        </div>

        {estimatedMonths !== null && estimatedMonths !== undefined && (
          <p className="text-xs text-slate-400 mt-3">
            {estimatedMonths === 0
              ? '🎉 Hedefe ulaştınız!'
              : `Tahminen ${estimatedMonths} ay daha`}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function EmptyGoalCard({ icon, title, desc, onClick }: { icon: React.ReactNode; title: string; desc: string; onClick: () => void }) {
  return (
    <Card className="border-dashed border-white/10 cursor-pointer hover:border-indigo-500/30 transition-all" onClick={onClick}>
      <CardContent className="p-5 flex flex-col items-center justify-center h-full min-h-36 text-center">
        <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center text-indigo-400 mb-3">
          {icon}
        </div>
        <h3 className="text-slate-300 font-medium text-sm">{title}</h3>
        <p className="text-slate-500 text-xs mt-1">{desc}</p>
      </CardContent>
    </Card>
  )
}

function GoalModal({
  open,
  goal,
  onClose,
  onSave
}: {
  open: boolean
  goal?: Goal
  onClose: () => void
  onSave: (data: Omit<Goal, 'id' | 'createdAt'>) => void
}) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [type, setType] = useState<Goal['type']>(goal?.type ?? 'custom')
  const [targetAmount, setTargetAmount] = useState(goal?.targetAmount.toString() ?? '')
  const [currentAmount, setCurrentAmount] = useState(goal?.currentAmount.toString() ?? '0')
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    setTitle(goal?.title ?? '')
    setType(goal?.type ?? 'custom')
    setTargetAmount(goal?.targetAmount.toString() ?? '')
    setCurrentAmount(goal?.currentAmount.toString() ?? '0')
    setTargetDate(goal?.targetDate ?? '')
    setErrors({})
  }, [goal, open])

  const validate = () => {
    const e: Record<string, string> = {}
    if (!title.trim()) e.title = 'Başlık gerekli'
    const t = parseFloat(targetAmount)
    if (!targetAmount || isNaN(t) || t <= 0) e.targetAmount = 'Geçerli bir hedef tutar girin'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSave = () => {
    if (!validate()) return
    onSave({
      title: title.trim(),
      type,
      targetAmount: parseFloat(targetAmount),
      currentAmount: parseFloat(currentAmount) || 0,
      targetDate: targetDate || undefined
    })
  }

  const typeOptions = [
    { value: 'custom', label: '⭐ Özel Hedef' },
    { value: 'net_worth', label: '🎯 Net Değer Hedefi' },
    { value: 'savings_monthly', label: '💰 Aylık Tasarruf' }
  ]

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{goal ? 'Hedefi Düzenle' : 'Yeni Hedef'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Hedef Türü</Label>
            <Select value={type} onValueChange={(v) => setType(v as Goal['type'])}>
              <SelectTrigger className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {typeOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Başlık</Label>
            <Input placeholder="Örn: İstanbul Dairesi" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5" />
            {errors.title && <p className="text-rose-400 text-xs mt-1">{errors.title}</p>}
          </div>
          <div>
            <Label>Hedef Tutar (₺)</Label>
            <Input type="number" placeholder="0" min="1" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} className="mt-1.5" />
            {errors.targetAmount && <p className="text-rose-400 text-xs mt-1">{errors.targetAmount}</p>}
          </div>
          {type === 'custom' && (
            <div>
              <Label>Mevcut Birikim (₺)</Label>
              <Input type="number" placeholder="0" min="0" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} className="mt-1.5" />
            </div>
          )}
          <div>
            <Label>Hedef Tarih (Opsiyonel)</Label>
            <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="mt-1.5" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>İptal</Button>
          <Button onClick={handleSave}>{goal ? 'Güncelle' : 'Ekle'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
