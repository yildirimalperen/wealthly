import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts'
import { Plus, Pencil, Trash2, ChevronDown, ChevronUp, TrendingUp, TrendingDown } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { tr } from 'date-fns/locale'
import { useAppStore } from '../store/useAppStore'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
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
import { formatCurrency, formatDate, formatShortCurrency, CHART_COLORS } from '../lib/utils'
import { getAssetHistoryTimeline } from '../lib/assetCalculations'
import {
  ASSET_CATEGORIES,
  GOLD_UNIT_TO_GRAM,
  GOLD_UNIT_LABELS,
  type GoldUnit,
  type AssetPosition,
  type AssetValuation,
  type Liability,
  type AssetCategory
} from '../types'

// ─── Asset Modal ──────────────────────────────────────────────────────────────

type ModalMode = 'purchase' | 'valuation'

const GOLD_UNITS: GoldUnit[] = ['gram', 'ceyrek', 'yarim', 'tam']

function GoldUnitSelector({ value, onChange }: { value: GoldUnit; onChange: (u: GoldUnit) => void }) {
  return (
    <div className="flex gap-1 mt-1.5">
      {GOLD_UNITS.map((u) => (
        <button
          key={u}
          type="button"
          onClick={() => onChange(u)}
          className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all ${
            value === u
              ? 'bg-amber-600/80 text-white shadow'
              : 'bg-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          {GOLD_UNIT_LABELS[u]}
        </button>
      ))}
    </div>
  )
}

function AssetModal({
  open,
  editPosition,
  positions,
  onClose,
  onAddPosition,
  onUpdatePosition,
  onAddValuation
}: {
  open: boolean
  editPosition?: AssetPosition
  positions: AssetPosition[]
  onClose: () => void
  onAddPosition: (data: Omit<AssetPosition, 'id' | 'createdAt'>) => void
  onUpdatePosition: (id: string, data: Partial<AssetPosition>) => void
  onAddValuation: (positionId: string, date: string, value: number) => void
}) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const isEdit = !!editPosition

  const [mode, setMode] = useState<ModalMode>('purchase')

  // Purchase fields (non-gold)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<AssetCategory>('cash_try')
  const [purchaseDate, setPurchaseDate] = useState(today)
  const [purchaseValue, setPurchaseValue] = useState('')

  // Gold-specific purchase fields
  const [goldUnit, setGoldUnit] = useState<GoldUnit>('gram')
  const [goldQuantity, setGoldQuantity] = useState('1')
  const [goldUnitPrice, setGoldUnitPrice] = useState('')

  // Valuation fields
  const [selectedPositionId, setSelectedPositionId] = useState('')
  const [valuationDate, setValuationDate] = useState(today)
  const [valuationValue, setValuationValue] = useState('')

  // Gold-specific valuation fields
  const [goldUpdateMethod, setGoldUpdateMethod] = useState<'unit' | 'total'>('unit')
  const [goldValUnitPrice, setGoldValUnitPrice] = useState('')

  const [errors, setErrors] = useState<Record<string, string>>({})

  // Derived
  const isGoldPurchase = (mode === 'purchase' || isEdit) && category === 'gold'
  const selectedPosition = useMemo(
    () => positions.find((p) => p.id === selectedPositionId),
    [positions, selectedPositionId]
  )
  const isGoldValuation = mode === 'valuation' && !isEdit && !!selectedPosition?.goldUnit

  const goldPurchaseTotal = useMemo(() => {
    const qty = parseFloat(goldQuantity)
    const price = parseFloat(goldUnitPrice)
    return isNaN(qty) || isNaN(price) ? 0 : qty * price
  }, [goldQuantity, goldUnitPrice])

  const goldValNewValue = useMemo(() => {
    if (!isGoldValuation || goldUpdateMethod !== 'unit' || !selectedPosition?.goldQuantity) return 0
    const up = parseFloat(goldValUnitPrice)
    return isNaN(up) ? 0 : selectedPosition.goldQuantity * up
  }, [isGoldValuation, goldUpdateMethod, goldValUnitPrice, selectedPosition])

  // ── Sync state when modal opens / editPosition changes ──────────────────────
  useEffect(() => {
    if (editPosition) {
      setMode('purchase')
      setName(editPosition.name)
      setCategory(editPosition.category)
      setPurchaseDate(editPosition.purchaseDate)
      if (editPosition.category === 'gold' && editPosition.goldUnit) {
        setGoldUnit(editPosition.goldUnit)
        setGoldQuantity((editPosition.goldQuantity ?? 1).toString())
        setGoldUnitPrice((editPosition.goldUnitPrice ?? editPosition.purchaseValue).toString())
      } else {
        setPurchaseValue(editPosition.purchaseValue.toString())
      }
    } else {
      setMode('purchase')
      setName(''); setCategory('cash_try'); setPurchaseDate(today); setPurchaseValue('')
      setGoldUnit('gram'); setGoldQuantity('1'); setGoldUnitPrice('')
      setSelectedPositionId(positions[0]?.id ?? '')
      setValuationDate(today); setValuationValue('')
      setGoldUpdateMethod('unit'); setGoldValUnitPrice('')
    }
    setErrors({})
  }, [editPosition, open])

  // Pre-select first position when switching to valuation mode
  useEffect(() => {
    if (!isEdit && mode === 'valuation' && !selectedPositionId && positions.length > 0) {
      setSelectedPositionId(positions[0].id)
    }
  }, [mode])

  // Reset gold valuation fields when position changes
  useEffect(() => {
    const pos = positions.find((p) => p.id === selectedPositionId)
    setGoldUpdateMethod(pos?.goldUnit ? 'unit' : 'total')
    setGoldValUnitPrice('')
  }, [selectedPositionId])

  const reset = () => {
    setName(''); setCategory('cash_try'); setPurchaseDate(today); setPurchaseValue('')
    setGoldUnit('gram'); setGoldQuantity('1'); setGoldUnitPrice('')
    setSelectedPositionId(positions[0]?.id ?? '')
    setValuationDate(today); setValuationValue('')
    setGoldUpdateMethod('unit'); setGoldValUnitPrice('')
    setErrors({})
  }

  const validate = (): boolean => {
    const e: Record<string, string> = {}
    if (mode === 'purchase' || isEdit) {
      if (!name.trim()) e.name = 'İsim gerekli'
      if (!purchaseDate) e.purchaseDate = 'Tarih gerekli'
      if (isGoldPurchase) {
        const qty = parseFloat(goldQuantity)
        if (!goldQuantity || isNaN(qty) || qty <= 0) e.goldQuantity = 'Geçerli adet girin'
        const up = parseFloat(goldUnitPrice)
        if (!goldUnitPrice || isNaN(up) || up <= 0) e.goldUnitPrice = 'Geçerli fiyat girin'
      } else {
        const v = parseFloat(purchaseValue)
        if (!purchaseValue || isNaN(v) || v < 0) e.purchaseValue = 'Geçerli bir değer girin'
      }
    } else {
      if (!selectedPositionId) e.position = 'Varlık seçin'
      if (!valuationDate) e.valuationDate = 'Tarih gerekli'
      if (isGoldValuation && goldUpdateMethod === 'unit') {
        const up = parseFloat(goldValUnitPrice)
        if (!goldValUnitPrice || isNaN(up) || up <= 0) e.goldValUnitPrice = 'Geçerli fiyat girin'
      } else {
        const v = parseFloat(valuationValue)
        if (!valuationValue || isNaN(v) || v < 0) e.valuationValue = 'Geçerli bir değer girin'
      }
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSave = () => {
    if (!validate()) return
    if (isEdit) {
      if (editPosition!.category === 'gold' && editPosition!.goldUnit) {
        const qty = parseFloat(goldQuantity)
        const up = parseFloat(goldUnitPrice)
        const total = qty * up
        onUpdatePosition(editPosition!.id, {
          name: name.trim(), category, purchaseDate,
          purchaseValue: total,
          goldUnit, goldQuantity: qty, goldUnitPrice: up
        })
      } else {
        onUpdatePosition(editPosition!.id, {
          name: name.trim(), category, purchaseDate,
          purchaseValue: parseFloat(purchaseValue)
        })
      }
    } else if (mode === 'purchase') {
      if (isGoldPurchase) {
        const qty = parseFloat(goldQuantity)
        const up = parseFloat(goldUnitPrice)
        const total = qty * up
        onAddPosition({
          name: name.trim(), category, purchaseDate,
          purchaseValue: total, currentValue: total,
          goldUnit, goldQuantity: qty, goldUnitPrice: up
        })
      } else {
        const val = parseFloat(purchaseValue)
        onAddPosition({ name: name.trim(), category, purchaseDate, purchaseValue: val, currentValue: val })
      }
    } else {
      const value = isGoldValuation && goldUpdateMethod === 'unit'
        ? goldValNewValue
        : parseFloat(valuationValue)
      onAddValuation(selectedPositionId, valuationDate, value)
    }
    reset()
    onClose()
  }

  const gainOnNewValue = selectedPosition
    ? goldValNewValue - selectedPosition.purchaseValue
    : 0
  const gainPctOnNewValue = selectedPosition && selectedPosition.purchaseValue > 0
    ? (gainOnNewValue / selectedPosition.purchaseValue) * 100
    : 0

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { reset(); onClose() } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Varlığı Düzenle' : 'Varlık İşlemi'}</DialogTitle>
        </DialogHeader>

        {/* Mode toggle */}
        {!isEdit && (
          <div className="flex bg-slate-800 rounded-xl p-1 mb-2">
            {([
              { key: 'purchase' as const, label: '🛒 Yeni Alım' },
              { key: 'valuation' as const, label: '📈 Değer Güncelle' }
            ]).map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  mode === key ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-4">
          {/* ── Purchase / Edit fields ─────────────────────── */}
          {(mode === 'purchase' || isEdit) && (
            <>
              <div>
                <Label>Varlık Adı</Label>
                <Input placeholder="Örn: Fiziksel Altın, İncek Ev" value={name}
                  onChange={(e) => setName(e.target.value)} className="mt-1.5" />
                {errors.name && <p className="text-rose-400 text-xs mt-1">{errors.name}</p>}
              </div>
              <div>
                <Label>Kategori</Label>
                <Select value={category} onValueChange={(v) => setCategory(v as AssetCategory)}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ASSET_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.icon} {c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Alış Tarihi</Label>
                <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="mt-1.5" />
                {errors.purchaseDate && <p className="text-rose-400 text-xs mt-1">{errors.purchaseDate}</p>}
              </div>

              {/* ── Gold purchase ── */}
              {isGoldPurchase ? (
                <>
                  <div>
                    <Label>Altın Birimi</Label>
                    <GoldUnitSelector value={goldUnit} onChange={setGoldUnit} />
                  </div>
                  <div>
                    <Label>Kaç Adet?</Label>
                    <Input type="number" placeholder="1" min="0" step="0.01"
                      value={goldQuantity} onChange={(e) => setGoldQuantity(e.target.value)} className="mt-1.5" />
                    {errors.goldQuantity && <p className="text-rose-400 text-xs mt-1">{errors.goldQuantity}</p>}
                  </div>
                  <div>
                    <Label>Birim Başına Fiyat (₺)</Label>
                    <Input type="number" placeholder="Örn: 45.000" min="0"
                      value={goldUnitPrice} onChange={(e) => setGoldUnitPrice(e.target.value)} className="mt-1.5" />
                    {errors.goldUnitPrice && <p className="text-rose-400 text-xs mt-1">{errors.goldUnitPrice}</p>}
                  </div>
                  {goldPurchaseTotal > 0 && (
                    <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
                      <span className="text-sm text-amber-300/70">Toplam Maliyet</span>
                      <span className="text-sm font-semibold text-amber-300">{formatCurrency(goldPurchaseTotal)}</span>
                    </div>
                  )}
                </>
              ) : (
                /* ── Standard purchase ── */
                <div>
                  <Label>Alış Fiyatı (₺)</Label>
                  <Input type="number" placeholder="0" min="0"
                    value={purchaseValue} onChange={(e) => setPurchaseValue(e.target.value)} className="mt-1.5" />
                  {errors.purchaseValue && <p className="text-rose-400 text-xs mt-1">{errors.purchaseValue}</p>}
                </div>
              )}
            </>
          )}

          {/* ── Valuation fields ──────────────────────────── */}
          {mode === 'valuation' && !isEdit && (
            <>
              {positions.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-4">Önce bir varlık alımı ekleyin.</p>
              ) : (
                <>
                  <div>
                    <Label>Varlık Seç</Label>
                    <Select value={selectedPositionId} onValueChange={setSelectedPositionId}>
                      <SelectTrigger className="mt-1.5"><SelectValue placeholder="Varlık seçin" /></SelectTrigger>
                      <SelectContent>
                        {positions.map((p) => {
                          const info = ASSET_CATEGORIES.find((c) => c.value === p.category)
                          return (
                            <SelectItem key={p.id} value={p.id}>
                              {info?.icon} {p.name} · {info?.label}
                            </SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                    {errors.position && <p className="text-rose-400 text-xs mt-1">{errors.position}</p>}
                  </div>
                  <div>
                    <Label>Güncelleme Tarihi</Label>
                    <Input type="date" value={valuationDate}
                      onChange={(e) => setValuationDate(e.target.value)} className="mt-1.5" />
                    {errors.valuationDate && <p className="text-rose-400 text-xs mt-1">{errors.valuationDate}</p>}
                  </div>

                  {/* ── Gold valuation method ── */}
                  {isGoldValuation ? (
                    <>
                      <div className="flex bg-slate-800 rounded-xl p-1">
                        {([
                          { key: 'unit' as const, label: 'Birim Fiyatı Güncelle' },
                          { key: 'total' as const, label: 'Toplam Değer Gir' }
                        ]).map(({ key, label }) => (
                          <button key={key} type="button" onClick={() => setGoldUpdateMethod(key)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                              goldUpdateMethod === key ? 'bg-amber-600/80 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {goldUpdateMethod === 'unit' ? (
                        <>
                          <div>
                            <Label>1 {GOLD_UNIT_LABELS[selectedPosition!.goldUnit!]} = ? ₺</Label>
                            <Input type="number" placeholder="Örn: 52.000" min="0"
                              value={goldValUnitPrice} onChange={(e) => setGoldValUnitPrice(e.target.value)} className="mt-1.5" />
                            {errors.goldValUnitPrice && <p className="text-rose-400 text-xs mt-1">{errors.goldValUnitPrice}</p>}
                          </div>
                          {goldValNewValue > 0 && (
                            <div className="flex items-center justify-between bg-slate-800/80 border border-white/8 rounded-xl px-4 py-3">
                              <span className="text-xs text-slate-400">Yeni değer</span>
                              <div className="text-right">
                                <p className="text-sm font-semibold text-slate-100">{formatCurrency(goldValNewValue)}</p>
                                <p className={`text-xs ${gainOnNewValue >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  {gainOnNewValue >= 0 ? '+' : ''}{formatCurrency(gainOnNewValue)} ({gainPctOnNewValue.toFixed(1)}%)
                                </p>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div>
                          <Label>Toplam Değer (₺)</Label>
                          <Input type="number" placeholder="0" min="0"
                            value={valuationValue} onChange={(e) => setValuationValue(e.target.value)} className="mt-1.5" />
                          {errors.valuationValue && <p className="text-rose-400 text-xs mt-1">{errors.valuationValue}</p>}
                        </div>
                      )}
                    </>
                  ) : (
                    /* ── Standard valuation ── */
                    <div>
                      <Label>Güncel Değer (₺)</Label>
                      <Input type="number" placeholder="0" min="0"
                        value={valuationValue} onChange={(e) => setValuationValue(e.target.value)} className="mt-1.5" />
                      {errors.valuationValue && <p className="text-rose-400 text-xs mt-1">{errors.valuationValue}</p>}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onClose() }}>İptal</Button>
          <Button onClick={handleSave} disabled={mode === 'valuation' && !isEdit && positions.length === 0}>
            {isEdit ? 'Güncelle' : mode === 'purchase' ? 'Alım Ekle' : 'Değeri Güncelle'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Bulk Gold Update Modal ───────────────────────────────────────────────────

function BulkGoldUpdateModal({
  open,
  goldPositions,
  onClose,
  onUpdate
}: {
  open: boolean
  goldPositions: AssetPosition[]
  onClose: () => void
  onUpdate: (unit: GoldUnit, pricePerUnit: number) => void
}) {
  const [selectedUnit, setSelectedUnit] = useState<GoldUnit>('tam')
  const [unitPrice, setUnitPrice] = useState('')
  const [error, setError] = useState('')

  const validPositions = useMemo(
    () => goldPositions.filter((p) => p.goldUnit && p.goldQuantity != null),
    [goldPositions]
  )

  const handleUpdate = () => {
    const price = parseFloat(unitPrice)
    if (!unitPrice || isNaN(price) || price <= 0) { setError('Geçerli bir fiyat girin'); return }
    onUpdate(selectedUnit, price)
    setUnitPrice(''); setError(''); onClose()
  }

  useEffect(() => { if (!open) { setUnitPrice(''); setError('') } }, [open])

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Altın Fiyatlarını Toplu Güncelle</DialogTitle>
        </DialogHeader>
        <p className="text-slate-400 text-sm -mt-1">
          {validPositions.length} altın pozisyonu güncellenecek.
          Girdiğiniz fiyat gram değerine çevrilip her pozisyon için ayrı ayrı hesaplanır.
        </p>
        <div className="space-y-4">
          <div>
            <Label>Birim Seç</Label>
            <GoldUnitSelector value={selectedUnit} onChange={setSelectedUnit} />
          </div>
          <div>
            <Label>1 {GOLD_UNIT_LABELS[selectedUnit]} Güncel Fiyatı (₺)</Label>
            <Input
              type="number"
              placeholder="Örn: 52.000"
              min="0"
              value={unitPrice}
              onChange={(e) => { setUnitPrice(e.target.value); setError('') }}
              className="mt-1.5"
            />
            {error && <p className="text-rose-400 text-xs mt-1">{error}</p>}
          </div>
          {/* Preview */}
          {parseFloat(unitPrice) > 0 && validPositions.length > 0 && (
            <div className="bg-slate-800/60 border border-white/8 rounded-xl p-3 space-y-1.5">
              {validPositions.map((p) => {
                const pricePerGram = parseFloat(unitPrice) / GOLD_UNIT_TO_GRAM[selectedUnit]
                const posGrams = p.goldQuantity! * GOLD_UNIT_TO_GRAM[p.goldUnit!]
                const newValue = Math.round(posGrams * pricePerGram * 100) / 100
                const gain = newValue - p.purchaseValue
                return (
                  <div key={p.id} className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">{p.name}</span>
                    <span className={`text-xs font-medium ${gain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatCurrency(newValue)} ({gain >= 0 ? '+' : ''}{p.purchaseValue > 0 ? ((gain / p.purchaseValue) * 100).toFixed(1) : '0'}%)
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>İptal</Button>
          <Button onClick={handleUpdate} disabled={validPositions.length === 0}>
            Tüm Altınları Güncelle
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Liability Modal ──────────────────────────────────────────────────────────

function LiabilityModal({
  open, liability, onClose, onSave
}: {
  open: boolean
  liability?: Liability
  onClose: () => void
  onSave: (data: Omit<Liability, 'id' | 'updatedAt'>) => void
}) {
  const [name, setName] = useState(liability?.name ?? '')
  const [amount, setAmount] = useState(liability?.amount.toString() ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    setName(liability?.name ?? '')
    setAmount(liability?.amount.toString() ?? '')
    setErrors({})
  }, [liability, open])

  const reset = () => { setName(''); setAmount(''); setErrors({}) }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = 'İsim gerekli'
    const v = parseFloat(amount)
    if (!amount || isNaN(v) || v < 0) e.amount = 'Geçerli bir tutar girin'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSave = () => {
    if (!validate()) return
    onSave({ name: name.trim(), amount: parseFloat(amount) })
    reset()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { reset(); onClose() } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{liability ? 'Borcu Düzenle' : 'Borç Ekle'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Borç Adı</Label>
            <Input placeholder="Örn: Kredi Kartı" value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5" />
            {errors.name && <p className="text-rose-400 text-xs mt-1">{errors.name}</p>}
          </div>
          <div>
            <Label>Tutar (₺)</Label>
            <Input type="number" placeholder="0" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1.5" />
            {errors.amount && <p className="text-rose-400 text-xs mt-1">{errors.amount}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onClose() }}>İptal</Button>
          <Button variant="destructive" onClick={handleSave}>{liability ? 'Güncelle' : 'Ekle'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function Investments() {
  const {
    assetPositions,
    assetValuations,
    liabilities,
    addAssetPosition,
    updateAssetPosition,
    deleteAssetPosition,
    addAssetValuation,
    deleteAssetValuation,
    bulkUpdateGoldPositions,
    addLiability,
    updateLiability,
    deleteLiability,
    getTotalAssets,
    getTotalLiabilities,
    getNetWorth
  } = useAppStore()

  const [assetModal, setAssetModal] = useState<{ open: boolean; editPosition?: AssetPosition }>({ open: false })
  const [liabilityModal, setLiabilityModal] = useState<{ open: boolean; liability?: Liability }>({ open: false })
  const [bulkGoldModal, setBulkGoldModal] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

  const goldPositions = useMemo(
    () => assetPositions.filter((p) => p.category === 'gold'),
    [assetPositions]
  )

  const totalAssets = getTotalAssets()
  const totalLiabilities = getTotalLiabilities()
  const netWorth = getNetWorth()

  const totalCostBasis = useMemo(
    () => assetPositions.reduce((sum, p) => sum + p.purchaseValue, 0),
    [assetPositions]
  )
  const totalGain = totalAssets - totalCostBasis
  const totalGainPct = totalCostBasis > 0 ? (totalGain / totalCostBasis) * 100 : 0

  // Varlık Geçmişi chart data
  const snapshotData = useMemo(() => {
    const history = getAssetHistoryTimeline(assetPositions, assetValuations)
    return history.slice(-24).map(({ date, totalAssets: ta }) => ({
      date: format(parseISO(date), 'dd MMM', { locale: tr }),
      Varlık: ta,
      Borç: totalLiabilities,
      'Net Değer': ta - totalLiabilities
    }))
  }, [assetPositions, assetValuations, totalLiabilities])

  // Valuation map: positionId → sorted valuations (newest first)
  const valuationsByPosition = useMemo(() => {
    const map = new Map<string, AssetValuation[]>()
    for (const v of assetValuations) {
      if (!map.has(v.positionId)) map.set(v.positionId, [])
      map.get(v.positionId)!.push(v)
    }
    for (const [id, vals] of map) {
      map.set(id, [...vals].sort((a, b) => b.date.localeCompare(a.date)))
    }
    return map
  }, [assetValuations])

  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  // Portfolio allocation per category
  const allocationData = useMemo(() => {
    const grouped: Record<string, number> = {}
    for (const p of assetPositions) {
      grouped[p.category] = (grouped[p.category] ?? 0) + p.currentValue
    }
    return grouped
  }, [assetPositions])

  return (
    <div className="flex flex-col gap-6 p-6 h-full overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Yatırımlar & Varlıklar</h1>
          <p className="text-slate-400 text-sm mt-0.5">Portföy yönetimi</p>
        </div>
        <Button onClick={() => setAssetModal({ open: true })}>
          <Plus size={16} />
          Varlık İşlemi
        </Button>
      </div>

      {/* Summary cards — row 1: asset metrics */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-slate-400 text-xs mb-1">Toplam Varlık</p>
            <p className="text-2xl font-bold text-emerald-400">{formatCurrency(totalAssets)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-slate-400 text-xs mb-1">Toplam Maliyet</p>
            <p className="text-2xl font-bold text-slate-300">{formatCurrency(totalCostBasis)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-slate-400 text-xs mb-1">Toplam Kazanç</p>
            <p className={`text-2xl font-bold ${totalGain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatCurrency(totalGain)}
            </p>
            {totalCostBasis > 0 && (
              <p className={`text-xs mt-0.5 ${totalGain >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                {totalGain >= 0 ? '+' : ''}{totalGainPct.toFixed(1)}%
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Summary cards — row 2: net position */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-slate-400 text-xs mb-1">Toplam Borç</p>
            <p className="text-2xl font-bold text-rose-400">{formatCurrency(totalLiabilities)}</p>
          </CardContent>
        </Card>
        <Card className="border-indigo-500/30">
          <CardContent className="p-5">
            <p className="text-slate-400 text-xs mb-1">Net Değer</p>
            <p className={`text-2xl font-bold ${netWorth >= 0 ? 'text-indigo-400' : 'text-rose-400'}`}>
              {formatCurrency(netWorth)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Varlık Geçmişi chart */}
      {snapshotData.length > 1 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Varlık Geçmişi</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={snapshotData}>
                <defs>
                  <linearGradient id="assetGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={CHART_COLORS.success} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={CHART_COLORS.success} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={CHART_COLORS.primary} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatShortCurrency(v)} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <Area type="monotone" dataKey="Varlık" stroke={CHART_COLORS.success} fill="url(#assetGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="Net Değer" stroke={CHART_COLORS.primary} fill="url(#nwGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Asset Positions list */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Varlıklar</CardTitle>
            {goldPositions.some((p) => p.goldUnit) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBulkGoldModal(true)}
                className="text-amber-400 border-amber-500/30 hover:bg-amber-500/10 hover:text-amber-300"
              >
                🥇 Tüm Altınları Güncelle
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {assetPositions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-slate-500">
              <p className="text-sm">Henüz varlık eklemediniz</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setAssetModal({ open: true })}>
                <Plus size={14} />
                İlk Alımı Ekle
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {assetPositions.map((pos) => {
                  const info = ASSET_CATEGORIES.find((c) => c.value === pos.category)
                  const valuations = valuationsByPosition.get(pos.id) ?? []
                  const gain = pos.currentValue - pos.purchaseValue
                  const gainPct = pos.purchaseValue > 0 ? (gain / pos.purchaseValue) * 100 : 0
                  const isExpanded = expandedIds.has(pos.id)

                  return (
                    <motion.div
                      key={pos.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      {/* Position row */}
                      <div className="flex items-start justify-between p-3 rounded-xl bg-slate-800/50 border border-white/5 group hover:border-white/10 transition-all">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                            style={{ background: `${info?.color}20` }}
                          >
                            {info?.icon}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm text-slate-200 font-medium truncate">{pos.name}</p>
                            <p className="text-xs text-slate-500">
                              {pos.category === 'gold' && pos.goldUnit && pos.goldQuantity != null ? (
                                <>
                                  {info?.label} · {pos.goldQuantity} {GOLD_UNIT_LABELS[pos.goldUnit]} · Alış: {formatCurrency(pos.goldUnitPrice ?? pos.purchaseValue)}/{pos.goldUnit}
                                </>
                              ) : (
                                <>
                                  {info?.label} · Alış: {formatCurrency(pos.purchaseValue)} · {formatDate(pos.purchaseDate)}
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-3">
                          <div className="text-right">
                            <p className="text-sm font-semibold text-slate-100">{formatCurrency(pos.currentValue)}</p>
                            <div className={`flex items-center justify-end gap-0.5 text-xs ${gain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {gain >= 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                              {gain >= 0 ? '+' : ''}{gainPct.toFixed(1)}%
                            </div>
                          </div>

                          {/* Valuation history toggle */}
                          <button
                            onClick={() => toggleExpand(pos.id)}
                            className="flex items-center gap-0.5 text-xs text-slate-500 hover:text-indigo-400 px-2 py-1 rounded-lg hover:bg-indigo-500/10 transition-all"
                            title={isExpanded ? 'Geçmişi gizle' : 'Geçmişi göster'}
                          >
                            <span>{valuations.length}</span>
                            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </button>

                          {/* Edit / delete buttons */}
                          <div className="opacity-0 group-hover:opacity-100 flex gap-1 transition-all">
                            <button
                              onClick={() => setAssetModal({ open: true, editPosition: pos })}
                              className="text-slate-500 hover:text-indigo-400 p-1.5 rounded-lg hover:bg-indigo-500/10 transition-all"
                            >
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
                                  <AlertDialogTitle>Varlığı Sil</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    "{pos.name}" ve tüm değer geçmişi kalıcı olarak silinecek.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>İptal</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => deleteAssetPosition(pos.id)}>Sil</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </div>
                      </div>

                      {/* Expanded valuation history */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="ml-6 mt-1 mb-1 border-l-2 border-white/5 pl-3 space-y-1">
                              {/* Purchase entry — always shown at bottom as the oldest */}
                              {[...valuations].reverse().map((v, idx) => {
                                const isLatest = idx === valuations.length - 1
                                return (
                                  <div
                                    key={v.id}
                                    className={`flex items-center justify-between px-3 py-2 rounded-lg border group/val ${
                                      isLatest
                                        ? 'bg-indigo-950/30 border-indigo-500/20'
                                        : 'bg-slate-900/50 border-white/5'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs text-slate-400">{formatDate(v.date)}</span>
                                      {isLatest && (
                                        <span className="text-xs text-indigo-400 font-medium">← güncel</span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-medium text-slate-200">{formatCurrency(v.value)}</span>
                                      <div className="opacity-0 group-hover/val:opacity-100 transition-all">
                                        <AlertDialog>
                                          <AlertDialogTrigger asChild>
                                            <button className="text-slate-600 hover:text-rose-400 p-1 rounded hover:bg-rose-500/10 transition-all">
                                              <Trash2 size={11} />
                                            </button>
                                          </AlertDialogTrigger>
                                          <AlertDialogContent>
                                            <AlertDialogHeader>
                                              <AlertDialogTitle>Değerleme Kaydını Sil</AlertDialogTitle>
                                              <AlertDialogDescription>
                                                {formatDate(v.date)} tarihli değerleme silinecek.
                                              </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                              <AlertDialogCancel>İptal</AlertDialogCancel>
                                              <AlertDialogAction onClick={() => deleteAssetValuation(v.id)}>Sil</AlertDialogAction>
                                            </AlertDialogFooter>
                                          </AlertDialogContent>
                                        </AlertDialog>
                                      </div>
                                    </div>
                                  </div>
                                )
                              })}
                              {/* Purchase entry at the bottom */}
                              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900/30 border border-white/5">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-slate-400">{formatDate(pos.purchaseDate)}</span>
                                  <span className="text-xs text-amber-500/80">alış</span>
                                </div>
                                <span className="text-xs text-slate-400">{formatCurrency(pos.purchaseValue)}</span>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Portfolio allocation bar */}
      {assetPositions.length > 0 && totalAssets > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Portföy Dağılımı</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-4 flex rounded-full overflow-hidden gap-0.5">
              {ASSET_CATEGORIES.map((cat) => {
                const value = allocationData[cat.value] ?? 0
                const pct = (value / totalAssets) * 100
                if (pct < 0.5) return null
                return (
                  <div
                    key={cat.value}
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, background: cat.color }}
                    title={`${cat.label}: ${pct.toFixed(1)}%`}
                  />
                )
              })}
            </div>
            <div className="flex flex-wrap gap-3 mt-3">
              {ASSET_CATEGORIES.map((cat) => {
                const value = allocationData[cat.value] ?? 0
                if (value === 0) return null
                return (
                  <div key={cat.value} className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full" style={{ background: cat.color }} />
                    <span className="text-xs text-slate-400">{cat.label}</span>
                    <span className="text-xs text-slate-200">{((value / totalAssets) * 100).toFixed(1)}%</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Liabilities */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Borçlar</CardTitle>
            <Button variant="outline" size="sm" onClick={() => setLiabilityModal({ open: true })}>
              <Plus size={14} />
              Borç Ekle
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {liabilities.length === 0 ? (
            <div className="flex items-center justify-center h-24 text-slate-500 text-sm">
              Henüz borç kaydı yok
            </div>
          ) : (
            <div className="space-y-2">
              {liabilities.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-rose-950/20 border border-rose-500/10 group hover:border-rose-500/20 transition-all"
                >
                  <div>
                    <p className="text-sm text-slate-200 font-medium">{l.name}</p>
                    <p className="text-xs text-slate-500">{formatDate(l.updatedAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-semibold text-rose-400">{formatCurrency(l.amount)}</p>
                    <div className="opacity-0 group-hover:opacity-100 flex gap-1 transition-all">
                      <button
                        onClick={() => setLiabilityModal({ open: true, liability: l })}
                        className="text-slate-500 hover:text-indigo-400 p-1.5 rounded-lg hover:bg-indigo-500/10"
                      >
                        <Pencil size={13} />
                      </button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <button className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/10">
                            <Trash2 size={13} />
                          </button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Borcu Sil</AlertDialogTitle>
                            <AlertDialogDescription>
                              "{l.name}" kalıcı olarak silinecek. Emin misiniz?
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>İptal</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteLiability(l.id)}>Sil</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <AssetModal
        open={assetModal.open}
        editPosition={assetModal.editPosition}
        positions={assetPositions}
        onClose={() => setAssetModal({ open: false })}
        onAddPosition={addAssetPosition}
        onUpdatePosition={updateAssetPosition}
        onAddValuation={addAssetValuation}
      />
      <BulkGoldUpdateModal
        open={bulkGoldModal}
        goldPositions={goldPositions}
        onClose={() => setBulkGoldModal(false)}
        onUpdate={bulkUpdateGoldPositions}
      />
      <LiabilityModal
        open={liabilityModal.open}
        liability={liabilityModal.liability}
        onClose={() => setLiabilityModal({ open: false })}
        onSave={(data) => {
          if (liabilityModal.liability) {
            updateLiability(liabilityModal.liability.id, data)
          } else {
            addLiability(data)
          }
          setLiabilityModal({ open: false })
        }}
      />
    </div>
  )
}
