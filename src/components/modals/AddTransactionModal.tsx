import { useState } from 'react'
import { format } from 'date-fns'
import { RefreshCw } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { Switch } from '../ui/switch'
import { useAppStore } from '../../store/useAppStore'
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES, FREQUENCY_OPTIONS } from '../../types'

interface Props {
  open: boolean
  onClose: () => void
  defaultType?: 'income' | 'expense'
}

const TODAY = format(new Date(), 'yyyy-MM-dd')

export function AddTransactionModal({ open, onClose, defaultType = 'income' }: Props) {
  const { addTransaction, addRecurringRule } = useAppStore()

  const [type, setType] = useState<'income' | 'expense'>(defaultType)
  const [date, setDate] = useState(TODAY)
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')

  // Recurring state
  const [isRecurring, setIsRecurring] = useState(false)
  const [startDate, setStartDate] = useState(TODAY)
  const [frequency, setFrequency] = useState<'monthly' | 'weekly' | 'yearly'>('monthly')

  const [errors, setErrors] = useState<Record<string, string>>({})

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  const validate = () => {
    const e: Record<string, string> = {}

    if (isRecurring) {
      if (!startDate) e.startDate = 'Başlangıç tarihi gerekli'
    } else {
      if (!date) e.date = 'Tarih gerekli'
    }

    if (!category) e.category = 'Kategori seçin'
    if (!description.trim()) e.description = 'Açıklama gerekli'
    const amt = parseFloat(amount)
    if (!amount || isNaN(amt) || amt <= 0) e.amount = 'Geçerli bir tutar girin (sıfırdan büyük)'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = () => {
    if (!validate()) return

    if (isRecurring) {
      addRecurringRule({
        type,
        category,
        description: description.trim(),
        amount: parseFloat(amount),
        frequency,
        startDate,
        isActive: true
      })
    } else {
      addTransaction({
        date,
        type,
        category,
        description: description.trim(),
        amount: parseFloat(amount)
      })
    }

    handleClose()
  }

  const handleClose = () => {
    setDate(TODAY)
    setCategory('')
    setDescription('')
    setAmount('')
    setIsRecurring(false)
    setStartDate(TODAY)
    setFrequency('monthly')
    setErrors({})
    setType(defaultType)
    onClose()
  }

  const handleTypeChange = (t: 'income' | 'expense') => {
    setType(t)
    setCategory('')
    setErrors({})
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isRecurring
              ? type === 'income' ? '🔄 Tekrarlayan Gelir' : '🔄 Tekrarlayan Gider'
              : type === 'income' ? 'Gelir Ekle' : 'Gider Ekle'}
          </DialogTitle>
        </DialogHeader>

        {/* Income / Expense type toggle */}
        <div className="flex bg-slate-800 rounded-xl p-1 mb-1">
          {(['income', 'expense'] as const).map((t) => (
            <button
              key={t}
              onClick={() => handleTypeChange(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                type === t
                  ? t === 'income'
                    ? 'bg-emerald-600 text-white shadow-lg'
                    : 'bg-rose-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t === 'income' ? '💰 Gelir' : '💳 Gider'}
            </button>
          ))}
        </div>

        {/* Recurring toggle */}
        <div className="flex items-center justify-between px-1 py-2 mb-2">
          <div className="flex items-center gap-2">
            <RefreshCw size={15} className={isRecurring ? 'text-indigo-400' : 'text-slate-500'} />
            <Label className={`cursor-pointer ${isRecurring ? 'text-indigo-300' : ''}`}>
              Tekrarlayan mı?
            </Label>
          </div>
          <Switch
            checked={isRecurring}
            onCheckedChange={(checked) => {
              setIsRecurring(checked)
              setErrors({})
            }}
          />
        </div>

        <div className="space-y-4">
          {/* Date field — single date if not recurring, start date if recurring */}
          {isRecurring ? (
            <div>
              <Label>Başlangıç Tarihi</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5"
              />
              {errors.startDate && <p className="text-rose-400 text-xs mt-1">{errors.startDate}</p>}
            </div>
          ) : (
            <div>
              <Label>Tarih</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5"
              />
              {errors.date && <p className="text-rose-400 text-xs mt-1">{errors.date}</p>}
            </div>
          )}

          {/* Frequency selector — only visible when recurring */}
          {isRecurring && (
            <div>
              <Label>Tekrar Sıklığı</Label>
              <Select
                value={frequency}
                onValueChange={(v) => setFrequency(v as typeof frequency)}
              >
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCY_OPTIONS.map((f) => (
                    <SelectItem key={f.value} value={f.value}>
                      {f.icon} {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div>
            <Label>Kategori</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="mt-1.5">
                <SelectValue placeholder="Kategori seçin..." />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.icon} {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.category && <p className="text-rose-400 text-xs mt-1">{errors.category}</p>}
          </div>

          <div>
            <Label>Açıklama</Label>
            <Input
              placeholder="Açıklama..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5"
            />
            {errors.description && (
              <p className="text-rose-400 text-xs mt-1">{errors.description}</p>
            )}
          </div>

          <div>
            <Label>Tutar (₺)</Label>
            <Input
              type="number"
              placeholder="0"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1.5"
            />
            {errors.amount && <p className="text-rose-400 text-xs mt-1">{errors.amount}</p>}
          </div>

          {/* Recurring summary hint */}
          {isRecurring && startDate && (
            <div className="rounded-xl bg-indigo-600/10 border border-indigo-500/20 px-4 py-3 text-xs text-indigo-300">
              <span className="font-medium">Otomatik doldurma:</span> {startDate} tarihinden
              itibaren <span className="font-medium">
                {FREQUENCY_OPTIONS.find((f) => f.value === frequency)?.label.toLowerCase()}
              </span>{' '}
              tüm geçmiş girişler anında oluşturulacak. Gelecekteki girişler uygulama her
              açıldığında otomatik eklenecek.
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            İptal
          </Button>
          <Button
            variant={type === 'income' ? 'success' : 'destructive'}
            onClick={handleSubmit}
          >
            {isRecurring ? 'Ekle ve Otomatik Doldur' : type === 'income' ? 'Gelir Ekle' : 'Gider Ekle'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
