const APP_URLS: Record<string, string> = {
  venue: import.meta.env.VITE_VENUE_APP_URL || 'https://tripslip-venue.pages.dev',
  teacher: import.meta.env.VITE_TEACHER_APP_URL || 'https://tripslip-teacher.pages.dev',
  parent: import.meta.env.VITE_PARENT_APP_URL || 'https://tripslip-parent.pages.dev',
  school: import.meta.env.VITE_SCHOOL_APP_URL || 'https://tripslip-school.pages.dev',
};

export function getAppUrl(app: 'venue' | 'teacher' | 'parent' | 'school'): string {
  return APP_URLS[app];
}
