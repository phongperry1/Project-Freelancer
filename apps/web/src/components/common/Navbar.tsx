import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  LogOut,
  ChevronDown,
  BookOpen,
  Video,
  Compass,
  GraduationCap,
} from 'lucide-react';
import { MAIN_NAV_ITEMS } from '../../data/navigation.data';
import type { NavChildItem, NavIconKey } from '../../types/nav.types';
import { useAuth } from '../../context/useAuth';
import { toast } from '../../context/useToast';
import { preloadRoute, preloadRouteChunk } from '../../utils/routePreload';
import { NotificationDropdown } from './NotificationDropdown';

const NAV_ACTIVE_PREFIXES: Record<string, readonly string[]> = {
  'nav-about': ['/about', '/gioi-thieu'],
  'nav-learning': [
    '/courses',
    '/my-courses',
    '/lessons',
    '/lectures',
    '/roadmap',
    '/lo-trinh',
  ],
  'nav-courses': ['/courses'],
  'nav-lessons': ['/lessons', '/lectures'],
  'nav-roadmap': ['/roadmap', '/lo-trinh'],
  'nav-my-courses': ['/my-courses'],
  'nav-qa': ['/qa', '/hoi-dap'],
  'nav-support': ['/support', '/ho-tro'],
  'nav-privacy': ['/privacy', '/privacy-policy', '/chinh-sach-bao-mat'],
};

const isNavItemActive = (
  itemId: string,
  href: string,
  pathname: string,
  hash: string,
): boolean => {
  if (itemId === 'nav-home') {
    return pathname === '/' && !hash;
  }
  const prefixes = NAV_ACTIVE_PREFIXES[itemId];
  if (prefixes) {
    return prefixes.some((prefix) => pathname.startsWith(prefix));
  }
  if (href.startsWith('/#')) {
    return pathname === '/' && hash === href.replace('/', '');
  }
  return false;
};

