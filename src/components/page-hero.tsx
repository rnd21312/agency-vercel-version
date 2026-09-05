/**
 * Shared page hero.
 *
 * Display headline on the soft surface. Latin stays centred; Arabic follows
 * the reading edge and starts at the right.
 */
export function PageHero({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <section className="directional-hero bg-surface px-gutter pb-10 pt-12 text-center md:pb-14 md:pt-20">
      <div className="mx-auto max-w-[1280px]">
        <p className="eyebrow text-accent">{eyebrow}</p>
        <h1 className="directional-hero-copy display mx-auto mt-4 max-w-[18ch] text-balance">{title}</h1>
        {description ? (
          <p className="directional-hero-copy mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
    </section>
  );
}
