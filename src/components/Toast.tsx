import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { gsap, useGSAP } from '../lib/motion'
import { useSmoothScroll } from './SmoothScrollProvider'

export default function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const { reducedMotion } = useSmoothScroll()

  useEffect(() => {
    if (!message) return
    const t = setTimeout(onClose, 6500)
    return () => clearTimeout(t)
  }, [message, onClose])

  useGSAP(
    () => {
      if (!message || !ref.current || reducedMotion) return
      gsap.fromTo(
        ref.current,
        { autoAlpha: 0, y: 14, scale: 0.97 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.25, ease: 'power3.out', clearProps: 'transform,willChange' }
      )
    },
    { scope: ref, dependencies: [message, reducedMotion] }
  )

  if (!message) return null
  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-50 flex w-[min(92vw,520px)] -translate-x-1/2 items-start gap-3 rounded-xl border border-white/15 bg-[#111827]/95 py-3 pl-4 pr-2 text-sm text-slate-100 shadow-2xl backdrop-blur-md"
    >
      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-cyan-400" aria-hidden="true" />
      <span className="flex-1 pt-0.5 leading-snug">{message}</span>
      <button
        onClick={onClose}
        aria-label="Dismiss message"
        className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
      >
        <X size={16} />
      </button>
    </div>
  )
}
