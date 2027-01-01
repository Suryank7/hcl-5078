import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../layouts/AppShell'
import { ProtectedRoute } from '../features/auth/ProtectedRoute'
import { SignInPage } from '../pages/auth/SignInPage'
import { SignUpPage } from '../pages/auth/SignUpPage'
import { SsoCallbackPage } from '../pages/auth/SsoCallbackPage'
import { OverviewPage } from '../pages/overview/OverviewPage'
import { RouteRegistryPage } from '../pages/routes/RouteRegistryPage'
import { RouteDetailsPage } from '../pages/routes/RouteDetailsPage'
import { RouteFormPage } from '../pages/routes/RouteFormPage'
import { AnalyticsOverviewPage } from '../pages/analytics/AnalyticsOverviewPage'
import { UsageExplorerPage } from '../pages/analytics/UsageExplorerPage'
import { RequestDetailsPage } from '../pages/analytics/RequestDetailsPage'
import { ServicesPage } from '../pages/services/ServicesPage'
import { OrganizationsPage } from '../pages/organizations/OrganizationsPage'
import { MyOrganizationPage } from '../pages/organization/MyOrganizationPage'
import { MfaPage } from '../pages/security/MfaPage'

export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  { path: '/sign-up', element: <SignUpPage /> },
  { path: '/sso/callback', element: <SsoCallbackPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <AppShell />,
        children: [
          { index: true, element: <OverviewPage /> },
          { path: 'routes', element: <RouteRegistryPage /> },
          { path: 'routes/new', element: <RouteFormPage /> },
          { path: 'routes/:id', element: <RouteDetailsPage /> },
          { path: 'routes/:id/edit', element: <RouteFormPage /> },
          { path: 'analytics', element: <AnalyticsOverviewPage /> },
          { path: 'analytics/requests', element: <UsageExplorerPage /> },
          { path: 'analytics/requests/:eventId', element: <RequestDetailsPage /> },
          { path: 'services', element: <ServicesPage /> },
          { path: 'organizations', element: <OrganizationsPage /> },
          { path: 'organization', element: <MyOrganizationPage /> },
          { path: 'security/mfa', element: <MfaPage /> },
        ],
      },
    ],
  },
])