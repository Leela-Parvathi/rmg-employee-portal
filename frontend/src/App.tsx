import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { ProjectDirectoryPage } from './pages/ProjectDirectoryPage';
import { EmployeeProfilePage } from './pages/EmployeeProfilePage';
import { AvailabilityPage } from './pages/AvailabilityPage';
import { InterviewsPage } from './pages/InterviewsPage';
import { AdminPage } from './pages/AdminPage';

function ProtectedRoute({
  children,
  adminOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="p-8 text-sm text-slate-500">Loading...</div>;
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }
  if (adminOnly && user.userType !== 'ADMIN_RMG') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route
              path="/directory"
              element={
                <ProtectedRoute adminOnly>
                  <DirectoryPage />
                </ProtectedRoute>
              }
            />
            <Route path="/projects" element={<ProjectDirectoryPage />} />
            <Route path="/my-profile" element={<EmployeeProfilePage isSelfRoute />} />
            <Route path="/employees/:id" element={<EmployeeProfilePage />} />
            <Route
              path="/availability"
              element={
                <ProtectedRoute adminOnly>
                  <AvailabilityPage />
                </ProtectedRoute>
              }
            />
            <Route path="/interviews" element={<InterviewsPage />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
