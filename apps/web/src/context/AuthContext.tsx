import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import type {
  LoginCredentials,
  GoogleAuthPayload,
  AuthResponse,
  VerifyDeviceOtpPayload,
  ResendDeviceOtpPayload,
  OtpResponse,
  User,
} from '../types/auth.types';
import { authService } from '../services/auth.service';
import { AuthContext, type AuthContextType } from './authContextDef';
import { SessionTerminatedPage } from '../pages/auth/SessionTerminatedPage';
import deviceDetectedIllustration from '../assets/images/device-detected.png';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(() =>
    authService.getStoredUser(),
  );
  const [token, setToken] = useState<string | null>(() =>
    authService.getStoredToken(),
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    return authService.hasSession();
  });
  const [isSessionTerminated, setIsSessionTerminated] =
    useState<boolean>(false);
  const [sessionTerminatedReason, setSessionTerminatedReason] =
    useState<string>('');

  useEffect(() => {
    let isMounted = true;
    const initializeAuth = async () => {
      if (authService.hasSession()) {
        try {
          const res = await authService.refreshTokens();
          if (isMounted) {
            if (res?.accessToken) {
              setToken(res.accessToken);
              if (res.user) {
                setUser(res.user);
              }
            } else {
              setToken(null);
              setUser(null);
            }
          }
        } catch {
          authService.logout();
          if (isMounted) {
            setToken(null);
            setUser(null);
          }
        }
      }
      if (isMounted) {
        setIsLoading(false);
      }
    };

    void initializeAuth();

    const handleAuthRefreshed = (e: Event) => {
      if (!isMounted) return;
      const data = (e as CustomEvent<AuthResponse>).detail;
      if (data?.accessToken) {
        setToken(data.accessToken);
        if (data.user) {
          setUser(data.user);
        }
      }
    };

    const handleAuthCleared = () => {
      if (!isMounted) return;
      setToken(null);
      setUser(null);
    };

    window.addEventListener('tku:auth-refreshed', handleAuthRefreshed);
    window.addEventListener('tku:auth-cleared', handleAuthCleared);

    return () => {
      isMounted = false;
      window.removeEventListener('tku:auth-refreshed', handleAuthRefreshed);
      window.removeEventListener('tku:auth-cleared', handleAuthCleared);
    };
  }, []);

  useEffect(() => {
    if (!token) return;

    const expSeconds = authService.getTokenExpiry(token);
    if (!expSeconds) return;

    const expMs = expSeconds * 1000;
    const now = Date.now();
    const delayMs = Math.max(expMs - now - 60_000, 5_000);

    const timerId = setTimeout(async () => {
      try {
        const res = await authService.refreshTokens();
        if (res?.accessToken) {
          setToken(res.accessToken);
          if (res.user) {
            setUser(res.user);
          }
        }
      } catch (err) {
        void err;
      }
    }, delayMs);

    return () => {
      clearTimeout(timerId);
    };
  }, [token]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const img = new Image();
      img.src = deviceDetectedIllustration;
    }
  }, []);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<AuthResponse> => {
      const result = await authService.login(credentials);
      if (result.accessToken && result.user) {
        setToken(result.accessToken);
        setUser(result.user);
      }
      return result;
    },
    [],
  );

  const loginWithGoogle = useCallback(
    async (payload: GoogleAuthPayload): Promise<AuthResponse> => {
      const result = await authService.loginWithGoogle(payload);
      if (result.accessToken && result.user) {
        setToken(result.accessToken);
        setUser(result.user);
      }
      return result;
    },
    [],
  );

  const verifyDeviceOtp = useCallback(
    async (payload: VerifyDeviceOtpPayload): Promise<AuthResponse> => {
      const result = await authService.verifyDeviceOtp(payload);
      if (result.accessToken && result.user) {
        setToken(result.accessToken);
        setUser(result.user);
      }
      return result;
    },
    [],
  );

  const resendDeviceOtp = useCallback(
    async (payload: ResendDeviceOtpPayload): Promise<OtpResponse> => {
      return authService.resendDeviceOtp(payload);
    },
    [],
  );

  const logout = useCallback(() => {
    authService.logout();
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((updatedUser: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const merged = { ...prev, ...updatedUser };
      authService.setStoredUser(merged);
      return merged;
    });
  }, []);

  const refreshUserProfile = useCallback(async () => {
    try {
      const freshUser = await authService.getProfile();
      setUser(freshUser);
    } catch (err) {
      void err;
    }
  }, []);

  const closeSessionTerminatedModal = useCallback(() => {
    authService.logout();
    setToken(null);
    setUser(null);
    setIsSessionTerminated(false);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }, []);

  const handleSessionTerminatedBack = useCallback(() => {
    authService.logout();
    setToken(null);
    setUser(null);
    setIsSessionTerminated(false);
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  }, []);

  useEffect(() => {
    if (!token || isSessionTerminated) return;

    let isMounted = true;
    let isChecking = false;
    let lastCheckTime = 0;

    const performSessionCheck = async (force = false) => {
      if (isChecking) return;

      const now = Date.now();
      if (!force && now - lastCheckTime < 2500) {
        return;
      }

      if (
        typeof document !== 'undefined' &&
        document.visibilityState !== 'visible'
      ) {
        return;
      }

      try {
        isChecking = true;
        lastCheckTime = now;
        const res = await authService.checkSession();
        if (!isMounted) return;

        if (res && res.valid === false) {
          if (res.code === 'TOKEN_EXPIRED') {
            const refreshRes = await authService.refreshTokens();
            if (!isMounted) return;
            if (refreshRes?.accessToken) {
              setToken(refreshRes.accessToken);
              if (refreshRes.user) {
                setUser(refreshRes.user);
              }
            } else {
              authService.logout();
              setToken(null);
              setUser(null);
              if (
                typeof window !== 'undefined' &&
                !window.location.pathname.startsWith('/login')
              ) {
                window.location.href = '/login?expired=1';
              }
            }
            return;
          }

          if (res.code === 'SESSION_TERMINATED') {
            setSessionTerminatedReason(
              res.message ||
                'Tài khoản của bạn vừa đăng nhập ở một thiết bị hoặc trình duyệt khác. Vui lòng xác nhận đăng xuất khỏi thiết bị này.',
            );
            setIsSessionTerminated(true);
            return;
          }

          if (res.code === 'UNAUTHORIZED') {
            authService.logout();
            setToken(null);
            setUser(null);
            return;
          }
        }
      } catch (err) {
        void err;
      } finally {
        isChecking = false;
      }
    };

    const intervalId = setInterval(() => {
      void performSessionCheck();
    }, 3500);

    const handleVisibilityOrFocus = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible'
      ) {
        void performSessionCheck(true);
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === authService.sessionFlagKey && !e.newValue) {
        authService.logout();
        setToken(null);
        setUser(null);
      } else if (e.key === 'tku_device_id') {
        void performSessionCheck(true);
      }
    };

    const handleUserInteraction = () => {
      void performSessionCheck();
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('click', handleUserInteraction, { passive: true });

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('click', handleUserInteraction);
    };
  }, [token, isSessionTerminated]);

  const contextValue = useMemo<AuthContextType>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isLoading,
      login,
      loginWithGoogle,
      verifyDeviceOtp,
      resendDeviceOtp,
      logout,
      updateUser,
      refreshUserProfile,
      isSessionTerminated,
      sessionTerminatedReason,
      closeSessionTerminatedModal,
      handleSessionTerminatedBack,
    }),
    [
      user,
      token,
      isLoading,
      login,
      loginWithGoogle,
      verifyDeviceOtp,
      resendDeviceOtp,
      logout,
      updateUser,
      refreshUserProfile,
      isSessionTerminated,
      sessionTerminatedReason,
      closeSessionTerminatedModal,
      handleSessionTerminatedBack,
    ],
  );

  if (isSessionTerminated) {
    return (
      <AuthContext.Provider value={contextValue}>
        <SessionTerminatedPage
          onLogout={closeSessionTerminatedModal}
          onBack={handleSessionTerminatedBack}
        />
      </AuthContext.Provider>
    );
  }

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
