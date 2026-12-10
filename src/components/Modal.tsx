import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { gsap, useGSAP } from '../lib/motion'
import { useSmoothScroll } from './SmoothScrollProvider'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  width?: string
  variant?: 'dialog' | 'drawer'
}

/** Accessible dialog/drawer: Escape closes, focus moves in and is restored, Lenis & body scroll are locked. */
export default function Modal({ title, onClose, children, width = 'max-w-lg', variant = 'dialog' }: Props) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  const closingRef = useRef(false)
  closeRef.current = onClose

  const { lockScroll, unlockScroll, reducedMotion } = useSmoothScroll()

  const { contextSafe } = useGSAP(
    () => {
      const backdrop = backdropRef.current
      const panel = panelRef.current
      if (!backdrop || !panel) return

      if (reducedMotion) {
        gsap.set(backdrop, { autoAlpha: 1 })
        gsap.set(panel, { autoAlpha: 1, x: 0, y: 0, scale: 1 })
        return
      }

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22 }, 0)

      if (variant === 'drawer') {
        tl.fromTo(panel, { autoAlpha: 0, x: 36 }, { autoAlpha: 1, x: 0, duration: 0.3, clearProps: 'transform,willChange' }, 0.02)
      } else {
        tl.fromTo(
          panel,
          { autoAlpha: 0, y: 18, scale: 0.975 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.28, clearProps: 'transform,willChange' },
          0.02
        )
      }
    },
    { scope: backdropRef, dependencies: [variant, reducedMotion] }
  )

  const requestClose = useCallback(
    contextSafe(() => {
      if (closingRef.current) return
      closingRef.current = true

      const backdrop = backdropRef.current
      const panel = panelRef.current
      if (reducedMotion || !backdrop || !panel) {
        closeRef.current()
        return
      }

      const tl = gsap.timeline({
        defaults: { ease: 'power2.in' },
        onComplete: () => closeRef.current(),
      })
      if (variant === 'drawer') {
        tl.to(panel, { autoAlpha: 0, x: 28, duration: 0.18 }, 0)
      } else {
        tl.to(panel, { autoAlpha: 0, y: 12, scale: 0.98, duration: 0.17 }, 0)
      }
      tl.to(backdrop, { autoAlpha: 0, duration: 0.18 }, 0)
    }),
    [contextSafe, reducedMotion, variant]
  )

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    lockScroll()
    panelRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose()
      if (e.key === 'Tab' && panelRef.current) {
        const items = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'
        )
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      unlockScroll()
      previous?.focus?.()
    }
  }, [lockScroll, unlockScroll, requestClose])

  return (
    <div
      ref={backdropRef}
      className={
        variant === 'drawer'
          ? 'fixed inset-0 z-40 flex justify-end bg-[#05080F]/75 backdrop-blur-sm'
          : 'fixed inset-0 z-40 flex items-end justify-center overflow-y-auto bg-[#05080F]/75 p-0 backdrop-blur-sm sm:items-center sm:p-6'
      }
      onMouseDown={e => {
        if (e.target === e.currentTarget) requestClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        data-lenis-prevent
        className={
          variant === 'drawer'
            ? `relative h-[100dvh] w-full ${width} overflow-y-auto border-l border-white/10 bg-[#111827] text-slate-100 shadow-2xl outline-none`
            : `relative w-full ${width} max-h-[100dvh] overflow-y-auto rounded-t-2xl border border-white/10 bg-[#111827] text-slate-100 shadow-2xl outline-none sm:max-h-[92vh] sm:rounded-xl`
        }
      >
        <button
          type="button"
          onClick={requestClose}
          aria-label="Close"
          className="icon-btn absolute right-3.5 top-3.5 z-10"
        >
          <X size={18} />
        </button>
        {children}
      </div>
    </div>
  )
}
