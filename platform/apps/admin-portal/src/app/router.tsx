import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation, type RouteObject } from 'react-router';
import { CMS_ENABLED } from './features';
import { Compass } from 'lucide-react';
import { AppSplash, PageLoader } from '@/components/common/Loaders';
import { useAuth } from '@/lib/auth';
import type { AdminRole } from '@nxtgen/shared-types';
import { AppShell } from './layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { SetPasswordPage } from '@/features/auth/SetPasswordPage';
import { RouteError } from './layout/RouteError';

// Route-level code splitting: each module loads on first visit.
const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ServicesListPage = lazy(() =>
  import('@/features/services/ServicesListPage').then((m) => ({ default: m.ServicesListPage })),
);
const ServiceEditPage = lazy(() =>
  import('@/features/services/ServiceEditPage').then((m) => ({ default: m.ServiceEditPage })),
);
const QuotationsListPage = lazy(() =>
  import('@/features/quotations/QuotationsListPage').then((m) => ({ default: m.QuotationsListPage })),
);
const QuotationDetailPage = lazy(() =>
  import('@/features/quotations/QuotationDetailPage').then((m) => ({ default: m.QuotationDetailPage })),
);
const FormsListPage = lazy(() => import('@/features/forms/FormsListPage').then((m) => ({ default: m.FormsListPage })));
const FormDesignerPage = lazy(() =>
  import('@/features/forms/FormDesignerPage').then((m) => ({ default: m.FormDesignerPage })),
);
const LeadsPage = lazy(() => import('@/features/leads/LeadsPage').then((m) => ({ default: m.LeadsPage })));
const LeadDetailPage = lazy(() =>
  import('@/features/leads/LeadDetailPage').then((m) => ({ default: m.LeadDetailPage })),
);
const SalesReportPage = lazy(() =>
  import('@/features/reports/SalesReportPage').then((m) => ({ default: m.SalesReportPage })),
);
const VisitsPage = lazy(() => import('@/features/visits/VisitsPage').then((m) => ({ default: m.VisitsPage })));
const VisitDetailPage = lazy(() =>
  import('@/features/visits/VisitDetailPage').then((m) => ({ default: m.VisitDetailPage })),
);
const ReviewsPage = lazy(() => import('@/features/reviews/ReviewsPage').then((m) => ({ default: m.ReviewsPage })));
const TestimonialsPage = lazy(() =>
  import('@/features/testimonials/TestimonialsPage').then((m) => ({ default: m.TestimonialsPage })),
);
const ProjectsListPage = lazy(() =>
  import('@/features/projects/ProjectsListPage').then((m) => ({ default: m.ProjectsListPage })),
);
const ProjectEditPage = lazy(() =>
  import('@/features/projects/ProjectEditPage').then((m) => ({ default: m.ProjectEditPage })),
);
const FaqsPage = lazy(() => import('@/features/faqs/FaqsPage').then((m) => ({ default: m.FaqsPage })));
const StatisticsPage = lazy(() =>
  import('@/features/statistics/StatisticsPage').then((m) => ({ default: m.StatisticsPage })),
);
const AreasPage = lazy(() => import('@/features/areas/AreasPage').then((m) => ({ default: m.AreasPage })));
const PagesListPage = lazy(() => import('@/features/pages/PagesListPage').then((m) => ({ default: m.PagesListPage })));
const PageEditorPage = lazy(() =>
  import('@/features/pages/PageEditorPage').then((m) => ({ default: m.PageEditorPage })),
);
const PostsListPage = lazy(() => import('@/features/posts/PostsPages').then((m) => ({ default: m.PostsListPage })));
const PostEditorPage = lazy(() => import('@/features/posts/PostsPages').then((m) => ({ default: m.PostEditorPage })));
const SiteSettingsPage = lazy(() =>
  import('@/features/site/SiteSettingsPage').then((m) => ({ default: m.SiteSettingsPage })),
);
const MenusPage = lazy(() => import('@/features/site/MenusPage').then((m) => ({ default: m.MenusPage })));
const RedirectsPage = lazy(() =>
  import('@/features/redirects/RedirectsPage').then((m) => ({ default: m.RedirectsPage })),
);
const QuoteEstimatorPage = lazy(() =>
  import('@/features/estimator/QuoteEstimatorPage').then((m) => ({ default: m.QuoteEstimatorPage })),
);
const MediaLibraryPage = lazy(() =>
  import('@/features/media/MediaLibrary').then((m) => ({ default: m.MediaLibraryPage })),
);
const UsersPage = lazy(() => import('@/features/users/UsersPage').then((m) => ({ default: m.UsersPage })));
const AuditPage = lazy(() => import('@/features/audit/AuditPage').then((m) => ({ default: m.AuditPage })));

function NotFound() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-center">
      <div className="flex flex-col items-center">
        <div className="mb-4 grid size-11 place-items-center rounded-xl border bg-card shadow-raised">
          <Compass className="size-5 text-muted-foreground" aria-hidden />
        </div>
        <p className="font-mono text-[11px] tracking-widest text-muted-foreground">404</p>
        <h1 className="mt-1 text-lg font-semibold">This screen doesn’t exist</h1>
        <p className="mt-1 text-[12.5px] text-muted-foreground">Use the sidebar or press ⌘K to find what you need.</p>
      </div>
    </div>
  );
}

/** Protected route: redirects to /login and comes back afterwards. */
function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <AppSplash />;
  if (status !== 'ready') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return (
    <Suspense fallback={<PageLoader />}>
      <Outlet />
    </Suspense>
  );
}

/**
 * Screens that need at least `min`. Workers (below viewer) only have Visits, so anything else
 * sends them there; other roles without access go to the dashboard. The API enforces the same.
 */
