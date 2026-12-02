import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { toast } from '../../context/useToast';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { getRoleRedirectTarget } from '../../utils/authRedirect';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
  unauthorizedMessage?: string | ((role?: string) => string);
}

const getDefaultUnauthorizedMessage = (role?: string): string => {
  if (role === 'ADMIN') {
    return 'Tài khoản Quản trị viên chỉ có quyền truy cập trang Quản trị.';
  }
  if (role === 'TEACHER') {
    return 'Tài khoản Giảng viên không có quyền truy cập vào trang học tập của Sinh viên.';
  }
  return 'Bạn không có quyền truy cập vào nội dung này.';
};

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles = ['STUDENT'],
  unauthorizedMessage,
}) => {
  const { user, token, isLoading, logout } = useAuth();
  const location = useLocation();

  const isActuallyAuthenticated = Boolean(token && user);
  const userRole = user?.role;
  const userStatus = user?.status;

  useEffect(() => {
    if (isActuallyAuthenticated && userStatus === 'SUSPENDED') {
      toast.error('Tài khoản của bạn đã bị khóa bởi Quản trị viên.');
      logout();
      return;
    }

    if (isActuallyAuthenticated && userRole && !allowedRoles.includes(userRole)) {
      const message =
        typeof unauthorizedMessage === 'function'
          ? unauthorizedMessage(userRole)
          : unauthorizedMessage || getDefaultUnauthorizedMessage(userRole);
      toast.error(message);
    }
  }, [
    isActuallyAuthenticated,
    userStatus,
    userRole,
    allowedRoles,
    unauthorizedMessage,
    logout,
  ]);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (!isActuallyAuthenticated) {
    const fullPath = location.pathname + location.search;
    const redirectParam =
      fullPath && !fullPath.startsWith('/login')
        ? `?redirect=${encodeURIComponent(fullPath)}`
        : '';
    return <Navigate to={`/login${redirectParam}`} replace />;
  }

  if (user?.status === 'SUSPENDED') {
    return <Navigate to="/login" replace />;
  }

  if (user && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleRedirectTarget(user.role)} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
