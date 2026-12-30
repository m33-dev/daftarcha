/**
 * Lightweight opacity-only `animate-pulse` skeletons (no heavy shimmer gradients).
 * Used strictly on cold loads when no local cache is available.
 */

export function DashboardSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-28 pt-4 safe-top"
    >
      {/* Header row */}
      <div className="mb-4 flex items-center justify-between gap-3 animate-pulse">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-2xl bg-[var(--surface-subtle)]" />
          <div className="space-y-1.5">
            <div className="h-4 w-32 rounded-lg bg-[var(--surface-subtle)]" />
            <div className="h-3 w-20 rounded-md bg-[var(--surface-subtle)]" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-2xl bg-[var(--surface-subtle)]" />
          <div className="h-10 w-10 rounded-2xl bg-[var(--surface-subtle)]" />
        </div>
      </div>

      {/* KPI Card Deck Skeleton */}
      <div className="mb-5 rounded-3xl bg-[var(--surface-subtle)] p-5 animate-pulse">
        <div className="h-3.5 w-28 rounded-md bg-[var(--border-strong)]/40" />
        <div className="mt-3 h-9 w-44 rounded-xl bg-[var(--border-strong)]/50" />
        <div className="mt-5 flex gap-2">
          <div className="h-7 w-28 rounded-full bg-[var(--border-strong)]/40" />
          <div className="h-7 w-24 rounded-full bg-[var(--border-strong)]/35" />
        </div>
      </div>

      {/* Search bar */}
      <div className="mb-3.5 h-12 w-full rounded-2xl bg-[var(--surface-subtle)] animate-pulse" />

      {/* Filter pills */}
      <div className="mb-4 flex gap-2 animate-pulse">
        <div className="h-8 w-16 rounded-full bg-[var(--surface-subtle)]" />
        <div className="h-8 w-24 rounded-full bg-[var(--surface-subtle)]" />
        <div className="h-8 w-20 rounded-full bg-[var(--surface-subtle)]" />
      </div>

      {/* 5 Customer Rows */}
      <ListRowsSkeleton count={5} />
    </div>
  );
}

export function ListRowsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-2.5 animate-pulse">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="app-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="h-10 w-10 shrink-0 rounded-full bg-[var(--surface-subtle)]" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3.5 w-36 rounded-md bg-[var(--surface-subtle)]" />
              <div className="h-2.5 w-24 rounded-md bg-[var(--surface-subtle)]" />
            </div>
          </div>
          <div className="h-4 w-16 shrink-0 rounded-md bg-[var(--surface-subtle)]" />
        </div>
      ))}
    </div>
  );
}

export function ReportsSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4 animate-pulse">
      {/* KPI Deck */}
      <div className="h-40 w-full rounded-3xl bg-[var(--surface-subtle)]" />

      {/* Bar Chart Skeleton */}
      <div className="app-card rounded-3xl p-4">
        <div className="mb-3 h-4 w-36 rounded-md bg-[var(--surface-subtle)]" />
        <div className="flex h-40 items-end justify-around gap-2 px-2">
          {[55, 82, 64, 92, 70, 88].map((h, i) => (
            <div
              key={i}
              className="w-7 rounded-t-lg bg-[var(--surface-subtle)]"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>

      {/* Donut Chart Skeleton */}
      <div className="app-card flex items-center gap-4 rounded-3xl p-4">
        <div className="h-32 w-32 shrink-0 rounded-full border-[14px] border-[var(--surface-subtle)]" />
        <div className="flex-1 space-y-2.5">
          <div className="h-3.5 w-full rounded-md bg-[var(--surface-subtle)]" />
          <div className="h-3.5 w-4/5 rounded-md bg-[var(--surface-subtle)]" />
          <div className="h-3.5 w-3/5 rounded-md bg-[var(--surface-subtle)]" />
        </div>
      </div>
    </div>
  );
}
