import { useState } from 'react'
import { X } from 'lucide-react'
import { storage } from '../storage'

export function DataNoticeBanner() {
  const [dismissed, setDismissed] = useState(
    storage.get<boolean>('noticeDismissed', false)
  )

  if (dismissed) return null

  return (
    <div className="bg-indigo-600/20 border-b border-indigo-500/30 text-indigo-200 px-4 py-2 flex items-center justify-between text-sm shrink-0">
      <span>
        💾 Verileriniz yalnızca bu tarayıcıda saklanır.
        Kaybetmemek için <strong>Ayarlar → Veri Yedekle</strong>'yi kullanın.
      </span>
      <button
        onClick={() => {
          storage.set('noticeDismissed', true)
          setDismissed(true)
        }}
        className="ml-4 hover:text-white transition-colors shrink-0"
        aria-label="Kapat"
      >
        <X size={16} />
      </button>
    </div>
  )
}
