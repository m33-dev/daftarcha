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
      style={{ paddingBottom: 'calc(5.25rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="screen-enter inline-flex max-w-sm items-center gap-2 rounded-full bg-[#13201b] px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:bg-[#ecf3f0] dark:text-[#0c1412]">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 dark:text-emerald-700" aria-hidden="true" />
        <span>{message}</span>
      </div>
    </div>
  );
}
