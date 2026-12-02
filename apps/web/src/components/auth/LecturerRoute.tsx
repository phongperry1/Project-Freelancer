import React from 'react';
import { ProtectedRoute } from './ProtectedRoute';

interface LecturerRouteProps {
  children: React.ReactNode;
}

const LECTURER_ALLOWED_ROLES = ['TEACHER'];

const getLecturerUnauthorizedMessage = (role?: string): string =>
  role === 'ADMIN'
    ? 'Tài khoản Quản trị viên chỉ có quyền truy cập trang Quản trị.'
    : 'Bạn không có quyền truy cập vào Không gian Giảng viên.';

export const LecturerRoute: React.FC<LecturerRouteProps> = ({ children }) => (
  <ProtectedRoute
    allowedRoles={LECTURER_ALLOWED_ROLES}
    unauthorizedMessage={getLecturerUnauthorizedMessage}
  >
    {children}
  </ProtectedRoute>
);

export default LecturerRoute;