const renderNavChildIcon = (icon?: NavIconKey) => {
  switch (icon) {
    case 'courses':
      return <BookOpen size={17} />;
    case 'lessons':
      return <Video size={17} />;
    case 'roadmap':
      return <Compass size={17} />;
    case 'my-courses':
      return <GraduationCap size={17} />;
    default:
      return <BookOpen size={17} />;
  }
};

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const navMenuRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isStudent = isAuthenticated && user?.role === 'STUDENT';

  const getVisibleChildren = useCallback(
    (children?: NavChildItem[]) =>
      (children ?? []).filter((child) => !child.requiresStudent || isStudent),
    [isStudent],
  );

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openDropdown = useCallback(
    (id: string) => {
      clearCloseTimer();
      setOpenDropdownId(id);
    },
    [clearCloseTimer],
  );

  const scheduleCloseDropdown = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdownId(null);
    }, 140);
  }, [clearCloseTimer]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (navMenuRef.current && !navMenuRef.current.contains(event.target as Node)) {
        setOpenDropdownId(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdownId(null);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearCloseTimer();
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [clearCloseTimer]);

  const currentPath = location.pathname + location.search;
  const isAuthPage =
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/register') ||
    location.pathname.startsWith('/forgot-password') ||
    location.pathname.startsWith('/session-terminated');
  const authRedirectQuery =
    !isAuthPage && currentPath !== '/'
      ? `?redirect=${encodeURIComponent(currentPath)}`
      : '';
  const loginLink = `/login${authRedirectQuery}`;
  const registerLink = `/register${authRedirectQuery}`;

  const activeNavId = useMemo(
    () =>
      MAIN_NAV_ITEMS.find((item) =>
        isNavItemActive(item.id, item.href, location.pathname, location.hash),
      )?.id ?? null,
    [location.pathname, location.hash],
  );

  const handleNavClick = useCallback(
    (href: string) => {
      setMobileMenuOpen(false);
      if (href.startsWith('/#')) {
        const hash = href.replace('/', '');
        if (location.pathname === '/') {
          const el = document.querySelector(hash);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
          }
        } else {
          navigate(href);
        }
      }
    },
    [location.pathname, navigate],
  );

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    toast.info('Bạn đã đăng xuất tài khoản thành công.');
    navigate('/login');
  };

  const DEFAULT_AVATAR = '/assets/default-avatar.jpg';

  const handleAvatarError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const target = e.currentTarget;
    target.onerror = null;
    if (!target.src.endsWith(DEFAULT_AVATAR)) {
      target.src = DEFAULT_AVATAR;
    }
  };

  return (
    <header className="tku-navbar-wrapper">
      <div className="tku-container tku-navbar">
        <Link to="/" className="tku-brand">
          <img
            src="/assets/logo.png"
            alt="TKU Chemistry Center"
            className="tku-brand__logo"
            width={44}
            height={44}
          />
          <div className="tku-brand__text">
            <span className="tku-brand__title">TKU</span>
            <span className="tku-brand__subtitle">TƯ DUY • KIẾN THỨC • ƯỚC MƠ</span>
          </div>
        </Link>

        <nav
          ref={navMenuRef}
          className="tku-nav-menu"
          aria-label="Điều hướng chính"
        >
          {MAIN_NAV_ITEMS.map((item) => {
            const active = item.id === activeNavId;
            const visibleChildren = getVisibleChildren(item.children);

            if (visibleChildren.length > 0) {
              const isOpen = openDropdownId === item.id;
              const publicChildren = visibleChildren.filter(
                (child) => !child.requiresStudent,
              );
              const personalChildren = visibleChildren.filter(
                (child) => child.requiresStudent,
              );

              const renderDropdownChildLink = (child: NavChildItem) => {
                const childActive = isNavItemActive(
                  child.id,
                  child.href,
                  location.pathname,
                  location.hash,
                );
                return (
                  <Link
                    key={child.id}
                    to={child.href}
                    role="menuitem"
                    onMouseEnter={() => preloadRoute(child.href)}
                    onMouseDown={() => preloadRoute(child.href)}
                    onFocus={() => preloadRoute(child.href)}
                    onClick={() => setOpenDropdownId(null)}
                    className={`tku-nav-dropdown-item ${child.requiresStudent ? 'tku-nav-dropdown-item--personal' : ''} ${childActive ? 'is-active' : ''}`}
                  >
                    <span className="tku-nav-dropdown-icon" aria-hidden="true">
                      {renderNavChildIcon(child.icon)}
                    </span>
                    <span className="tku-nav-dropdown-text">
                      <span className="tku-nav-dropdown-title">{child.label}</span>
                      <span className="tku-nav-dropdown-desc">{child.description}</span>
                    </span>
                  </Link>
                );
              };

              return (
                <div
                  key={item.id}
                  className="tku-nav-dropdown-wrap"
                  onMouseEnter={() => {
                    openDropdown(item.id);
                    visibleChildren.forEach((child) => preloadRouteChunk(child.href));
                  }}
                  onMouseLeave={scheduleCloseDropdown}
                >
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenDropdownId((prev) => (prev === item.id ? null : item.id))
                    }
                    className={`tku-nav-item tku-nav-item--trigger ${active ? 'is-active' : ''} ${isOpen ? 'is-open' : ''}`}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      size={15}
                      className={`tku-nav-chevron ${isOpen ? 'is-rotated' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div className="tku-nav-dropdown-panel" role="menu">
                      {publicChildren.map(renderDropdownChildLink)}

                      {personalChildren.length > 0 && (
                        <>
                          <div className="tku-nav-dropdown-divider" />
                          {personalChildren.map(renderDropdownChildLink)}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            if (item.href.startsWith('/#')) {
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => {
                    setOpenDropdownId(null);
                    if (location.pathname === '/') {
                      e.preventDefault();
                      handleNavClick(item.href);
                    }
                  }}
                  className={`tku-nav-item ${active ? 'is-active' : ''}`}
                >
                  {item.label}
                </a>
              );
            }

            return (
              <Link
                key={item.id}
                to={item.href}
                onMouseEnter={() => preloadRoute(item.href)}
                onMouseDown={() => preloadRoute(item.href)}
                onFocus={() => preloadRoute(item.href)}
                onClick={() => setOpenDropdownId(null)}
                className={`tku-nav-item ${active ? 'is-active' : ''}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="tku-nav-actions">
          {isAuthenticated && user ? (
            <>
              <NotificationDropdown />
              <span className="tku-nav-divider" aria-hidden="true" />
              <div className="tku-user-profile">
                <Link
                  to="/profile"
                  className="tku-user-chip"
                  title="Hồ sơ cá nhân"
                >
                  <div className="tku-user-avatar">
                    <img
                      src={user.avatarUrl || DEFAULT_AVATAR}
                      alt={user.fullName}
                      className="tku-user-avatar-img"
                      referrerPolicy="no-referrer"
                      onError={handleAvatarError}
                    />
                  </div>
                  <span className="tku-user-name">{user.fullName}</span>
                </Link>
                {user.role === 'ADMIN' && (
                  <Link
                    to="/admin"
                    className="tku-btn tku-btn--outline"
                    style={{ padding: '6px 14px', fontSize: '13px' }}
                  >
                    Trang quản trị
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="tku-logout-btn"
                  title="Đăng xuất khỏi hệ thống"
                >
                  <LogOut size={15} />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <Link to={loginLink} className="tku-btn tku-btn--outline">
                Đăng nhập
              </Link>
              <Link to={registerLink} className="tku-btn tku-btn--primary">
                Đăng ký
              </Link>
            </>
          )}

          <button
            type="button"
            className="tku-mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Menu điều hướng"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="tku-mobile-drawer">
          <nav className="tku-mobile-nav">
            {MAIN_NAV_ITEMS.map((item) => {
              const active = item.id === activeNavId;
              const visibleChildren = getVisibleChildren(item.children);

              if (visibleChildren.length > 0) {
                return (
                  <div key={item.id} className="tku-mobile-nav-group">
                    <div className="tku-mobile-nav-group__label">{item.label}</div>
                    <div className="tku-mobile-nav-group__items">
                      {visibleChildren.map((child) => {
                        const childActive = isNavItemActive(
                          child.id,
                          child.href,
                          location.pathname,
                          location.hash,
                        );
                        return (
                          <Link
                            key={child.id}
                            to={child.href}
                            onMouseDown={() => preloadRoute(child.href)}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`tku-mobile-nav-item tku-mobile-nav-item--sub ${childActive ? 'is-active' : ''}`}
                          >
                            <span className="tku-mobile-nav-icon" aria-hidden="true">
                              {renderNavChildIcon(child.icon)}
                            </span>
                            <span>{child.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              if (item.href.startsWith('/#')) {
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={(e) => {
                      if (location.pathname === '/') {
                        e.preventDefault();
                        handleNavClick(item.href);
                      } else {
                        setMobileMenuOpen(false);
                      }
                    }}
                    className={`tku-mobile-nav-item ${active ? 'is-active' : ''}`}
                  >
                    {item.label}
                  </a>
                );
              }

              return (
                <Link
                  key={item.id}
                  to={item.href}
                  onMouseDown={() => preloadRoute(item.href)}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`tku-mobile-nav-item ${active ? 'is-active' : ''}`}
                >
                  {item.label}
                </Link>
              );
            })}

            <div className="tku-mobile-actions">
              {isAuthenticated && user ? (
                <>
                  <Link
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="tku-user-chip w-full"
                    style={{ justifyContent: 'flex-start', textDecoration: 'none' }}
                    title="Hồ sơ cá nhân"
                  >
                    <div className="tku-user-avatar">
                      <img
                        src={user.avatarUrl || DEFAULT_AVATAR}
                        alt={user.fullName}
                        className="tku-user-avatar-img"
                        referrerPolicy="no-referrer"
                        onError={handleAvatarError}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span className="tku-user-name" style={{ maxWidth: '100%' }}>
                        {user.fullName}
                      </span>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        {user.email}
                      </span>
                    </div>
                  </Link>
                  {user.role === 'ADMIN' && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="tku-btn tku-btn--outline w-full"
                      style={{ justifyContent: 'center', marginBottom: '8px' }}
                    >
                      Trang quản trị
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="tku-logout-btn w-full"
                    style={{ justifyContent: 'center', padding: '10px' }}
                  >
                    <LogOut size={16} />
                    <span>Đăng xuất</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to={loginLink}
                    onClick={() => setMobileMenuOpen(false)}
                    className="tku-btn tku-btn--outline w-full"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    to={registerLink}
                    onClick={() => setMobileMenuOpen(false)}
                    className="tku-btn tku-btn--primary w-full"
                  >
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Navbar;
