import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { ProtectedRoute } from './ProtectedRoute'
import { LoginPage } from '../features/auth/LoginPage'
import { DashboardPage } from '../pages/DashboardPage'
import { ProductsPage } from '../pages/catalog/ProductsPage'
import { ProductDetailPage } from '../pages/catalog/ProductDetailPage'
import { CategoriesPage } from '../pages/catalog/CategoriesPage'
import { SuppliersPage } from '../pages/catalog/SuppliersPage'
import { SupplierDetailPage } from '../pages/catalog/SupplierDetailPage'
import { WarehousesPage } from '../pages/inventory/WarehousesPage'
import { WarehouseDetailPage } from '../pages/inventory/WarehouseDetailPage'
import { InventoryPage } from '../pages/inventory/InventoryPage'
import { InventoryDetailPage } from '../pages/inventory/InventoryDetailPage'
import { ReceiptsPage, AdjustmentsPage } from '../pages/inventory/StockOperationsPage'
import { MovementsPage } from '../pages/inventory/MovementsPage'
import { LowStockPage } from '../pages/inventory/LowStockPage'
import { ReservationsPage } from '../pages/inventory/ReservationsPage'
import { ReservationDetailPage } from '../pages/inventory/ReservationDetailPage'
import { DemandForecastingPage } from '../pages/insights/DemandForecastingPage'
import { WarehouseAllocationPage } from '../pages/insights/WarehouseAllocationPage'
import { ReservationExpiryPage } from '../pages/insights/ReservationExpiryPage'
import { InventoryAnomaliesPage } from '../pages/insights/InventoryAnomaliesPage'
import { OrdersPage } from '../pages/orders/OrdersPage'
import { CreateOrderPage } from '../pages/orders/CreateOrderPage'
import { OrderDetailPage } from '../pages/orders/OrderDetailPage'
import { OrderHistoryPage } from '../pages/orders/OrderHistoryPage'
import { NotificationsPage } from '../pages/NotificationsPage'
import { UsersPage } from '../pages/admin/UsersPage'
import { RolesPage } from '../pages/admin/RolesPage'
import { ReportsPage } from '../pages/ReportsPage'
import { InsightsPage } from '../pages/InsightsPage'
import { ProfilePage } from '../pages/ProfilePage'
import { EmptyState } from '../components/ui'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:productId" element={<ProductDetailPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/suppliers" element={<SuppliersPage />} />
        <Route path="/suppliers/:supplierId" element={<SupplierDetailPage />} />
        <Route path="/warehouses" element={<WarehousesPage />} />
        <Route path="/warehouses/:warehouseId" element={<WarehouseDetailPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/inventory/:productId" element={<InventoryDetailPage />} />
        <Route
          path="/inventory/receipts"
          element={
            <ProtectedRoute roles={['ADMIN', 'INVENTORY_MANAGER']}>
              <ReceiptsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/adjustments"
          element={
            <ProtectedRoute roles={['ADMIN', 'INVENTORY_MANAGER']}>
              <AdjustmentsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/inventory/movements" element={<MovementsPage />} />
        <Route path="/inventory/low-stock" element={<LowStockPage />} />
        <Route path="/reservations" element={<ReservationsPage />} />
        <Route path="/reservations/expiry" element={
          <ProtectedRoute roles={['ADMIN', 'INVENTORY_MANAGER']}>
            <ReservationExpiryPage />
          </ProtectedRoute>
        } />
        <Route path="/reservations/:reservationId" element={<ReservationDetailPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/history" element={<OrderHistoryPage />} />
        <Route
          path="/orders/new"
          element={
            <ProtectedRoute roles={['ADMIN', 'ORDER_MANAGER']}>
              <CreateOrderPage />
            </ProtectedRoute>
          }
        />
        <Route path="/orders/:orderId" element={<OrderDetailPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route
          path="/users"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <UsersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/roles"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <RolesPage />
            </ProtectedRoute>
          }
        />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/insights" element={<InsightsPage />} />
        <Route
          path="/insights/forecast"
          element={
            <ProtectedRoute roles={['ADMIN', 'INVENTORY_MANAGER']}>
              <DemandForecastingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/insights/allocation"
          element={
            <ProtectedRoute roles={['ADMIN', 'ORDER_MANAGER']}>
              <WarehouseAllocationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/insights/anomalies"
          element={
            <ProtectedRoute roles={['ADMIN', 'INVENTORY_MANAGER']}>
              <InventoryAnomaliesPage />
            </ProtectedRoute>
          }
        />
        <Route path="/profile" element={<ProfilePage />} />
        <Route
          path="*"
          element={
            <EmptyState
              title="Page not found"
              description="The page you asked for does not exist. Use the navigation to continue."
            />
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