function RoleRoute({ min }: { min: AdminRole }) {
  const { can } = useAuth();
  if (can(min)) return <Outlet />;
  return <Navigate to={can('viewer') ? '/' : '/visits'} replace />;
}

/**
 * Website CMS screens (Pages, Blog, Media library, Menus, Redirects): archived for launch, see
 * app/features.ts. While switched off their addresses go to the dashboard.
 */
const cmsRoutes: RouteObject[] = CMS_ENABLED
  ? [
      {
        path: 'pages',
        handle: { crumb: 'Pages' },
        children: [
          { index: true, element: <PagesListPage /> },
          { path: ':id', element: <PageEditorPage />, handle: { crumb: 'Edit page' } },
        ],
      },
      {
        path: 'posts',
        handle: { crumb: 'Blog' },
        children: [
          { index: true, element: <PostsListPage /> },
          { path: 'new', element: <PostEditorPage />, handle: { crumb: 'New article' } },
          { path: ':id', element: <PostEditorPage />, handle: { crumb: 'Edit article' } },
        ],
      },
      { path: 'media', element: <MediaLibraryPage />, handle: { crumb: 'Media library' } },
      { path: 'menus', element: <MenusPage />, handle: { crumb: 'Menus' } },
      { path: 'redirects', element: <RedirectsPage />, handle: { crumb: 'Redirects' } },
    ]
  : ['pages', 'pages/*', 'posts', 'posts/*', 'media', 'menus', 'redirects'].map((path) => ({
      path,
      element: <Navigate to="/" replace />,
    }));

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, errorElement: <RouteError /> },
  // Targets of the emailed links: admin invite (API redirect_to) and password reset.
  { path: '/auth/accept', element: <SetPasswordPage />, errorElement: <RouteError /> },
  { path: '/auth/reset', element: <SetPasswordPage />, errorElement: <RouteError /> },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      {
        element: <AppShell />,
        handle: { crumb: 'Dashboard' },
        children: [
          {
            errorElement: <RouteError />,
            children: [
              // Workers and owners: scheduled visits (workers see only their own).
              {
                path: 'visits',
                handle: { crumb: 'Visits' },
                children: [
                  { index: true, element: <VisitsPage /> },
                  { path: ':id', element: <VisitDetailPage />, handle: { crumb: 'Visit' } },
                ],
              },
              {
                element: <RoleRoute min="viewer" />,
                children: [
                  { index: true, element: <DashboardPage /> },
                  // Sales: owners only (spec §1.2).
                  {
                    element: <RoleRoute min="admin" />,
                    children: [
                      {
                        path: 'quotations',
                        handle: { crumb: 'Quotations' },
                        children: [
                          { index: true, element: <QuotationsListPage /> },
                          { path: ':id', element: <QuotationDetailPage />, handle: { crumb: 'Review' } },
                        ],
                      },
                      {
                        path: 'leads',
                        handle: { crumb: 'Leads' },
                        children: [
                          { index: true, element: <LeadsPage /> },
                          { path: ':id', element: <LeadDetailPage />, handle: { crumb: 'Lead' } },
                        ],
                      },
                      { path: 'sales-report', element: <SalesReportPage />, handle: { crumb: 'Sales report' } },
                      {
                        path: 'quote-estimator',
                        element: <QuoteEstimatorPage />,
                        handle: { crumb: 'Quote estimator' },
                      },
                      {
                        path: 'forms',
                        handle: { crumb: 'Forms' },
                        children: [
                          { index: true, element: <FormsListPage /> },
                          { path: ':id', element: <FormDesignerPage />, handle: { crumb: 'Designer' } },
                        ],
                      },
                    ],
                  },
                  {
                    path: 'services',
                    handle: { crumb: 'Services' },
                    children: [
                      { index: true, element: <ServicesListPage /> },
                      { path: 'new', element: <ServiceEditPage />, handle: { crumb: 'New' } },
                      { path: ':id', element: <ServiceEditPage />, handle: { crumb: 'Edit' } },
                    ],
                  },
                  // Booking was removed (sales revamp): old links land on Visits.
                  { path: 'appointments', element: <Navigate to="/visits" replace /> },
                  { path: 'reviews', element: <ReviewsPage />, handle: { crumb: 'Reviews' } },
                  { path: 'testimonials', element: <TestimonialsPage />, handle: { crumb: 'Testimonials' } },
                  {
                    path: 'our-work',
                    handle: { crumb: 'Our work' },
                    children: [
                      { index: true, element: <ProjectsListPage /> },
                      { path: 'new', element: <ProjectEditPage />, handle: { crumb: 'New' } },
                      { path: ':id', element: <ProjectEditPage />, handle: { crumb: 'Edit' } },
                    ],
                  },
                  { path: 'faqs', element: <FaqsPage />, handle: { crumb: 'FAQs' } },
                  { path: 'statistics', element: <StatisticsPage />, handle: { crumb: 'Statistics' } },
                  { path: 'areas', element: <AreasPage />, handle: { crumb: 'Areas' } },
                  ...cmsRoutes,
                  { path: 'settings', element: <SiteSettingsPage />, handle: { crumb: 'Site settings' } },
                  // The old "Landing page" screen edited tables that no longer exist.
                  { path: 'landing', element: <Navigate to="/settings" replace /> },
                  { path: 'users', element: <UsersPage />, handle: { crumb: 'Team' } },
                  { path: 'audit', element: <AuditPage />, handle: { crumb: 'Audit log' } },
                ],
              },
              { path: '*', element: <NotFound /> },
            ],
          },
        ],
      },
    ],
  },
]);
