/**
 * Shared page hero.
 *
 * Centred display headline on the soft surface, matching the home hero, so
 * every top-level page opens the same way.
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
    <section className="bg-surface px-gutter pb-10 pt-12 text-center md:pb-14 md:pt-20">
      <div className="mx-auto max-w-[1280px]">
        <p className="eyebrow text-accent">{eyebrow}</p>
        <h1 className="display mx-auto mt-4 max-w-[18ch] text-balance">{title}</h1>
        {description ? (
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
    </section>
  );
}
