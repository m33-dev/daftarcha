export type TimePeriod = 'morning' | 'day' | 'evening' | 'night';

export interface TimeGreetingInfo {
  period: TimePeriod;
  /** Static CSS radial-gradient for light mode (zero filter:blur, 0% runtime cost) */
  lightGradient: string;
  /** Static CSS radial-gradient for dark mode */
  darkGradient: string;
  iconColorClass: string;
}

/**
 * Pure time-of-day classifier (no setInterval — callers re-check only on visibilitychange).
 * - 05:00–11:59: morning
 * - 12:00–17:59: day
 * - 18:00–21:59: evening
 * - 22:00–04:59: night
 */
export function getTimeGreeting(date: Date = new Date()): TimeGreetingInfo {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) {
    return {
      period: 'morning',
      lightGradient:
        'radial-gradient(120% 100% at 100% 0%, rgba(251, 191, 36, 0.24) 0%, rgba(251, 146, 60, 0.12) 45%, rgba(255, 255, 255, 0) 75%)',
      darkGradient:
        'radial-gradient(120% 100% at 100% 0%, rgba(245, 158, 11, 0.22) 0%, rgba(234, 88, 12, 0.10) 48%, rgba(22, 22, 24, 0) 78%)',
      iconColorClass: 'text-amber-500 dark:text-amber-400',
    };
  }

  if (hour >= 12 && hour < 18) {
    return {
      period: 'day',
      lightGradient:
        'radial-gradient(120% 100% at 100% 0%, rgba(56, 189, 248, 0.22) 0%, rgba(250, 204, 21, 0.12) 45%, rgba(255, 255, 255, 0) 75%)',
      darkGradient:
        'radial-gradient(120% 100% at 100% 0%, rgba(14, 165, 233, 0.20) 0%, rgba(234, 179, 8, 0.09) 48%, rgba(22, 22, 24, 0) 78%)',
      iconColorClass: 'text-sky-500 dark:text-amber-300',
    };
  }

  if (hour >= 18 && hour < 22) {
    return {
      period: 'evening',
      lightGradient:
        'radial-gradient(120% 100% at 100% 0%, rgba(249, 115, 22, 0.22) 0%, rgba(139, 92, 246, 0.14) 48%, rgba(255, 255, 255, 0) 78%)',
      darkGradient:
        'radial-gradient(120% 100% at 100% 0%, rgba(234, 88, 12, 0.22) 0%, rgba(124, 58, 237, 0.16) 48%, rgba(22, 22, 24, 0) 78%)',
      iconColorClass: 'text-orange-500 dark:text-violet-300',
    };
  }

  return {
    period: 'night',
    lightGradient:
      'radial-gradient(120% 100% at 100% 0%, rgba(99, 102, 241, 0.20) 0%, rgba(59, 130, 246, 0.10) 48%, rgba(255, 255, 255, 0) 78%)',
    darkGradient:
      'radial-gradient(120% 100% at 100% 0%, rgba(99, 102, 241, 0.26) 0%, rgba(49, 46, 129, 0.16) 48%, rgba(22, 22, 24, 0) 78%)',
    iconColorClass: 'text-indigo-500 dark:text-indigo-300',
  };
}
