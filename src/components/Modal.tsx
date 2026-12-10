import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

type Props = { title: string; onClose: () => void; children: ReactNode; width?: string }

/** Accessible dialog: Escape closes, focus moves in and is restored, background scroll is locked. */
export default function Modal({ title, onClose, children, width = 'max-w-lg' }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'Tab' && ref.current) {
        const items = ref.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')
        if (!items.length) return
        const first = items[0], last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [])

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center overflow-y-auto bg-ink/60 p-0 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        className={`pop-in relative w-full ${width} max-h-[100dvh] overflow-y-auto rounded-t-2xl bg-surface shadow-2xl outline-none sm:max-h-[92vh] sm:rounded-xl`}>
        <button type="button" onClick={onClose} aria-label="Close" className="icon-btn absolute right-3 top-3 z-10"><X size={18} /></button>
        {children}
      </div>
    </div>
  )
}
