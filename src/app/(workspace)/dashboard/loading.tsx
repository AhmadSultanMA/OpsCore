export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading dashboard">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 w-64 rounded-lg bg-slate-200" />
          <div className="h-4 w-96 max-w-full rounded-md bg-slate-200/70" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-lg bg-slate-200/80" />
          <div className="h-9 w-28 rounded-lg bg-slate-200/80" />
        </div>
      </div>
      <div className="h-64 w-full rounded-xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="h-56 rounded-xl border border-slate-200 bg-white" />
        <div className="h-56 rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
