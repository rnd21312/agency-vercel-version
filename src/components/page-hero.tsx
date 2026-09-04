import { MotionReveal } from "@/components/motion-reveal";

export function PageHero({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return <section className="page-shell page-intro"><div className="mx-auto max-w-frame"><MotionReveal><p className="eyebrow text-signal">{eyebrow}</p><h1 className="display mt-7 max-w-[12ch] text-balance">{title}</h1>{description && <p className="mt-10 max-w-2xl text-lg leading-relaxed text-muted md:ms-[38%] md:text-xl">{description}</p>}</MotionReveal></div></section>;
}

