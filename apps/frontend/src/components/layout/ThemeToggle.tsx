import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { IconButton } from '@/components/common/IconButton'
import { NEXT_THEME, useThemeStore, type ThemeMode } from '@/stores/theme'

const ICON: Record<ThemeMode, typeof Sun> = { system: Monitor, light: Sun, dark: Moon }

export function ThemeToggle({ variant = 'ghost', side = 'bottom' }: { variant?: 'ghost' | 'outline'; side?: 'bottom' | 'left' }) {
  const { t } = useTranslation()
  const mode = useThemeStore((s) => s.mode)
  const cycle = useThemeStore((s) => s.cycle)
  const Icon = ICON[mode]
  const next = NEXT_THEME[mode]
  return (
    <IconButton
      variant={variant}
      side={side}
      label={t('theme.next', { current: t(`theme.${mode}`), next: t(`theme.names.${next}`) })}
      icon={<Icon />}
      onClick={() => {
        cycle()
        toast(t(`theme.${next}`))
      }}
    />
  )
}
