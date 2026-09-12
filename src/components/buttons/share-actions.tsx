"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Link2, Share2 } from "lucide-react";

import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

/**
 * Share and copy-link controls.
 *
 * Both work without an account. The native share sheet is offered only when the
 * browser actually implements it, so the button never appears and then fails.
 * Copy falls back to a temporary textarea where the async clipboard API is
 * unavailable (older Safari, insecure origins), and reports honestly if even
 * that fails rather than showing a success state.
 */
export function ShareActions({
  url,
  title,
  locale,
}: {
  url: string;
  title: string;
  locale: Locale;
}) {
  const t = getDictionary(locale).share;
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  /**
   * `navigator.share` does not exist on the server, so reading it during render
   * made the server and the client disagree about this button and produced a
   * hydration mismatch. `useSyncExternalStore` is the API for exactly this: the
   * server snapshot is `false`, the client snapshot is the real capability, and
   * React reconciles them after hydration without a state update in an effect.
   * Support cannot change during a session, so the subscribe function is a
   * no-op.
   */
  const canShare = useSyncExternalStore(
    () => () => {},
    () => typeof navigator.share === "function",
    () => false,
  );

  async function copy() {
    setFailed(false);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const field = document.createElement("textarea");
        field.value = url;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(field);
        if (!ok) throw new Error("copy rejected");
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  }

  async function share() {
    try {
      await navigator.share({ title, url });
    } catch {
      // A cancelled share sheet rejects too, so this is not reported as an
      // error - the reader simply changed their mind.
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canShare ? (
        <button
          type="button"
          onClick={share}
          className="pin-button pin-button-secondary"
        >
          <Share2 className="size-4" aria-hidden />
          {t.share}
        </button>
      ) : null}

      <button
        type="button"
        onClick={copy}
        className="pin-button pin-button-secondary"
      >
        {copied ? (
          <Check className="size-4 text-success" aria-hidden />
        ) : (
          <Link2 className="size-4" aria-hidden />
        )}
        {copied ? t.linkCopied : t.copyLink}
      </button>

      {/* Announced to screen readers; also the honest failure path. */}
      <span aria-live="polite" className="sr-only">
        {copied ? t.linkCopied : ""}
      </span>
      {failed ? (
        <span role="alert" className="text-xs text-danger">
          {t.failed}
        </span>
      ) : null}
    </div>
  );
}
