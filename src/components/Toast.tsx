import { useEffect } from 'react'
import { X } from 'lucide-react'

export default function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    if (!message) return
    const t = setTimeout(onClose, 6500)
    return () => clearTimeout(t)
  }, [message, onClose])
  if (!message) return null
  return (
    <div role="status" aria-live="polite" className="on-dark pop-in fixed bottom-5 left-1/2 z-50 flex w-[min(92vw,520px)] -translate-x-1/2 items-start gap-3 rounded-lg bg-ink py-3 pl-4 pr-2 text-sm text-white shadow-xl">
      <span className="flex-1 pt-1 leading-snug">{message}</span>
      <button onClick={onClose} aria-label="Dismiss message" className="grid h-8 w-8 place-items-center rounded-md text-white/70 hover:bg-white/10 hover:text-white"><X size={16} /></button>
    </div>
  )
}
