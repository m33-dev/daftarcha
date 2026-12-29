import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4"
      style={{ paddingBottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="screen-enter inline-flex max-w-sm items-center gap-2 rounded-full bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white shadow-xl ring-1 ring-white/10 dark:bg-zinc-100 dark:text-zinc-950 dark:ring-black/10">
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-emerald-400 dark:text-emerald-600"
          aria-hidden="true"
        />
        <span>{message}</span>
      </div>
    </div>
  );
}
