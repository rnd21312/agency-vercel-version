export default function DashboardLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-8 w-56 rounded" />
      <div className="skeleton h-10 w-full max-w-md rounded" />
      <div className="skeleton h-64 w-full rounded-lg" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
