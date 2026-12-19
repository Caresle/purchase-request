import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import type { PerPage } from '@/api/types'
import { IconButton } from '@/components/common/IconButton'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const SIZES: PerPage[] = [5, 10, 20]

interface Props {
  page: number
  pageCount: number
  perPage: PerPage
  total: number
  onPage: (page: number) => void
  onPerPage: (perPage: PerPage) => void
}

export function Pagination({ page, pageCount, perPage, total, onPage, onPerPage }: Props) {
  const { t } = useTranslation()
  const from = (page - 1) * perPage + 1
  const to = Math.min(page * perPage, total)
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground">
        <Trans
          i18nKey="list.showing"
          values={{ from, to, total }}
          components={{ b: <b className="text-foreground" /> }}
        />
      </p>
      <nav aria-label={t('list.pagination')} className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-2 whitespace-nowrap text-muted-foreground">
          <span id="per-page-label">{t('list.perPage')}</span>
          <Select value={String(perPage)} onValueChange={(v) => onPerPage(Number(v) as PerPage)}>
            <SelectTrigger className="w-[76px]" aria-labelledby="per-page-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SIZES.map((s) => (
                <SelectItem key={s} value={String(s)}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </span>
        <IconButton label={t('list.previous')} icon={<ChevronLeft />} disabled={page <= 1} onClick={() => onPage(page - 1)} />
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
          <Button
            key={n}
            size="icon"
            variant={n === page ? 'default' : 'outline'}
            aria-label={t('list.page', { n })}
            aria-current={n === page ? 'page' : undefined}
            onClick={() => onPage(n)}
          >
            {n}
          </Button>
        ))}
        <IconButton label={t('list.next')} icon={<ChevronRight />} disabled={page >= pageCount} onClick={() => onPage(page + 1)} />
      </nav>
    </div>
  )
}
