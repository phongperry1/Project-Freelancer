import React, { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { getRoleRedirectTarget } from '../../utils/authRedirect';
import { AuthBanner } from './components/AuthBanner';
import { LoginForm } from './components/LoginForm';
import { RegisterForm } from './components/RegisterForm';
import { ForgotPasswordForm } from './components/ForgotPasswordForm';
import './auth.css';

type AuthMode = 'login' | 'register' | 'forgot-password';

const resolveAuthMode = (pathname: string): AuthMode => {
  if (pathname.startsWith('/register')) return 'register';
  if (pathname.startsWith('/forgot-password')) return 'forgot-password';
  return 'login';
};

/**
 * Shared persistent layout for /login, /register, and /forgot-password so switching
 * between auth modes only swaps the right-hand form without remounting or flashing.
 */
export const AuthPortal: React.FC = () => {
  const { user, token, isLoading } = useAuth();
  const location = useLocation();
  const mode = resolveAuthMode(location.pathname);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [mode]);

  if (mode !== 'forgot-password' && !isLoading && token && user) {
    const searchParams = new URLSearchParams(location.search);
    const redirectParam = searchParams.get('redirect');
    const targetUrl = getRoleRedirectTarget(user.role, redirectParam);
    return <Navigate to={targetUrl} replace />;
  }

  const isForgot = mode === 'forgot-password';

  return (
    <div className="tku-auth-page">
      <div className="tku-auth-page__ambient" />

      <div className="tku-auth-card">
        <Link
          to={isForgot ? '/login' : '/'}
          className="tku-auth-close-btn"
          title={isForgot ? 'Quay lại trang đăng nhập' : 'Quay về trang chủ'}
          aria-label="Đóng"
        >
          <X size={20} />
        </Link>

        <AuthBanner />

        <div key={mode} className="tku-auth-panel-slot">
          {mode === 'register' ? (
            <RegisterForm />
          ) : mode === 'forgot-password' ? (
            <ForgotPasswordForm />
          ) : (
            <LoginForm />
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthPortal;
