import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  ArrowLeftRight,
  TrendingUp,
  Target,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Wallet
} from 'lucide-react'
import { cn } from '../lib/utils'
import type { Tab } from '../types'

interface NavItem {
  id: Tab
  label: string
  icon: React.ReactNode
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Ana Sayfa', icon: <LayoutDashboard size={20} /> },
  { id: 'transactions', label: 'Gelir / Gider', icon: <ArrowLeftRight size={20} /> },
  { id: 'investments', label: 'Yatırımlar', icon: <TrendingUp size={20} /> },
  { id: 'goals', label: 'Hedefler', icon: <Target size={20} /> },
  { id: 'reports', label: 'Raporlar', icon: <BarChart3 size={20} /> }
]

interface SidebarProps {
  activeTab: Tab
  onTabChange: (tab: Tab) => void
}

export function Sidebar({ activeTab, onTabChange }: SidebarProps) {
  const [expanded, setExpanded] = useState(true)

  return (
    <motion.aside
      animate={{ width: expanded ? 220 : 64 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      className="relative flex flex-col h-full bg-slate-900/80 border-r border-white/8 backdrop-blur-xl shrink-0"
    >
      {/* Logo */}
      <div className="flex items-center h-16 px-4 border-b border-white/8 overflow-hidden">
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Wallet size={16} className="text-white" />
          </div>
          <AnimatePresence>
            {expanded && (
              <motion.span
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
                className="font-bold text-white text-lg tracking-tight whitespace-nowrap"
              >
                WealthOS
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-4 space-y-1 px-2 overflow-hidden">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onTabChange(item.id)}
            className={cn(
              'relative flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-sm font-medium transition-all group',
              activeTab === item.id
                ? 'bg-indigo-600/20 text-indigo-400'
                : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
            )}
          >
            {activeTab === item.id && (
              <motion.div
                layoutId="activeTab"
                className="absolute inset-0 rounded-xl bg-indigo-600/20 border border-indigo-500/30"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
            <span className="relative shrink-0">{item.icon}</span>
            <AnimatePresence>
              {expanded && (
                <motion.span
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.15 }}
                  className="relative whitespace-nowrap"
                >
                  {item.label}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        ))}
      </nav>

      {/* Settings */}
      <div className="p-2 border-t border-white/8">
        <button
          onClick={() => onTabChange('settings')}
          className={cn(
            'relative flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
            activeTab === 'settings'
              ? 'bg-indigo-600/20 text-indigo-400'
              : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
          )}
        >
          {activeTab === 'settings' && (
            <motion.div
              layoutId="activeTab"
              className="absolute inset-0 rounded-xl bg-indigo-600/20 border border-indigo-500/30"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            />
          )}
          <span className="relative shrink-0">
            <Settings size={20} />
          </span>
          <AnimatePresence>
            {expanded && (
              <motion.span
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.15 }}
                className="relative whitespace-nowrap"
              >
                Ayarlar
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="absolute -right-3 top-20 z-10 h-6 w-6 rounded-full bg-slate-700 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-600 transition-all shadow-lg"
      >
        {expanded ? <ChevronLeft size={12} /> : <ChevronRight size={12} />}
      </button>
    </motion.aside>
  )
}
