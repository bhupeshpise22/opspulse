import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { Layout } from './components/Layout.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { IncidentsPage } from './pages/IncidentsPage.jsx';
import { IncidentDetailPage } from './pages/IncidentDetailPage.jsx';
import { ServicesPage } from './pages/ServicesPage.jsx';

function ProtectedPage({ children }) {
  return (
    <ProtectedRoute>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: { fontSize: '14px', borderRadius: '10px' },
          }}
        />
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route
            path="/"
            element={
              <ProtectedPage>
                <DashboardPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/incidents"
            element={
              <ProtectedPage>
                <IncidentsPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/incidents/:id"
            element={
              <ProtectedPage>
                <IncidentDetailPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/services"
            element={
              <ProtectedPage>
                <ServicesPage />
              </ProtectedPage>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
