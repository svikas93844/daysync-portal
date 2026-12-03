import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { TotpVerifyPage } from './pages/TotpVerifyPage';
import { WorkspacePage } from './pages/WorkspacePage';

function AuthGateRoutes() {
  const { loading, stage } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-200">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
          <p className="text-sm font-medium text-slate-400">Loading DaySync Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          stage === 'unauthenticated' ? (
            <LoginPage />
          ) : stage === 'totp_pending' ? (
            <Navigate to="/verify-totp" replace />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route
        path="/verify-totp"
        element={
          stage === 'totp_pending' ? (
            <TotpVerifyPage />
          ) : stage === 'authenticated' ? (
            <Navigate to="/" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/"
        element={
          stage === 'authenticated' ? (
            <WorkspacePage />
          ) : stage === 'totp_pending' ? (
            <Navigate to="/verify-totp" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthGateRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
