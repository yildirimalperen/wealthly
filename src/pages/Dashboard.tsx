import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts'
import { TrendingUp, TrendingDown, Wallet, CreditCard, PiggyBank, Plus } from 'lucide-react'
import { subMonths, format, parseISO, isSameMonth, endOfMonth, isValid } from 'date-fns'
import { tr } from 'date-fns/locale'
import { useAppStore } from '../store/useAppStore'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { formatCurrency, formatShortCurrency, CHART_COLORS, PALETTE } from '../lib/utils'
import { getAssetHistoryTimeline, getTotalAssetsAtDate } from '../lib/assetCalculations'
import { ASSET_CATEGORIES } from '../types'
import { AddTransactionModal } from '../components/modals/AddTransactionModal'

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.4 } })
}

const CustomTooltip = ({ active, payload, label }: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string }>
  label?: string
}) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-800 border border-white/10 rounded-xl p-3 shadow-2xl">
        <p className="text-slate-400 text-xs mb-1">{label}</p>
        {payload.map((p, i) => (
          <p key={i} className="text-sm font-medium" style={{ color: p.color }}>
            {p.name}: {formatShortCurrency(p.value)}
          </p>
        ))}
      </div>
    )
  }
  return null
}

const NetWorthTooltip = ({ active, payload, label }: {
  active?: boolean
  payload?: Array<{ value: number }>
  label?: string
}) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-800 border border-white/10 rounded-xl p-3 shadow-2xl">
        <p className="text-slate-400 text-xs mb-1">{label}</p>
        <p className="text-indigo-400 text-sm font-medium">{formatCurrency(payload[0].value)}</p>
      </div>
    )
  }
  return null
}

