import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import Lenis from 'lenis'
import { gsap, ScrollTrigger } from '../lib/motion'

type SmoothScrollContextValue = {
  lenis: Lenis | null
  reducedMotion: boolean
  lockScroll: () => void
  unlockScroll: () => void
  scrollToTop: (immediate?: boolean) => void
}

const SmoothScrollContext = createContext<SmoothScrollContextValue>({
  lenis: null,
  reducedMotion: false,
  lockScroll: () => {},
  unlockScroll: () => {},
  scrollToTop: () => {},
})

export function useSmoothScroll() {
  return useContext(SmoothScrollContext)
}

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) : false
  )
  const lenisRef = useRef<Lenis | null>(null)
  const lockCountRef = useRef(0)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    setReducedMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      lenisRef.current?.destroy()
      lenisRef.current = null
      setLenis(null)
      return
    }

    const instance = new Lenis({
      autoRaf: false,
      anchors: true,
      duration: 1.05,
      smoothWheel: true,
    })

    instance.on('scroll', ScrollTrigger.update)

    const tick = (time: number) => {
      instance.raf(time * 1000)
    }

    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)

    if (lockCountRef.current > 0) {
      instance.stop()
    }

    lenisRef.current = instance
    setLenis(instance)

    return () => {
      gsap.ticker.remove(tick)
      instance.off('scroll', ScrollTrigger.update)
      instance.destroy()
      lenisRef.current = null
      setLenis(null)
    }
  }, [reducedMotion])

  const lockScroll = useCallback(() => {
    lockCountRef.current += 1
    if (lockCountRef.current === 1) {
      lenisRef.current?.stop()
    }
  }, [])

  const unlockScroll = useCallback(() => {
    lockCountRef.current = Math.max(0, lockCountRef.current - 1)
    if (lockCountRef.current === 0) {
      lenisRef.current?.start()
    }
  }, [])

  const scrollToTop = useCallback((immediate = false) => {
    if (lenisRef.current && !reducedMotion) {
      lenisRef.current.scrollTo(0, { immediate })
    } else {
      window.scrollTo({ top: 0, behavior: immediate || reducedMotion ? 'auto' : 'smooth' })
    }
  }, [reducedMotion])

  return (
    <SmoothScrollContext.Provider value={{ lenis, reducedMotion, lockScroll, unlockScroll, scrollToTop }}>
      {children}
    </SmoothScrollContext.Provider>
  )
}
