import { useState, useRef } from 'react'
import { Moon, Sun, Download, Upload, Trash2, Info } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { storage } from '../storage'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Switch } from '../components/ui/switch'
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
import type { AppStore } from '../types'

export function Settings() {
  const { settings, updateSettings } = useAppStore()
  const [nameInput, setNameInput] = useState(settings.userName)
  const [importError, setImportError] = useState('')
  const [exportSuccess, setExportSuccess] = useState(false)
  const [importSuccess, setImportSuccess] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleNameSave = () => {
    if (nameInput.trim()) {
      updateSettings({ userName: nameInput.trim() })
    }
  }

  const handleThemeToggle = (checked: boolean) => {
    const theme = checked ? 'dark' : 'light'
    updateSettings({ theme })
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }

  const handleExport = () => {
    const state = useAppStore.getState()
    const data: AppStore = {
      transactions: state.transactions,
      assetPositions: state.assetPositions,
      assetValuations: state.assetValuations,
      liabilities: state.liabilities,
      assetSnapshots: state.assetSnapshots,
      goals: state.goals,
      settings: state.settings,
      recurringRules: state.recurringRules
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `wealthly-backup-${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setExportSuccess(true)
    setTimeout(() => setExportSuccess(false), 3000)
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('')
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string) as AppStore
        storage.set('transactions', parsed.transactions ?? [])
        storage.set('assetPositions', parsed.assetPositions ?? [])
        storage.set('assetValuations', parsed.assetValuations ?? [])
        storage.set('liabilities', parsed.liabilities ?? [])
        storage.set('assetSnapshots', parsed.assetSnapshots ?? [])
        storage.set('goals', parsed.goals ?? [])
        storage.set('settings', parsed.settings ?? {})
        storage.set('recurringRules', parsed.recurringRules ?? [])
        const { loadFromStore } = useAppStore.getState()
        await loadFromStore()
        setImportSuccess(true)
        setTimeout(() => setImportSuccess(false), 3000)
      } catch {
        setImportError('Geçersiz yedek dosyası')
      }
    }
    reader.readAsText(file)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleClearData = () => {
    storage.clear()
    window.location.reload()
  }

  return (
    <div className="flex flex-col gap-6 p-6 h-full overflow-y-auto max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Ayarlar</h1>
        <p className="text-slate-400 text-sm mt-0.5">Uygulama tercihlerinizi yönetin</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profil</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>İsim</Label>
            <div className="flex gap-2 mt-1.5">
              <Input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Adınız"
                onKeyDown={(e) => e.key === 'Enter' && handleNameSave()}
              />
              <Button onClick={handleNameSave} variant="outline" size="default">
                Kaydet
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Görünüm</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {settings.theme === 'dark' ? (
                <Moon size={18} className="text-indigo-400" />
              ) : (
                <Sun size={18} className="text-amber-400" />
              )}
              <div>
                <p className="text-sm text-slate-200 font-medium">
                  {settings.theme === 'dark' ? 'Koyu Tema' : 'Açık Tema'}
                </p>
                <p className="text-xs text-slate-500">Tema tercihini değiştir</p>
              </div>
            </div>
            <Switch
              checked={settings.theme === 'dark'}
              onCheckedChange={handleThemeToggle}
            />
          </div>
        </CardContent>
      </Card>

      {/* Currency */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Para Birimi</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {['TRY', 'USD', 'EUR'].map((c) => (
              <button
                key={c}
                onClick={() => updateSettings({ currency: c })}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
                  settings.currency === c
                    ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-300'
                    : 'bg-slate-800 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {c === 'TRY' ? '₺ TRY' : c === 'USD' ? '$ USD' : '€ EUR'}
              </button>
            ))}
          </div>
          <p className="text-slate-500 text-xs mt-2">Şu an tüm değerler TRY cinsinden gösterilmektedir</p>
        </CardContent>
      </Card>

      {/* Data management */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Veri Yönetimi</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/50 border border-white/5">
            <div>
              <p className="text-sm text-slate-200 font-medium">Veriyi Dışa Aktar</p>
              <p className="text-xs text-slate-500">Tüm verilerini JSON olarak indir</p>
            </div>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download size={14} />
              {exportSuccess ? 'İndirildi ✓' : 'Dışa Aktar'}
            </Button>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/50 border border-white/5">
            <div>
              <p className="text-sm text-slate-200 font-medium">Veriyi İçe Aktar</p>
              <p className="text-xs text-slate-500">Daha önce dışa aktarılan JSON'ı yükle</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} />
              {importSuccess ? 'Yüklendi ✓' : 'İçe Aktar'}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
          {importError && <p className="text-rose-400 text-xs">{importError}</p>}

          <div className="flex items-center justify-between p-3 rounded-xl bg-rose-950/20 border border-rose-500/10">
            <div>
              <p className="text-sm text-rose-300 font-medium">Tüm Verileri Sil</p>
              <p className="text-xs text-slate-500">Bu işlem geri alınamaz</p>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  <Trash2 size={14} />
                  Sil
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Tüm Verileri Sil</AlertDialogTitle>
                  <AlertDialogDescription>
                    Tüm işlemler, varlıklar, borçlar ve hedefler kalıcı olarak silinecek. Bu işlem geri alınamaz.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>İptal</AlertDialogCancel>
                  <AlertDialogAction onClick={handleClearData}>Tümünü Sil</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      {/* App info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Uygulama Hakkında</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg">
              <Info size={18} className="text-white" />
            </div>
            <div>
              <p className="text-slate-200 font-semibold">WealthOS</p>
              <p className="text-slate-400 text-xs">Versiyon 1.0.0</p>
              <p className="text-slate-500 text-xs mt-1">
                Kişisel finans ve net değer takip uygulaması. Tüm veriler yerel olarak saklanır.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
