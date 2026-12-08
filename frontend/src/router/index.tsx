import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { PATHS } from './paths';
import { ProtectedRoute } from './ProtectedRoute';
import { AppLayout } from '../components/layout/AppLayout';
import { LoginView } from '../views/auth/LoginView';
import { DashboardView } from '../views/dashboard/DashboardView';

// Loading fallback component
const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center min-h-[350px]">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
      <span className="text-xs font-semibold text-slate-400">Modül yükleniyor...</span>
    </div>
  </div>
);

// Route-based Lazy Loaded Views (DashboardView is eager for instant startup)
const TreeView = lazy(() => import('../views/tree/TreeView').then((m) => ({ default: m.TreeView })));
const LocationsView = lazy(() => import('../views/locations/LocationsView').then((m) => ({ default: m.LocationsView })));
const DepartmentsView = lazy(() => import('../views/departments/DepartmentsView').then((m) => ({ default: m.DepartmentsView })));
const PersonnelView = lazy(() => import('../views/personnel/PersonnelView').then((m) => ({ default: m.PersonnelView })));
const CategoriesView = lazy(() => import('../views/categories/CategoriesView').then((m) => ({ default: m.CategoriesView })));
const MovementsView = lazy(() => import('../views/movements/MovementsView').then((m) => ({ default: m.MovementsView })));
const DocumentsView = lazy(() => import('../views/documents/DocumentsView').then((m) => ({ default: m.DocumentsView })));
const ReportsView = lazy(() => import('../views/reports/ReportsView').then((m) => ({ default: m.ReportsView })));
const QRCodesView = lazy(() => import('../views/qrcodes/QRCodesView').then((m) => ({ default: m.QRCodesView })));
const AssetsView = lazy(() => import('../views/assets/AssetsView').then((m) => ({ default: m.AssetsView })));
const AssetDetailView = lazy(() => import('../views/assets/AssetDetailView').then((m) => ({ default: m.AssetDetailView })));
const AssignmentsView = lazy(() => import('../views/assignments/AssignmentsView').then((m) => ({ default: m.AssignmentsView })));
const MaintenancesView = lazy(() => import('../views/maintenances/MaintenancesView').then((m) => ({ default: m.MaintenancesView })));
const StockView = lazy(() => import('../views/stock/StockView').then((m) => ({ default: m.StockView })));
const FleetView = lazy(() => import('../views/fleet/FleetView').then((m) => ({ default: m.FleetView })));
const ProcurementView = lazy(() => import('../views/procurement/ProcurementView').then((m) => ({ default: m.ProcurementView })));
const OmisTasinirView = lazy(() => import('../views/omis/OmisTasinirView').then((m) => ({ default: m.OmisTasinirView })));
const CountingView = lazy(() => import('../views/counting/CountingView').then((m) => ({ default: m.CountingView })));
const ApprovalsView = lazy(() => import('../views/approvals/ApprovalsView').then((m) => ({ default: m.ApprovalsView })));
const RealEstatesView = lazy(() => import('../views/realestate/RealEstatesView').then((m) => ({ default: m.RealEstatesView })));
const UrbanCbsView = lazy(() => import('../views/urban/UrbanCbsView').then((m) => ({ default: m.UrbanCbsView })));
const AuditLogsView = lazy(() => import('../views/audit/AuditLogsView').then((m) => ({ default: m.AuditLogsView })));
const UsersView = lazy(() => import('../views/users/UsersView').then((m) => ({ default: m.UsersView })));
const SettingsView = lazy(() => import('../views/settings/SettingsView').then((m) => ({ default: m.SettingsView })));
const ForbiddenView = lazy(() => import('../views/errors/ForbiddenView').then((m) => ({ default: m.ForbiddenView })));
const ServerErrorView = lazy(() => import('../views/errors/ServerErrorView').then((m) => ({ default: m.ServerErrorView })));
const NotFoundView = lazy(() => import('../views/notfound/NotFoundView').then((m) => ({ default: m.NotFoundView })));

