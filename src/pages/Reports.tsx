import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { format, subMonths, startOfMonth, endOfMonth, isWithinInterval, parseISO } from 'date-fns'
import { tr } from 'date-fns/locale'
import { useAppStore } from '../store/useAppStore'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { formatCurrency, formatShortCurrency, CHART_COLORS } from '../lib/utils'
import { getTotalAssetsAtDate } from '../lib/assetCalculations'

const currentYear = new Date().getFullYear()
const years = Array.from({ length: 5 }, (_, i) => currentYear - i)
const monthsList = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: format(new Date(2024, i, 1), 'MMMM', { locale: tr })
}))

interface MonthlyReportData {
  income: number
  expenses: number
  saved: number
  savingsRate: number
  netWorth: number
  prevIncome: number
  prevExpenses: number
  txCount: number
}

interface YearlyReportData {
  monthlyBreakdown: Array<{ name: string; Gelir: number; Gider: number; Tasarruf: number }>
  totalIncome: number
  totalExpenses: number
  totalSaved: number
  bestMonth: { name: string; Tasarruf: number } | undefined
  worstMonth: { name: string; Tasarruf: number } | undefined
  avgIncome: number
  avgExpenses: number
  nwGrowth: number
}

function TrendBadge({ current, previous }: { current: number; previous: number }) {
  const diff = current - previous
  const pct = previous !== 0 ? (diff / Math.abs(previous)) * 100 : 0
  if (Math.abs(pct) < 0.5) {
    return (
      <span className="text-slate-400 text-xs flex items-center gap-1">
        <Minus size={10} /> Değişmedi
      </span>
    )
  }
  const isUp = diff > 0
  return (
    <span className={`text-xs flex items-center gap-1 ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
      {isUp ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
      {Math.abs(pct).toFixed(1)}%
    </span>
  )
}

export function Reports() {
  const { transactions, assetPositions, assetValuations, liabilities, assetSnapshots, getMonthlyIncome, getMonthlyExpenses } = useAppStore()
  const [viewMode, setViewMode] = useState<'monthly' | 'yearly'>('monthly')
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(currentYear)

  const monthlyData = useMemo((): MonthlyReportData => {
    const start = startOfMonth(new Date(selectedYear, selectedMonth - 1))
    const end = endOfMonth(start)
    const monthTx = transactions.filter((t) =>
      isWithinInterval(parseISO(t.date), { start, end })
    )
    const income = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
    const expenses = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
    const saved = income - expenses
    const savingsRate = income > 0 ? (saved / income) * 100 : 0
    const totalLiabilities = liabilities.reduce((s, l) => s + l.amount, 0)
    const netWorth = getTotalAssetsAtDate(assetPositions, assetValuations, end) - totalLiabilities

    const prevStart = startOfMonth(subMonths(start, 1))
    const prevEnd = endOfMonth(prevStart)
    const prevTx = transactions.filter((t) =>
      isWithinInterval(parseISO(t.date), { start: prevStart, end: prevEnd })
    )
    const prevIncome = prevTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
    const prevExpenses = prevTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

    return { income, expenses, saved, savingsRate, netWorth, prevIncome, prevExpenses, txCount: monthTx.length }
  }, [transactions, assetPositions, assetValuations, liabilities, selectedMonth, selectedYear])

  const yearlyData = useMemo((): YearlyReportData => {
    const monthlyBreakdown = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1
      const income = getMonthlyIncome(selectedYear, m)
      const expenses = getMonthlyExpenses(selectedYear, m)
      return {
        name: format(new Date(selectedYear, i, 1), 'MMM', { locale: tr }),
        Gelir: income,
        Gider: expenses,
        Tasarruf: Math.max(0, income - expenses)
      }
    })
    const totalIncome = monthlyBreakdown.reduce((s, m) => s + m.Gelir, 0)
    const totalExpenses = monthlyBreakdown.reduce((s, m) => s + m.Gider, 0)
    const totalSaved = totalIncome - totalExpenses
    const sorted = [...monthlyBreakdown].sort((a, b) => b.Tasarruf - a.Tasarruf)
    const bestMonth = sorted[0]
    const withIncome = monthlyBreakdown.filter((m) => m.Gelir > 0)
    const worstMonth = withIncome.length > 0 ? [...withIncome].sort((a, b) => a.Tasarruf - b.Tasarruf)[0] : undefined
    const avgIncome = totalIncome / 12
    const avgExpenses = totalExpenses / 12
    const totalLiabilities = liabilities.reduce((s, l) => s + l.amount, 0)
    const startNW = getTotalAssetsAtDate(assetPositions, assetValuations, endOfMonth(new Date(selectedYear, 0, 1))) - totalLiabilities
    const endNW = getTotalAssetsAtDate(assetPositions, assetValuations, endOfMonth(new Date(selectedYear, 11, 31))) - totalLiabilities
    return { monthlyBreakdown, totalIncome, totalExpenses, totalSaved, bestMonth, worstMonth, avgIncome, avgExpenses, nwGrowth: endNW - startNW }
  }, [transactions, assetPositions, assetValuations, liabilities, selectedYear, getMonthlyIncome, getMonthlyExpenses])

  const last12 = useMemo(() => {
    const now = new Date()
    const totalLiabilities = liabilities.reduce((s, l) => s + l.amount, 0)
    return Array.from({ length: 12 }, (_, i) => {
      const d = subMonths(now, 11 - i)
      const y = d.getFullYear()
      const m = d.getMonth() + 1
      const income = getMonthlyIncome(y, m)
      const expenses = getMonthlyExpenses(y, m)
      const eom = endOfMonth(d)
      const netWorth = getTotalAssetsAtDate(assetPositions, assetValuations, eom) - totalLiabilities
      return {
        name: format(d, 'MMM yy', { locale: tr }),
        income,
        expenses,
        netWorth
      }
    })
  }, [transactions, assetPositions, assetValuations, liabilities, getMonthlyIncome, getMonthlyExpenses])

  const avgMonthlyIncome = last12.reduce((s, m) => s + m.income, 0) / 12
  const avgMonthlyExpenses = last12.reduce((s, m) => s + m.expenses, 0) / 12
  const avgSavingsRate = avgMonthlyIncome > 0 ? ((avgMonthlyIncome - avgMonthlyExpenses) / avgMonthlyIncome) * 100 : 0
  const nwStart = last12[0].netWorth
  const nwEnd = last12[11].netWorth
  const avgMonthlyNWGrowth = (nwEnd - nwStart) / 12

  return (
    <div className="flex flex-col gap-6 p-6 h-full overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Raporlar & Analitik</h1>
          <p className="text-slate-400 text-sm mt-0.5">Finansal performans analizi</p>
        </div>
        <div className="flex bg-slate-800 rounded-xl p-1">
          {(['monthly', 'yearly'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                viewMode === m ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m === 'monthly' ? 'Aylık' : 'Yıllık'}
            </button>
          ))}
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Ort. Aylık Gelir', value: formatCurrency(avgMonthlyIncome), color: 'text-emerald-400' },
          { label: 'Ort. Aylık Gider', value: formatCurrency(avgMonthlyExpenses), color: 'text-rose-400' },
          { label: 'Tasarruf Oranı', value: `%${avgSavingsRate.toFixed(1)}`, color: 'text-indigo-400' },
          {
            label: 'Ort. Aylık NW Artışı',
            value: formatShortCurrency(avgMonthlyNWGrowth),
            color: avgMonthlyNWGrowth >= 0 ? 'text-emerald-400' : 'text-rose-400'
          }
        ].map((metric, i) => (
          <motion.div key={metric.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Card>
              <CardContent className="p-4">
                <p className="text-slate-400 text-xs mb-1">{metric.label}</p>
                <p className={`text-xl font-bold ${metric.color}`}>{metric.value}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Date selector */}
      <div className="flex items-center gap-3">
        {viewMode === 'monthly' && (
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="bg-slate-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {monthsList.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        )}
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="bg-slate-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {viewMode === 'monthly' ? (
        <MonthlyReport data={monthlyData} month={selectedMonth} year={selectedYear} TrendBadge={TrendBadge} />
      ) : (
        <YearlyReport data={yearlyData} year={selectedYear} />
      )}

      {/* Net Worth trend */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Net Değer Trendi (Son 12 Ay)</CardTitle>
        </CardHeader>
        <CardContent>
          {last12.every((d) => d.netWorth === 0) ? (
            <div className="flex items-center justify-center h-36 text-slate-500 text-sm">Varlık/borç kaydı bulunamadı</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={last12}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatShortCurrency(v)} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <Line type="monotone" dataKey="netWorth" name="Net Değer" stroke={CHART_COLORS.primary} strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function MonthlyReport({
  data,
  month,
  year,
  TrendBadge
}: {
  data: MonthlyReportData
  month: number
  year: number
  TrendBadge: React.ComponentType<{ current: number; previous: number }>
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {format(new Date(year, month - 1, 1), 'MMMM yyyy', { locale: tr })} Özeti
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              {
                label: 'Toplam Gelir',
                value: formatCurrency(data.income),
                color: 'text-emerald-400',
                trend: <TrendBadge current={data.income} previous={data.prevIncome} />
              },
              {
                label: 'Toplam Gider',
                value: formatCurrency(data.expenses),
                color: 'text-rose-400',
                trend: <TrendBadge current={data.expenses} previous={data.prevExpenses} />
              },
              {
                label: 'Net Tasarruf',
                value: formatCurrency(data.saved),
                color: data.saved >= 0 ? 'text-indigo-400' : 'text-rose-400'
              },
              { label: 'Tasarruf Oranı', value: `%${data.savingsRate.toFixed(1)}`, color: 'text-amber-400' },
              { label: 'İşlem Sayısı', value: `${data.txCount} adet`, color: 'text-slate-200' }
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between py-2 border-b border-white/5 last:border-0"
              >
                <span className="text-slate-400 text-sm">{item.label}</span>
                <div className="flex items-center gap-2">
                  {item.trend}
                  <span className={`text-sm font-semibold ${item.color}`}>{item.value}</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Net Değer (Bu Ay)</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-36">
          <div className="text-center">
            <p className="text-4xl font-bold text-indigo-400">{formatCurrency(data.netWorth)}</p>
            <p className="text-slate-400 text-sm mt-2">Ay sonu snapshot</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function YearlyReport({ data, year }: { data: YearlyReportData; year: number }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: `${year} Toplam Gelir`, value: formatCurrency(data.totalIncome), color: 'text-emerald-400' },
          { label: `${year} Toplam Gider`, value: formatCurrency(data.totalExpenses), color: 'text-rose-400' },
          {
            label: `${year} Net Tasarruf`,
            value: formatCurrency(data.totalSaved),
            color: data.totalSaved >= 0 ? 'text-indigo-400' : 'text-rose-400'
          },
          {
            label: 'NW Büyümesi',
            value: formatCurrency(data.nwGrowth),
            color: data.nwGrowth >= 0 ? 'text-emerald-400' : 'text-rose-400'
          }
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="p-4">
              <p className="text-slate-400 text-xs mb-1">{item.label}</p>
              <p className={`text-xl font-bold ${item.color}`}>{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {data.bestMonth && (
          <Card>
            <CardContent className="p-4">
              <p className="text-slate-400 text-xs mb-1">En İyi Ay</p>
              <p className="text-emerald-400 font-semibold">{data.bestMonth.name}</p>
              <p className="text-slate-300 text-sm">{formatCurrency(data.bestMonth.Tasarruf)} tasarruf</p>
            </CardContent>
          </Card>
        )}
        {data.worstMonth && (
          <Card>
            <CardContent className="p-4">
              <p className="text-slate-400 text-xs mb-1">En Düşük Ay</p>
              <p className="text-rose-400 font-semibold">{data.worstMonth.name}</p>
              <p className="text-slate-300 text-sm">{formatCurrency(data.worstMonth.Tasarruf)} tasarruf</p>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{year} Aylık Gelir / Gider</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.monthlyBreakdown} barCategoryGap="30%">
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
              <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatShortCurrency(v)} />
              <Tooltip
                formatter={(v: number) => formatCurrency(v)}
                contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                labelStyle={{ color: '#94a3b8' }}
              />
              <Legend
                wrapperStyle={{ fontSize: 12 }}
                formatter={(v) => <span style={{ color: '#94a3b8' }}>{v}</span>}
              />
              <Bar dataKey="Gelir" fill={CHART_COLORS.success} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Gider" fill={CHART_COLORS.danger} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  )
}
