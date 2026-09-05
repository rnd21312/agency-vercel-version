"use client";

import { Button } from "@/components/ui/button";

export default function ExploreError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-frame px-gutter py-16 text-center">
      <h1 className="section-title">Something went wrong</h1>
      <p className="mt-2 text-muted">The project feed could not be loaded.</p>
      <Button className="mt-6" variant="outline" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
