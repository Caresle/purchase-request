import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { setLanguage } from '@/i18n'

/** Switches between English and Spanish. Shows the current language code, like "EN". */
export function LanguageToggle({ variant = 'ghost', side = 'bottom' }: { variant?: 'ghost' | 'outline'; side?: 'bottom' | 'left' }) {
  const { t, i18n } = useTranslation()
  const current = i18n.resolvedLanguage === 'es' ? 'es' : 'en'
  const label = t('language.button')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="icon"
          variant={variant}
          aria-label={label}
          className="text-xs font-semibold tracking-wide"
          onClick={async () => {
            await setLanguage(current === 'en' ? 'es' : 'en')
            toast(i18n.t('language.changed'))
          }}
        >
          <span lang={current}>{current.toUpperCase()}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
