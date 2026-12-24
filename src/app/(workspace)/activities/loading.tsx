export default function ActivitiesLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading activities">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 w-44 rounded-lg bg-slate-200" />
          <div className="h-4 w-60 rounded-md bg-slate-200/70" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-slate-200" />
      </div>
      <div className="h-24 w-full rounded-xl border border-slate-200 bg-white" />
      <div className="h-80 w-full rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
