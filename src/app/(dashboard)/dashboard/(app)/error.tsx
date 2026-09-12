"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { reportClientError } from "@/lib/client-report";

/**
 * Dashboard error boundary.
 *
 * Also renders the 403 raised by `requirePermissionPage`, so a user who reaches
 * a section they cannot use gets an explanation rather than a blank screen.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error.message, error.digest);
  }, [error]);

  const forbidden = error.name === "ForbiddenError" || /not permitted/i.test(error.message);

  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="text-xl font-semibold">
        {forbidden ? "You do not have access to this section" : "Something went wrong"}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {forbidden
          ? "Your role does not include this permission. Ask an administrator if you need it."
          : "The page could not be loaded. The error has been logged."}
      </p>
      {error.digest ? (
        <p className="mt-2 text-xs text-muted">Reference: {error.digest}</p>
      ) : null}
      {!forbidden ? (
        <Button className="mt-6" variant="outline" onClick={reset}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