export const router = createBrowserRouter([
  {
    path: PATHS.LOGIN,
    element: <LoginView />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <Navigate to={PATHS.DASHBOARD} replace />,
      },
      // 1. Dashboard (Eagerly loaded — zero chunk waterfall on launch)
      {
        path: PATHS.DASHBOARD.replace('/', ''),
        element: <DashboardView />,
      },
      // 2. Tree (STAFF excluded)
      {
        path: PATHS.TREE.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <TreeView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // 3. Locations
      {
        path: PATHS.LOCATIONS.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <LocationsView />
          </Suspense>
        ),
      },
      // 4. Departments
      {
        path: PATHS.DEPARTMENTS.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <DepartmentsView />
          </Suspense>
        ),
      },
      // 5. Personnel
      {
        path: PATHS.PERSONNEL.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <PersonnelView />
          </Suspense>
        ),
      },
      // Assets (Faz R3a)
      {
        path: PATHS.ASSETS.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <AssetsView />
          </Suspense>
        ),
      },
      // Full-Page Asset Detail (B5)
      {
        path: PATHS.ASSET_DETAIL.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <AssetDetailView />
          </Suspense>
        ),
      },
      // 6. Categories
      {
        path: PATHS.CATEGORIES.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <CategoriesView />
          </Suspense>
        ),
      },
      // Assignments (Faz R3b)
      {
        path: PATHS.ASSIGNMENTS.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <AssignmentsView />
          </Suspense>
        ),
      },
      // Maintenances (Faz R3b)
      {
        path: PATHS.MAINTENANCES.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <MaintenancesView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // 7. Movements
      {
        path: PATHS.MOVEMENTS.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <MovementsView />
          </Suspense>
        ),
      },
      // Stock (Faz R3b)
      {
        path: PATHS.STOCK.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <StockView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // Fleet (R4)
      {
        path: PATHS.FLEET.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <FleetView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // Procurement (R4)
      {
        path: PATHS.PROCUREMENT.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <ProcurementView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // OMİS E-Taşınır & Resmi Defterler (Örnek-1, 2, 7, 8, 14)
      {
        path: PATHS.OMIS.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <OmisTasinirView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // Counting (R4)
      {
        path: PATHS.COUNTING.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <CountingView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // Approvals (Dört Göz Onay)
      {
        path: PATHS.APPROVALS.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <ApprovalsView />
          </Suspense>
        ),
      },
      // 8. QR Codes
      {
        path: PATHS.QRCODES.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <QRCodesView />
          </Suspense>
        ),
      },
      // 8.1. Real Estates (Taşınmaz Yönetimi)
      {
        path: PATHS.REAL_ESTATES.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <RealEstatesView />
          </Suspense>
        ),
      },
      // 8.2. CBS Harita, Altyapı & Alo 153 / CİMER
      {
        path: PATHS.CBS_URBAN.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <UrbanCbsView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // 9. Documents
      {
        path: PATHS.DOCUMENTS.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <DocumentsView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // 10. Reports (STAFF excluded)
      {
        path: PATHS.REPORTS.replace('/', ''),
        element: (
          <ProtectedRoute forbiddenRoles={['STAFF']}>
            <Suspense fallback={<PageLoader />}>
              <ReportsView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // Audit (R4)
      {
        path: PATHS.AUDIT.replace('/', ''),
        element: (
          <ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR']}>
            <Suspense fallback={<PageLoader />}>
              <AuditLogsView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // Users (R4)
      {
        path: PATHS.USERS.replace('/', ''),
        element: (
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <Suspense fallback={<PageLoader />}>
              <UsersView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // Settings (R4)
      {
        path: PATHS.SETTINGS.replace('/', ''),
        element: (
          <ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR']}>
            <Suspense fallback={<PageLoader />}>
              <SettingsView />
            </Suspense>
          </ProtectedRoute>
        ),
      },
      // Error Pages (B6)
      {
        path: PATHS.FORBIDDEN.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <ForbiddenView />
          </Suspense>
        ),
      },
      {
        path: PATHS.SERVER_ERROR.replace('/', ''),
        element: (
          <Suspense fallback={<PageLoader />}>
            <ServerErrorView />
          </Suspense>
        ),
      },
      // 404 in layout
      {
        path: '*',
        element: (
          <Suspense fallback={<PageLoader />}>
            <NotFoundView />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: '*',
    element: (
      <Suspense fallback={<PageLoader />}>
        <NotFoundView />
      </Suspense>
    ),
  },
]);
