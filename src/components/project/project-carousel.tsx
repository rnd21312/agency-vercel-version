"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import { direction, type Locale } from "@/lib/i18n";
import type { ProjectMediaItem } from "@/lib/repos/project-detail";

/**
 * Project media carousel.
 *
 * Built on CSS scroll-snap rather than a carousel library: the browser gives
 * touch swiping, drag momentum, and correct RTL ordering for free, and the
 * track stays usable if JavaScript never runs. JavaScript only adds the
 * previous/next buttons, the position readout, keyboard control and fullscreen.
 *
 * Video never autoplays and is never unmuted without a deliberate press, so a
 * project page can never make noise on its own.
 */
export function ProjectCarousel({
  media,
  locale,
  title,
}: {
  media: ProjectMediaItem[];
  locale: Locale;
  title: string;
}) {
  const t = getDictionary(locale).project;
  const rtl = direction(locale) === "rtl";
  const trackRef = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const count = media.length;

  const scrollToIndex = useCallback((next: number) => {
    const track = trackRef.current;
    if (!track) return;
    const child = track.children[next] as HTMLElement | undefined;
    if (!child) return;
    // `inline: "start"` respects the writing direction, so this works unchanged
    // in RTL without any coordinate mirroring of our own.
    child.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  }, []);

  // Derive the active slide from scroll position rather than tracking it
  // separately, so dragging, swiping and button presses all stay in sync.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const position = Number((entry.target as HTMLElement).dataset.index);
            if (!Number.isNaN(position)) setIndex(position);
          }
        }
      },
      { root: track, threshold: 0.6 },
    );
    for (const child of Array.from(track.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [count]);

  // Reflect the current item in the URL so a specific slide can be shared,
  // using replaceState so the back button still leaves the project in one step.
  useEffect(() => {
    if (count < 2) return;
    const url = new URL(window.location.href);
    if (index === 0) url.searchParams.delete("m");
    else url.searchParams.set("m", String(index + 1));
    window.history.replaceState(null, "", url);
  }, [index, count]);

  // Deep link: /work/slug?m=3 opens on the third item.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("m");
    const target = param ? Number(param) - 1 : 0;
    if (target > 0 && target < count) {
      const track = trackRef.current;
      const child = track?.children[target] as HTMLElement | undefined;
      child?.scrollIntoView({ block: "nearest", inline: "start" });
    }
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    // Stop the page behind the overlay from scrolling.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [fullscreen]);

  function onKeyDown(event: React.KeyboardEvent) {
    // Arrow semantics follow the writing direction: in RTL, "next" is left.
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === forward) {
      event.preventDefault();
      scrollToIndex(Math.min(index + 1, count - 1));
    } else if (event.key === back) {
      event.preventDefault();
      scrollToIndex(Math.max(index - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      scrollToIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      scrollToIndex(count - 1);
    }
  }

  if (count === 0) return null;

  return (
    <div
      className={cn(
        fullscreen
          ? "fixed inset-0 z-[80] flex flex-col bg-[var(--brand)] p-3"
          : "relative",
      )}
    >
      <div className="relative flex-1">
        <ul
          ref={trackRef}
          onKeyDown={onKeyDown}
          tabIndex={0}
          role="group"
          aria-roledescription="carousel"
          aria-label={title}
          className={cn(
            "flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth",
            "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            fullscreen ? "h-full items-center gap-2" : "gap-2 rounded-[var(--radius-media)]",
          )}
        >
          {media.map((item, i) => (
            <li
              key={item.id}
              data-index={i}
              aria-label={t.mediaPosition(i + 1, count)}
              className={cn(
                "relative w-full shrink-0 snap-start overflow-hidden rounded-[var(--radius-media)] bg-surface-2",
                fullscreen ? "h-full" : "aspect-[4/3] sm:aspect-[16/10]",
              )}
            >
              {item.kind === "video" ? (
                <video
                  // Controls stay native: they are keyboard accessible, they
                  // expose captions, and they behave the way people expect.
                  controls
                  playsInline
                  preload="metadata"
                  poster={item.posterUrl ?? undefined}
                  onPlay={() => setPlayingId(item.id)}
                  onPause={() => setPlayingId((id) => (id === item.id ? null : id))}
                  className="h-full w-full bg-black object-contain"
                  aria-label={item.alt || title}
                >
                  <source src={item.url} type={item.mimeType} />
                </video>
              ) : (
                <Image
                  src={item.url}
                  alt={item.alt}
                  fill
                  // The first item is the likely LCP element; the rest wait.
                  priority={i === 0}
                  loading={i === 0 ? undefined : "lazy"}
                  sizes={fullscreen ? "100vw" : "(min-width: 1024px) 60vw, 100vw"}
                  className={cn(fullscreen ? "object-contain" : "object-cover")}
                  style={{
                    objectPosition: `${item.focalX * 100}% ${item.focalY * 100}%`,
                  }}
                />
              )}
            </li>
          ))}
        </ul>

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => scrollToIndex(Math.max(index - 1, 0))}
              disabled={index === 0}
              aria-label={t.previousMedia}
              className="tap-target absolute start-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-[color-mix(in_srgb,var(--brand)_78%,transparent)] text-white disabled:opacity-30"
            >
              {/* Chevron direction follows the writing direction. */}
              {rtl ? <ChevronRight className="size-5" aria-hidden /> : <ChevronLeft className="size-5" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={() => scrollToIndex(Math.min(index + 1, count - 1))}
              disabled={index === count - 1}
              aria-label={t.nextMedia}
              className="tap-target absolute end-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-[color-mix(in_srgb,var(--brand)_78%,transparent)] text-white disabled:opacity-30"
            >
              {rtl ? <ChevronLeft className="size-5" aria-hidden /> : <ChevronRight className="size-5" aria-hidden />}
            </button>
          </>
        ) : null}

        <button
          type="button"
          onClick={() => setFullscreen((v) => !v)}
          aria-label={fullscreen ? t.exitFullscreen : t.fullscreen}
          className="tap-target absolute end-2 top-2 grid size-11 place-items-center rounded-full bg-[color-mix(in_srgb,var(--brand)_78%,transparent)] text-white"
        >
          {fullscreen ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-4">
        <div className={cn("min-w-0 flex-1", fullscreen && "text-white")}>
          {media[index]?.caption ? (
            <p className="truncate text-sm text-muted">{media[index].caption}</p>
          ) : null}
        </div>

        {count > 1 ? (
          <div className="flex items-center gap-2">
            {/* Dots are decorative; the live region below carries the position. */}
            <ul className="hidden items-center gap-1.5 sm:flex" aria-hidden>
              {media.map((item, i) => (
                <li key={item.id}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => scrollToIndex(i)}
                    className={cn(
                      "block size-2 rounded-full transition-colors",
                      i === index ? "bg-accent" : "bg-line",
                    )}
                  />
                </li>
              ))}
            </ul>
            <p
              aria-live="polite"
              className={cn("text-xs tabular-nums", fullscreen ? "text-white/80" : "text-muted")}
            >
              {t.mediaPosition(index + 1, count)}
            </p>
          </div>
        ) : null}
      </div>

      {/* Keeps the play state referenced so the linter sees the intent, and
          gives assistive tech a hook for the currently playing item. */}
      <span className="sr-only" aria-live="polite">
        {playingId ? t.pause : ""}
      </span>
    </div>
  );
}

export { Play, Pause };
