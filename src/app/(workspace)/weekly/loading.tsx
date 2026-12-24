export default function WeeklyReportsLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading weekly reports">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 w-44 rounded-lg bg-slate-200" />
          <div className="h-4 w-56 rounded-md bg-slate-200/70" />
        </div>
        <div className="h-12 w-72 max-w-full rounded-xl border border-slate-200 bg-white" />
      </div>
      <div className="h-14 w-full rounded-xl border border-slate-200 bg-white" />
      <div className="space-y-3">
        <div className="h-28 w-full rounded-xl border border-slate-200 bg-white" />
        <div className="h-28 w-full rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
