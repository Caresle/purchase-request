import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { PageTitle } from '@/components/common/Panel'
import { RequestForm } from '@/components/requests/RequestForm'
import { useSaveRequest } from '@/hooks/useApi'

export function NewRequestPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const save = useSaveRequest()
  return (
    <>
      <PageTitle>{t('newRequest.title')}</PageTitle>
      <p className="mb-4 text-muted-foreground">{t('newRequest.subtitle')}</p>
      <RequestForm
        pending={save.isPending}
        onSave={async (input, submit) => {
          const r = await save.mutateAsync({ input, submit })
          navigate(`/requests/${r.id}`)
        }}
      />
    </>
  )
}
