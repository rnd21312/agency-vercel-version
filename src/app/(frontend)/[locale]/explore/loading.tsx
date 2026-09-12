import { LiquidLoader } from "@/components/ui/liquid-loader";

/**
 * Explore's loading state.
 *
 * One loader rather than a skeleton of the grid: the filters change the shape
 * of what comes back, so a skeleton here promises a layout the answer may not
 * have.
 */
export default function ExploreLoading() {
  return (
    <div className="section-frame flex min-h-[60svh] items-center justify-center py-8 md:py-12">
      <LiquidLoader size={180} />
    </div>
  );
}
