import { useEffect } from 'react';
import { authService } from '../../services/auth.service';
import type { User, UserRole } from '../../types/auth.types';

export function getUserRoleLabel(role?: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return 'Quản trị viên';
    case 'TEACHER':
      return 'Giảng viên';
    default:
      return 'Học sinh';
  }
}

export function getAuthMethodLabel(hasPassword?: boolean): string {
  return hasPassword === false ? 'Google OAuth' : 'Email & Mật khẩu';
}

export function countCompletedProfileFields(user?: User | null): number {
  if (!user) return 0;
  return [
    Boolean(user.fullName?.trim()),
    Boolean(user.phoneNumber?.trim()),
    Boolean(user.dateOfBirth),
    Boolean(user.avatarUrl?.trim()),
  ].filter(Boolean).length;
}

export function useProfileMountSync(
  isAuthenticated: boolean,
  updateUser: (user: User) => void,
): void {
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;
    authService
      .getProfile()
      .then((freshUser) => {
        if (!isMounted) return;
        updateUser(freshUser);
      })
      .catch(() => {
        // Silently continue with cached user
      });
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, updateUser]);
}
