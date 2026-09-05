import { ExploreGridSkeleton } from "@/components/explore/explore-grid";

export default function ExploreLoading() {
  return (
    <div className="mx-auto max-w-frame px-gutter py-8 md:py-12">
      <div className="skeleton mb-3 h-10 w-48 rounded" />
      <div className="skeleton mb-6 h-5 w-72 rounded" />
      <div className="skeleton mb-5 h-12 max-w-xl rounded-md" />
      <div className="skeleton mb-6 h-10 w-64 rounded-full" />
      <ExploreGridSkeleton />
    </div>
  );
}
