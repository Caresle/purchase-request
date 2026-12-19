import { useEffect } from 'react'
import { applyTheme, useThemeStore } from '@/stores/theme'

/** Applies the theme class and follows OS changes while in "system" mode. */
export function useThemeSync() {
  const mode = useThemeStore((s) => s.mode)
  useEffect(() => {
    applyTheme(mode)
    if (mode !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [mode])
}
