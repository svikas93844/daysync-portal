import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthStatusResponse, AuthUser } from '../../shared/types';
import { api } from '../lib/api';

interface AuthContextValue {
  loading: boolean;
  stage: AuthStatusResponse['stage'];
  user: AuthUser | null;
  gmailOtpTarget: string;
  enrollment: AuthStatusResponse['enrollment'] | null;
  refreshAuth: () => Promise<AuthStatusResponse>;
  applyAuthResponse: (res: AuthStatusResponse) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<AuthStatusResponse['stage']>('unauthenticated');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [gmailOtpTarget, setGmailOtpTarget] = useState('svikas93844@gmail.com');
  const [enrollment, setEnrollment] = useState<AuthStatusResponse['enrollment'] | null>(null);

  const applyAuthResponse = useCallback((res: AuthStatusResponse) => {
    setStage(res.stage);
    setUser(res.user ?? null);
    if (res.gmailOtpTarget) {
      setGmailOtpTarget(res.gmailOtpTarget);
    }
    setEnrollment(res.enrollment ?? null);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await api.getAuthStatus();
      applyAuthResponse(res);
      return res;
    } catch {
      const fallback: AuthStatusResponse = { stage: 'unauthenticated' };
      applyAuthResponse(fallback);
      return fallback;
    } finally {
      setLoading(false);
    }
  }, [applyAuthResponse]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    await api.logout();
    applyAuthResponse({ stage: 'unauthenticated' });
  }, [applyAuthResponse]);

  return (
    <AuthContext.Provider
      value={{
        loading,
        stage,
        user,
        gmailOtpTarget,
        enrollment,
        refreshAuth,
        applyAuthResponse,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
