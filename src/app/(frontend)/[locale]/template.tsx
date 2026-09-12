import { RouteTransition } from "@/components/motion/route-transition";

/**
 * A template, not a layout: App Router remounts this on every navigation,
 * which is what gives the transition inside it something to animate. The
 * chrome (header, footer, nav) stays in `layout.tsx` so it does not flicker
 * between routes.
 */
export default function LocaleTemplate({ children }: { children: React.ReactNode }) {
  return <RouteTransition>{children}</RouteTransition>;
}
