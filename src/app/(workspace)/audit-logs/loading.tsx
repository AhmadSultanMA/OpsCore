export default function AuditLogsLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading audit logs">
      <div className="space-y-2">
        <div className="h-6 w-44 rounded-lg bg-slate-200" />
        <div className="h-4 w-72 rounded-md bg-slate-200/70" />
      </div>
      <div className="h-14 w-full rounded-xl border border-slate-200 bg-white" />
      <div className="h-96 w-full rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
