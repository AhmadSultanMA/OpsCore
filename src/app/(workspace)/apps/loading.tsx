export default function AppsLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading applications">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 w-48 rounded-lg bg-slate-200" />
          <div className="h-4 w-64 rounded-md bg-slate-200/70" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-slate-200" />
      </div>
      <div className="h-14 w-full rounded-xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-48 rounded-xl border border-slate-200 bg-white p-5"
          />
        ))}
      </div>
    </div>
  );
}
