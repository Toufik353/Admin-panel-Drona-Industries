import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, GuestOnly, RequireAuth, RequireRole } from './auth/AuthContext';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/ui';
import { ActivityPage } from './pages/Activity';
import { AdminUsersPage } from './pages/AdminUsers';
import { DashboardPage } from './pages/Dashboard';
import { OrderDetailPage, OrdersPage } from './pages/Orders';
import { PriceListDetailPage, PriceListsPage } from './pages/PriceLists';
import { ReportsPage } from './pages/Reports';
import { RewardsPage } from './pages/Rewards';
import { NotFoundPage, SettingsPage } from './pages/Settings';
import { ForgotPasswordPage, LoginPage, SetPasswordPage, SetupPage } from './pages/auth/AuthPages';
import { DealerEditPage } from './pages/dealers/DealerEdit';
import { DealerNewPage } from './pages/dealers/DealerNew';
import { DealerProfilePage } from './pages/dealers/DealerProfile';
import { DealersListPage } from './pages/dealers/DealersList';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Invitation and reset links work whether or not an admin is signed in. */}
            <Route path="/set-password" element={<SetPasswordPage />} />

            <Route element={<GuestOnly />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/setup" element={<SetupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            <Route element={<RequireAuth />}>
              <Route element={<Layout />}>
                <Route index element={<DashboardPage />} />
                <Route path="dealers" element={<DealersListPage />} />
                <Route path="dealers/new" element={<DealerNewPage />} />
                <Route path="dealers/:id" element={<DealerProfilePage />} />
                <Route path="dealers/:id/edit" element={<DealerEditPage />} />
                <Route path="activity" element={<ActivityPage />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="orders/:id" element={<OrderDetailPage />} />
                <Route path="rewards" element={<RewardsPage />} />
                <Route path="price-lists" element={<PriceListsPage />} />
                <Route path="price-lists/:id" element={<PriceListDetailPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route element={<RequireRole role="owner" />}>
                  <Route path="admin-users" element={<AdminUsersPage />} />
                </Route>
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
