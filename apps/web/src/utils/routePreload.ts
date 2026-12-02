import { authService } from '../services/auth.service';
import { courseService } from '../services/course.service';

const preloadedChunks = new Set<string>();

const ROUTE_CHUNK_LOADERS: Record<string, () => Promise<unknown>> = {
  '/': () => import('../pages/landing/LandingPage'),
  '/courses': () => import('../pages/course/CoursesPage'),
  '/lessons': () => import('../pages/course/LessonsPage'),
  '/roadmap': () => import('../pages/roadmap/RoadmapPage'),
  '/qa': () => import('../pages/qa/QAPage'),
  '/support': () => import('../pages/support/SupportPage'),
  '/my-courses': () => import('../pages/course/CategoryCoursesPage'),
  '/profile': () => import('../pages/profile/ProfilePage'),
  '/notifications': () => import('../pages/notification/StudentNotificationsPage'),
  '/wrong-questions': () => import('../pages/course/WrongQuestionsPage'),
};

export function preloadRoute(href: string): void {
  const path = href.split('#')[0].split('?')[0] || '/';
  const loader = ROUTE_CHUNK_LOADERS[path];
  if (loader && !preloadedChunks.has(path)) {
    preloadedChunks.add(path);
    void loader().catch(() => {
      preloadedChunks.delete(path);
    });
  }

  if (path === '/' || path === '/courses' || path === '/my-courses') {
    void courseService.getPublicCourses().catch(() => {});
  } else if (path === '/lessons') {
    void courseService.getStudentLessonsOverview().catch(() => {});
  } else if (path === '/roadmap') {
    void courseService.getPublicCourses().catch(() => {});
    if (authService.hasSession() || authService.getStoredToken()) {
      void courseService.getStudentLessonsOverview().catch(() => {});
    }
  } else if (path === '/qa') {
    void courseService.getPublicDiscussions().catch(() => {});
  }
}
