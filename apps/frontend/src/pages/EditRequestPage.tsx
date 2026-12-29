import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useParams } from 'react-router'
import { PageTitle, QueryState } from '@/components/common/Panel'
import { RequestForm } from '@/components/requests/RequestForm'
import { canEdit } from '@/domain/workflow'
import { useActor } from '@/hooks/useActor'
import { useRequest, useSaveRequest } from '@/hooks/useApi'

export function EditRequestPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const actor = useActor()!
  const navigate = useNavigate()
  const query = useRequest(id)
  const save = useSaveRequest(id)

  return (
    <QueryState isPending={query.isPending} error={query.error}>
      {() => {
        const r = query.data!
        // Submitting it also ends here, as it is not a draft anymore
        if (!canEdit(r, actor)) return <Navigate to={`/requests/${r.id}`} replace />
        return (
          <>
            <PageTitle className="mb-4">{t('newRequest.editTitle', { id: r.id })}</PageTitle>
            <RequestForm
              initial={r}
              pending={save.isPending}
              onSave={async (input, submit) => {
                await save.mutateAsync({ input, submit })
                navigate(`/requests/${r.id}`)
              }}
            />
          </>
        )
      }}
    </QueryState>
  )
}
