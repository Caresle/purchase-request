import { createBrowserRouter } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth, RequirePermission } from '@/components/layout/guards'
import { RolesPage } from '@/pages/admin/RolesPage'
import { SettingsPage } from '@/pages/admin/SettingsPage'
import { UsersPage } from '@/pages/admin/UsersPage'
import { EditRequestPage } from '@/pages/EditRequestPage'
import { HomePage } from '@/pages/HomePage'
import { LoginPage } from '@/pages/LoginPage'
import { NewRequestPage } from '@/pages/NewRequestPage'
import { RequestDetailPage } from '@/pages/RequestDetailPage'
import { RequestsListPage } from '@/pages/RequestsListPage'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'requests', element: <RequestsListPage /> },
          {
            path: 'requests/new',
            element: (
              <RequirePermission permission="create_request">
                <NewRequestPage />
              </RequirePermission>
            ),
          },
          { path: 'requests/:id', element: <RequestDetailPage /> },
          {
            path: 'requests/:id/edit',
            element: (
              <RequirePermission permission="create_request">
                <EditRequestPage />
              </RequirePermission>
            ),
          },
          {
            path: 'admin/users',
            element: (
              <RequirePermission permission="manage_users">
                <UsersPage />
              </RequirePermission>
            ),
          },
          {
            path: 'admin/roles',
            element: (
              <RequirePermission permission="manage_roles">
                <RolesPage />
              </RequirePermission>
            ),
          },
          {
            path: 'admin/settings',
            element: (
              <RequirePermission permission="settings">
                <SettingsPage />
              </RequirePermission>
            ),
          },
          { path: '*', element: <HomePage /> },
        ],
      },
    ],
  },
])
