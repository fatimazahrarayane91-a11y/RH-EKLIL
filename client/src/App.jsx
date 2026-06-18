import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth.jsx';
import { ThemeProvider } from './hooks/useTheme.jsx';
import { useToast } from './hooks/useToast.js';
import { ToastContainer, LoadingPage } from './components/UI.jsx';
import Sidebar from './components/Sidebar.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Employees from './pages/Employees.jsx';
import Payroll from './pages/Payroll.jsx';
import { Attendance, Leaves, Virement, Reports, Users, Settings } from './pages/OtherPages.jsx';
import { Documents } from './pages/Documents.jsx';

function ProtectedLayout() {
  const { user, loading } = useAuth();
  const { toasts, show, dismiss } = useToast();
  const [collapsed, setCollapsed] = useState(false);

  if (loading) return <LoadingPage />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-950">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <main className="flex-1 overflow-y-auto">
        <div className="p-6 max-w-screen-2xl mx-auto min-h-full">
          <Routes>
            <Route path="/"            element={<Dashboard />} />
            <Route path="/employees"   element={<Employees />} />
            <Route path="/attendance"  element={<Attendance />} />
            <Route path="/leaves"      element={<Leaves />} />
            <Route path="/payroll"     element={<Payroll />} />
            <Route path="/virement"    element={<Virement />} />
            <Route path="/documents"   element={<Documents />} />
            <Route path="/reports"     element={<Reports />} />
            <Route path="/users"       element={<Users />} />
            <Route path="/settings"    element={<Settings />} />
            <Route path="*"            element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
      <ToastContainer toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

function PublicLayout() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingPage />;
  if (user) return <Navigate to="/" replace />;
  return <Login />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<PublicLayout />} />
          <Route path="/*"    element={<ProtectedLayout />} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>
  );
}
