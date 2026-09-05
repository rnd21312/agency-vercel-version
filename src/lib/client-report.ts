/**
 * Sends a client-side error to the server log.
 *
 * Deliberately fire-and-forget and failure-tolerant: error reporting must never
 * itself throw inside an error boundary. Only the message and Next's digest are
 * sent - never form contents or user data.
 */
export function reportClientError(message: string, digest?: string): void {
  try {
    const body = JSON.stringify({ message: message.slice(0, 500), digest });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/client-error", new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch("/api/client-error", { method: "POST", body, keepalive: true });
  } catch {
    // Nothing further to do; the server already logged the render failure.
  }
}
