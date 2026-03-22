import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from './store/useAppStore'
import { Sidebar } from './components/Sidebar'
import { Dashboard } from './pages/Dashboard'
import { Transactions } from './pages/Transactions'
import { Investments } from './pages/Investments'
import { Goals } from './pages/Goals'
import { Reports } from './pages/Reports'
import { Settings } from './pages/Settings'
import { AddTransactionModal } from './components/modals/AddTransactionModal'
import { ErrorBoundary } from './components/ErrorBoundary'
import { DataNoticeBanner } from './components/DataNoticeBanner'
import type { Tab } from './types'

const pageVariants = {
  initial: { opacity: 0, x: 8 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -8 }
}

export function App() {
  const { loadFromStore, processRecurringRules, isLoaded, settings } = useAppStore()
  const [activeTab, setActiveTab] = useState<Tab>('dashboard')
  const [quickAddOpen, setQuickAddOpen] = useState(false)

  useEffect(() => {
    loadFromStore().then(() => {
      // After data is loaded, generate any missing recurring transactions
      processRecurringRules()
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Apply theme on load
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark')
  }, [settings.theme])

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 animate-pulse" />
          <p className="text-slate-400 text-sm">Yükleniyor...</p>
        </div>
      </div>
    )
  }

  const renderPage = () => {
    const wrap = (title: string, node: React.ReactNode) => (
      <ErrorBoundary fallbackTitle={title}>{node}</ErrorBoundary>
    )
    switch (activeTab) {
      case 'dashboard':
        return wrap('Dashboard Hatası', <Dashboard onQuickAdd={() => setQuickAddOpen(true)} />)
      case 'transactions':
        return wrap('Gelir/Gider Hatası', <Transactions />)
      case 'investments':
        return wrap('Yatırımlar Hatası', <Investments />)
      case 'goals':
        return wrap('Hedefler Hatası', <Goals />)
      case 'reports':
        return wrap('Raporlar Hatası', <Reports />)
      case 'settings':
        return wrap('Ayarlar Hatası', <Settings />)
      default:
        return wrap('Dashboard Hatası', <Dashboard onQuickAdd={() => setQuickAddOpen(true)} />)
    }
  }

  return (
    <div className="flex flex-col h-screen bg-[#0F1117] text-slate-100 overflow-hidden font-sans">
      <DataNoticeBanner />
      <div className="flex flex-1 overflow-hidden">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main content */}
      <main className="flex-1 overflow-hidden relative">
        {/* Header bar */}
        <div className="h-16 flex items-center px-6 border-b border-white/5 bg-slate-900/40 backdrop-blur-sm">
          <p className="text-slate-300 text-sm">
            Merhaba, <span className="font-semibold text-white">{settings.userName}</span> 👋
          </p>
        </div>

        {/* Page content with transition */}
        <div className="h-[calc(100vh-4rem)] overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="h-full"
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Global quick-add modal */}
      <AddTransactionModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
      />
      </div>
    </div>
  )
}
