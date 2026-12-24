export default function WorkspaceLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading workspace">
      <div className="space-y-2">
        <div className="h-6 w-52 rounded-lg bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded-md bg-slate-200/70" />
      </div>
      <div className="h-12 w-full rounded-xl border border-slate-200 bg-white" />
      <div className="space-y-3">
        <div className="h-28 w-full rounded-xl border border-slate-200 bg-white" />
        <div className="h-28 w-full rounded-xl border border-slate-200 bg-white" />
        <div className="h-28 w-full rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
