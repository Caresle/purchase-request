import type { ComponentProps, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

type Props = Omit<ComponentProps<typeof Button>, 'size' | 'children'> & {
  /** Tooltip text, also used as the accessible name. */
  label: string
  icon: ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  /** Accessible name when it should differ from the tooltip (e.g. includes a user's name). */
  ariaLabel?: string
}

/** Icon-only button with a tooltip. Disabled buttons still show their tooltip. */
export function IconButton({ label, icon, side = 'bottom', ariaLabel, variant = 'outline', disabled, ...props }: Props) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A span keeps the tooltip working on a disabled button. */}
        <span className="inline-flex" tabIndex={disabled ? 0 : undefined}>
          <Button size="icon" variant={variant} aria-label={ariaLabel ?? label} disabled={disabled} {...props}>
            {icon}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
