"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";

/**
 * A pane of liquid glass.
 *
 * Not a blur. The backdrop is refracted through a bezel: a displacement map is
 * generated for the element's own rounded rectangle - the signed distance to the
 * edge, turned into a surface normal and written into the red and green
 * channels - and an SVG filter pushes the blurred backdrop along that normal.
 * The result bends what is behind it at the rim and leaves the middle clear,
 * which is what separates glass from frosting.
 *
 * Ported from the Framer module: it cannot be imported here, because it comes
 * from framerusercontent.com and the site's CSP does not load third-party
 * script. The SDF, the 118-step channel offset and the filter chain are the
 * original's.
 *
 * `backdrop-filter: url(#id)` is Chromium-only today. Everywhere else the same
 * element falls back to `blur() saturate() brightness()` with the same numbers,
 * which is the frosted version of the same pane rather than a different look.
 */
export function LiquidGlass({
  radius = 999,
  /** Backdrop blur, in pixels, before refraction. */
  blur = 8,
  /** How far the rim bends the backdrop. */
  refraction = 34,
  /** Width of the bent rim, in pixels. */
  bezel = 14,
  saturation = 1.6,
  brightness = 1.04,
  /** A wash over the refraction, so text on the pane keeps its contrast. */
  tint = "color-mix(in oklab, var(--canvas) 62%, transparent)",
}: {
  radius?: number;
  blur?: number;
  refraction?: number;
  bezel?: number;
  saturation?: number;
  brightness?: number;
  tint?: string;
}) {
  const raw = useId();
  const filterId = `glass-${raw.replace(/:/g, "")}`;
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  /**
   * Read through `useSyncExternalStore` rather than an effect: the server has
   * no `CSS.supports`, and this is exactly the "server said one thing, the
   * browser knows another" case it exists for - hydration uses the server's
   * answer and re-renders with the browser's, with no flash of a wrong filter
   * and no setState inside an effect.
   */
  const supportsUrlFilter = useSyncExternalStore(
    useCallback(() => () => {}, []),
    () => typeof CSS !== "undefined" && Boolean(CSS.supports?.("backdrop-filter", "url(#x)")),
    () => false,
  );

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const update = () => {
      const box = node.getBoundingClientRect();
      const width = Math.max(1, Math.round(box.width));
      const height = Math.max(1, Math.round(box.height));
      setSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  /**
   * The displacement map.
   *
   * One pixel per device pixel would be a 1000x100 canvas redrawn on every
   * resize for a gradient nobody can see at that resolution; the map is drawn
   * at CSS pixels and the filter samples it smoothly.
   */
  const mapUrl = useMemo(() => {
    if (typeof document === "undefined" || size.width < 2 || size.height < 2) return "";

    const { width, height } = size;
    const corner = Math.min(radius, width / 2, height / 2);
    const rim = Math.max(1, bezel);
    const data = new Uint8ClampedArray(width * height * 4);
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const boxX = Math.max(0, halfWidth - corner);
    const boxY = Math.max(0, halfHeight - corner);
    const maxOffset = 118;

    for (let y = 0; y < height; y++) {
      const py = y + 0.5 - halfHeight;
      for (let x = 0; x < width; x++) {
        const px = x + 0.5 - halfWidth;
        const qx = Math.abs(px) - boxX;
        const qy = Math.abs(py) - boxY;
        // Signed distance to the rounded rectangle: positive outside.
        const sdf =
          Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - corner;
        const inward = Math.max(0, -sdf);
        const edge = Math.max(0, Math.min(1, 1 - inward / rim));
        const strength = edge * edge;

        const nxBase = px / Math.max(1, halfWidth);
        const nyBase = py / Math.max(1, halfHeight);
        const length = Math.hypot(nxBase, nyBase) || 1;
        const offset = maxOffset * strength;

        const index = (y * width + x) * 4;
        data[index] = 128 + (nxBase / length) * offset;
        data[index + 1] = 128 + (nyBase / length) * offset;
        data[index + 2] = 128;
        data[index + 3] = 255;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return "";
    const image = context.createImageData(width, height);
    image.data.set(data);
    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/png");
  }, [size, radius, bezel]);

  const backdrop =
    supportsUrlFilter && mapUrl
      ? `url(#${filterId})`
      : `blur(${blur}px) saturate(${saturation}) brightness(${brightness})`;

  return (
    <div
      ref={host}
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        borderRadius: radius,
        backdropFilter: backdrop,
        WebkitBackdropFilter: backdrop,
      }}
    >
      <svg width="0" height="0" className="absolute h-0 w-0 opacity-0" aria-hidden focusable="false">
        <defs>
          <filter
            id={filterId}
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
            colorInterpolationFilters="sRGB"
          >
            {mapUrl ? (
              <feImage href={mapUrl} x={0} y={0} width={size.width} height={size.height} result="map" />
            ) : null}
            <feGaussianBlur in="SourceGraphic" stdDeviation={Math.max(0, blur)} result="soft" />
            <feDisplacementMap
              in="soft"
              in2="map"
              scale={refraction}
              xChannelSelector="R"
              yChannelSelector="G"
              result="refracted"
            />
            <feColorMatrix in="refracted" type="saturate" values={String(saturation)} result="sat" />
            <feComponentTransfer in="sat">
              <feFuncR type="linear" slope={brightness} />
              <feFuncG type="linear" slope={brightness} />
              <feFuncB type="linear" slope={brightness} />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>

      <div className="absolute inset-0" style={{ borderRadius: radius, background: tint }} />
    </div>
  );
}
