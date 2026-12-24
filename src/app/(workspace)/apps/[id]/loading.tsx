export default function AppDetailLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading application detail">
      <div className="h-4 w-36 rounded bg-slate-200/80" />
      <div className="h-52 w-full rounded-xl border border-slate-200 bg-white p-6" />
      <div className="h-10 w-80 max-w-full rounded-xl bg-slate-200/70" />
      <div className="space-y-4">
        <div className="h-40 w-full rounded-xl border border-slate-200 bg-white" />
        <div className="h-40 w-full rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
