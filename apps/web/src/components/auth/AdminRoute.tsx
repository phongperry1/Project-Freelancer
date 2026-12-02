import React from 'react';
import { ProtectedRoute } from './ProtectedRoute';

interface AdminRouteProps {
  children: React.ReactNode;
}

const ADMIN_ALLOWED_ROLES = ['ADMIN'];

export const AdminRoute: React.FC<AdminRouteProps> = ({ children }) => (
  <ProtectedRoute
    allowedRoles={ADMIN_ALLOWED_ROLES}
    unauthorizedMessage="Bạn không có quyền truy cập vào trang quản trị."
  >
    {children}
  </ProtectedRoute>
);

export default AdminRoute;
