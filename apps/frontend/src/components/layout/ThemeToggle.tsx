import { Monitor, Moon, Sun } from 'lucide-react'
import { toast } from 'sonner'
import { IconButton } from '@/components/common/IconButton'
import { NEXT_THEME, useThemeStore, type ThemeMode } from '@/stores/theme'

const META: Record<ThemeMode, { icon: typeof Sun; label: string }> = {
  system: { icon: Monitor, label: 'Theme: system' },
  light: { icon: Sun, label: 'Theme: light' },
  dark: { icon: Moon, label: 'Theme: dark' },
}

export function ThemeToggle({ variant = 'ghost', side = 'bottom' }: { variant?: 'ghost' | 'outline'; side?: 'bottom' | 'left' }) {
  const mode = useThemeStore((s) => s.mode)
  const cycle = useThemeStore((s) => s.cycle)
  const { icon: Icon, label } = META[mode]
  return (
    <IconButton
      variant={variant}
      side={side}
      label={`${label} (click for ${NEXT_THEME[mode]})`}
      icon={<Icon />}
      onClick={() => {
        cycle()
        toast(META[NEXT_THEME[mode]].label)
      }}
    />
  )
}
