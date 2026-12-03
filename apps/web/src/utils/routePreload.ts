import { authService } from '../services/auth.service';
import { courseService } from '../services/course.service';

const preloadedChunks = new Set<string>();
const preloadedDataAt = new Map<string, number>();
const DATA_PRELOAD_TTL_MS = 15_000;

const ROUTE_CHUNK_LOADERS: Record<string, () => Promise<unknown>> = {
  '/': () => import('../pages/landing/LandingPage'),
  '/about': () => import('../pages/about/AboutPage'),
  '/courses': () => import('../pages/course/CoursesPage'),
  '/lessons': () => import('../pages/course/LessonsPage'),
  '/roadmap': () => import('../pages/roadmap/RoadmapPage'),
  '/qa': () => import('../pages/qa/QAPage'),
  '/support': () => import('../pages/support/SupportPage'),
  '/privacy': () => import('../pages/privacy/PrivacyPolicyPage'),
  '/my-courses': () => import('../pages/course/CategoryCoursesPage'),
  '/profile': () => import('../pages/profile/ProfilePage'),
  '/notifications': () => import('../pages/notification/StudentNotificationsPage'),
  '/wrong-questions': () => import('../pages/course/WrongQuestionsPage'),
};

function shouldPrefetchData(key: string): boolean {
  const now = Date.now();
  const lastFetched = preloadedDataAt.get(key) ?? 0;
  if (now - lastFetched < DATA_PRELOAD_TTL_MS) {
    return false;
  }
  preloadedDataAt.set(key, now);
  return true;
}

export function preloadRouteChunk(href: string): string {
  const path = href.split('#')[0].split('?')[0] || '/';
  const loader = ROUTE_CHUNK_LOADERS[path];
  if (loader && !preloadedChunks.has(path)) {
    preloadedChunks.add(path);
    void loader().catch(() => {
      preloadedChunks.delete(path);
    });
  }
  return path;
}

export function preloadRoute(href: string): void {
  const path = preloadRouteChunk(href);

  if (
    (path === '/' || path === '/courses' || path === '/my-courses' || path === '/roadmap') &&
    shouldPrefetchData('public-courses')
  ) {
    void courseService.getPublicCourses().catch(() => {
      preloadedDataAt.delete('public-courses');
    });
  }

  if (
    (path === '/lessons' ||
      (path === '/roadmap' && (authService.hasSession() || authService.getStoredToken()))) &&
    shouldPrefetchData('lessons-overview')
  ) {
    void courseService.getStudentLessonsOverview().catch(() => {
      preloadedDataAt.delete('lessons-overview');
    });
  } else if (path === '/qa' && shouldPrefetchData('public-discussions')) {
    void courseService.getPublicDiscussions().catch(() => {
      preloadedDataAt.delete('public-discussions');
    });
  }
}