export function Dashboard({ onQuickAdd }: { onQuickAdd: () => void }) {
  const { getMonthlyIncome, getMonthlyExpenses, getSavingsRate, assetPositions, assetValuations,
    getTotalAssets, getTotalLiabilities, getNetWorth } = useAppStore()

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1
  const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear

  const totalAssets = getTotalAssets()
  const totalLiabilities = getTotalLiabilities()
  const netWorth = getNetWorth()
  const currentIncome = getMonthlyIncome(currentYear, currentMonth)
  const currentExpenses = getMonthlyExpenses(currentYear, currentMonth)
  const savingsRate = getSavingsRate(currentYear, currentMonth)

  const prevNetWorth = useMemo(() => {
    const lastMonthEnd = endOfMonth(subMonths(now, 1))
    return getTotalAssetsAtDate(assetPositions, assetValuations, lastMonthEnd) - totalLiabilities
  }, [assetPositions, assetValuations, totalLiabilities])

  const netWorthChange = prevNetWorth !== 0 ? ((netWorth - prevNetWorth) / Math.abs(prevNetWorth)) * 100 : 0

  // Net worth timeline — one point per unique purchase/valuation date
  const timelineData = useMemo(() => {
    const history = getAssetHistoryTimeline(assetPositions, assetValuations)
    return history.slice(-12).map(({ date, totalAssets }) => ({
      date: format(parseISO(date), 'MMM yy', { locale: tr }),
      'Net Değer': totalAssets - totalLiabilities
    }))
  }, [assetPositions, assetValuations, totalLiabilities])

  // Income vs expenses vs investments — last 12 months
  const incomeExpenseData = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const d = subMonths(now, 11 - i)
      const y = d.getFullYear()
      const m = d.getMonth() + 1
      // Yatırım = sum of purchaseValues of positions bought in this calendar month
      const yatirim = assetPositions
        .filter((p) => isValid(parseISO(p.purchaseDate)) && isSameMonth(parseISO(p.purchaseDate), d))
        .reduce((sum, p) => sum + p.purchaseValue, 0)
      return {
        name: format(d, 'MMM', { locale: tr }),
        Gelir: getMonthlyIncome(y, m),
        Gider: getMonthlyExpenses(y, m),
        Yatırım: yatirim
      }
    })
  }, [getMonthlyIncome, getMonthlyExpenses, assetPositions])

  // Asset allocation — group positions by category, use current value
  const allocationData = useMemo(() => {
    const grouped: Record<string, number> = {}
    for (const p of assetPositions) {
      grouped[p.category] = (grouped[p.category] ?? 0) + p.currentValue
    }
    return Object.entries(grouped)
      .map(([cat, value]) => {
        const info = ASSET_CATEGORIES.find((c) => c.value === cat)
        return { name: info?.label ?? cat, value, color: info?.color ?? PALETTE[0] }
      })
      .filter((d) => d.value > 0)
  }, [assetPositions])

  const hasData = assetPositions.length > 0

  return (
    <div className="flex flex-col gap-6 p-6 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Ana Sayfa</h1>
          <p className="text-slate-400 text-sm mt-0.5">{format(now, 'MMMM yyyy', { locale: tr })}</p>
        </div>
        <Button onClick={onQuickAdd} className="gap-2">
          <Plus size={16} />
          Hızlı Ekle
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          {
            title: 'Net Değer',
            value: formatCurrency(netWorth),
            change: netWorthChange,
            icon: <Wallet className="text-indigo-400" size={20} />,
            color: 'text-indigo-400',
            bg: 'bg-indigo-600/10'
          },
          {
            title: 'Toplam Varlık',
            value: formatCurrency(totalAssets),
            icon: <TrendingUp className="text-emerald-400" size={20} />,
            color: 'text-emerald-400',
            bg: 'bg-emerald-600/10'
          },
          {
            title: 'Toplam Borç',
            value: formatCurrency(totalLiabilities),
            icon: <CreditCard className="text-rose-400" size={20} />,
            color: 'text-rose-400',
            bg: 'bg-rose-600/10'
          },
          {
            title: 'Tasarruf Oranı',
            value: `%${savingsRate.toFixed(1)}`,
            subtitle: `${formatShortCurrency(currentIncome - currentExpenses)} bu ay`,
            icon: <PiggyBank className="text-amber-400" size={20} />,
            color: 'text-amber-400',
            bg: 'bg-amber-600/10'
          }
        ].map((card, i) => (
          <motion.div key={card.title} custom={i} initial="hidden" animate="visible" variants={cardVariants}>
            <Card className="relative overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-slate-400 text-sm">{card.title}</span>
                  <div className={`w-9 h-9 rounded-xl ${card.bg} flex items-center justify-center`}>
                    {card.icon}
                  </div>
                </div>
                <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
                {card.change !== undefined && (
                  <div className={`flex items-center gap-1 mt-1 text-xs ${card.change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {card.change >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {Math.abs(card.change).toFixed(1)}% geçen aya göre
                  </div>
                )}
                {card.subtitle && (
                  <div className="text-slate-400 text-xs mt-1">{card.subtitle}</div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-3 gap-4">
        {/* Net Worth Timeline */}
        <motion.div
          className="col-span-2"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Card className="h-72">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Net Değer Trendi</CardTitle>
            </CardHeader>
            <CardContent>
              {timelineData.length < 2 ? (
                <EmptyChart message="Varlıklarınızı girerek net değer trendinizi görün" />
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={timelineData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                    <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatShortCurrency(v)} />
                    <Tooltip content={<NetWorthTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="Net Değer"
                      stroke={CHART_COLORS.primary}
                      strokeWidth={2.5}
                      dot={{ fill: CHART_COLORS.primary, r: 4 }}
                      activeDot={{ r: 6, fill: CHART_COLORS.primary }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Asset Allocation */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="h-72">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Varlık Dağılımı</CardTitle>
            </CardHeader>
            <CardContent>
              {allocationData.length === 0 ? (
                <EmptyChart message="Varlık ekleyin" />
              ) : (
                <div className="flex items-center gap-4">
                  <ResponsiveContainer width={140} height={140}>
                    <PieChart>
                      <Pie
                        data={allocationData}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={65}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {allocationData.map((entry, index) => (
                          <Cell key={index} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v: number) => formatShortCurrency(v)}
                        contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                        labelStyle={{ color: '#94a3b8' }}
                        itemStyle={{ color: '#e2e8f0' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex flex-col gap-1.5 flex-1">
                    {allocationData.map((d) => (
                      <div key={d.name} className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ background: d.color }} />
                        <span className="text-xs text-slate-400 truncate">{d.name}</span>
                        <span className="text-xs text-slate-200 ml-auto shrink-0">
                          {totalAssets > 0 ? `${((d.value / totalAssets) * 100).toFixed(0)}%` : '0%'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Income vs Expense Chart */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
      >
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Gelir / Gider / Yatırım (Son 12 Ay)</CardTitle>
          </CardHeader>
          <CardContent>
            {!hasData ? (
              <EmptyChart message="İşlem ekleyerek gelir/gider grafiğini görün" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={incomeExpenseData} barCategoryGap="25%">
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                  <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatShortCurrency(v)} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    wrapperStyle={{ fontSize: 12, color: '#94a3b8' }}
                    formatter={(value) => <span style={{ color: '#94a3b8' }}>{value}</span>}
                  />
                  <Bar dataKey="Gelir" fill={CHART_COLORS.success} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Gider" fill={CHART_COLORS.danger} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Yatırım" fill={CHART_COLORS.warning} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center h-36">
      <p className="text-slate-500 text-sm text-center">{message}</p>
    </div>
  )
}

export function AddTransactionFAB({ onClick }: { onClick: () => void }) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className="fixed bottom-6 right-6 w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-2xl shadow-indigo-500/40 flex items-center justify-center text-white z-50"
    >
      <Plus size={24} />
    </motion.button>
  )
}
