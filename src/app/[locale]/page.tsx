import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary, formatDate } from "@/lib/dictionary";
import { MotionReveal } from "@/components/motion-reveal";
import { MistBackground } from "@/components/motion/mist-background";
import { KineticText } from "@/components/motion/kinetic-text";
import { ScrollCue } from "@/components/motion/scroll-cue";
import { ExploreGrid } from "@/components/explore/explore-grid";
import { listClients, listServices, listTestimonials } from "@/lib/repos/site";
import { listExploreProjects } from "@/lib/repos/explore";
import { listPosts } from "@/lib/repos/blog";
import { getSettings } from "@/lib/repos/settings";

/**
 * Home page.
 *
 * Follows the two-mode structure in DESIGN.md: marketing chrome at the top
 * (large display headline, alternating photo-illustrated feature rows, category
 * tiles) flowing into the content masonry that the rest of the site is built
 * from. Every section reads the database, so publishing changes this page.
 */
export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  const [grid, services, clients, testimonials, posts, settings] = await Promise.all([
    listExploreProjects({ locale, limit: 12, sort: "featured" }),
    listServices(locale),
    listClients(locale),
    listTestimonials(locale),
    listPosts({ locale, perPage: 3, sort: "newest" }),
    getSettings(["site.name", "site.tagline", "seo.defaultDescription"]),
  ]);

  const hero = settings["site.tagline"][locale] || t.studio.title;
  const intro = settings["seo.defaultDescription"][locale] || t.studio.description;

  // The feature rows are the first services, illustrated with real project
  // covers. No cover means no image column rather than a placeholder.
  const featureCovers = grid.items.filter((tile) => tile.cover).slice(0, 3);

  return (
    <>
      {/* Hero: drifting mist behind a single display headline and one accent
          action. The backdrop is decorative and never intercepts a pointer. */}
      <section className="directional-hero relative isolate overflow-hidden bg-surface px-gutter pb-12 pt-16 text-center md:pb-16 md:pt-24">
        <MistBackground />
        <div className="mx-auto max-w-[1280px]">
          <p className="eyebrow text-accent">
            {t.home.eyebrow} · {new Date().getFullYear()}
          </p>
          <KineticText
            as="h1"
            text={hero}
            className="directional-hero-copy display mx-auto mt-5 max-w-[18ch] text-balance"
          />
          <p className="directional-hero-copy mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted">{intro}</p>
          <div className="directional-hero-actions mt-9 flex flex-wrap justify-center gap-3">
            <Link href={`/${locale}/contact`} className="pin-button pin-button-primary">
              {t.nav.contact}
            </Link>
            <Link href={`/${locale}/explore`} className="pin-button pin-glass">
              {t.home.allWork}
            </Link>
          </div>
          <div className="mt-12">
            <ScrollCue locale={locale} targetId="home-capabilities" />
          </div>
        </div>
      </section>

      {/* Category tiles: the studio's services as a quick-scan row. */}
      {services.length > 0 ? (
        <section id="home-capabilities" className="page-shell section-space">
          <div className="mx-auto max-w-[1280px]">
            <KineticText text={t.home.capabilitiesLead} className="section-title" />
            <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
              {services.map((service) => (
                <li key={service.id}>
                  <Link
                    href={`/${locale}/services/${service.slug}`}
                    className="pin-tile group block h-full"
                  >
                    <span className="relative block aspect-square w-full overflow-hidden">
                      {service.cover ? (
                        <Image
                          src={service.cover.url}
                          alt=""
                          fill
                          sizes="(min-width: 768px) 22vw, 45vw"
                          className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                        />
                      ) : null}
                    </span>
                    <span className="block p-4 text-base font-semibold">{service.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Alternating feature rows: text and imagery swap sides down the page. */}
      {featureCovers.length > 0 ? (
        <section className="page-shell pb-4">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-4">
            {featureCovers.map((tile, index) => (
              <MotionReveal key={tile.id}>
                <article
                  className={`pin-feature ${index % 2 === 1 ? "pin-feature-soft" : ""} grid items-center gap-8 md:grid-cols-2`}
                >
                  <div className={`directional-feature-copy ${index % 2 === 1 ? "md:order-2" : ""}`}>
                    <p className="eyebrow text-accent">{tile.clientName ?? t.home.selected}</p>
                    <h3 className="section-title mt-4 text-balance">{tile.title}</h3>
                    {tile.summary ? (
                      <p className="prose-body mt-4 max-w-prose text-muted">{tile.summary}</p>
                    ) : null}
                    <Link
                      href={`/${locale}/work/${tile.slug}`}
                      className="pin-button pin-button-primary mt-7"
                    >
                      {t.explore.openProject(tile.title)}
                      <ArrowUpRight className="rtl-mirror size-4" aria-hidden />
                    </Link>
                  </div>
                  <div className={`directional-feature-media ${index % 2 === 1 ? "md:order-1" : ""}`}>
                    {/* 4:5 portrait, capped so a wide viewport does not turn one
                        feature row into a full screen of photograph. */}
                    <div className="relative mx-auto aspect-[4/5] w-full max-w-[20rem] overflow-hidden rounded-[var(--radius-pin-lg,32px)] bg-surface-2">
                      <Image
                        src={tile.cover!.url}
                        alt={tile.cover!.alt}
                        fill
                        priority={index === 0}
                        sizes="(min-width: 768px) 20rem, 100vw"
                        className="object-cover"
                        style={{
                          objectPosition: `${tile.cover!.focalX * 100}% ${tile.cover!.focalY * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </article>
              </MotionReveal>
            ))}
          </div>
        </section>
      ) : null}

      {/* The masonry: the same grid the rest of the site is built from. */}
      <section className="page-shell section-space">
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <KineticText text={t.home.selected} className="section-title" />
            <Link href={`/${locale}/explore`} className="pin-button pin-glass">
              {t.home.allWork}
            </Link>
          </div>
          {grid.items.length === 0 ? (
            <p className="rounded-[var(--radius-pin-lg,32px)] bg-surface-2 p-10 text-center text-muted">
              {t.home.noProjects}
            </p>
          ) : (
            <ExploreGrid tiles={grid.items} locale={locale} />
          )}
        </div>
      </section>

      {/* Real client names only. No clients means no rail, never invented ones. */}
      {clients.length > 0 ? (
        <section className="overflow-hidden bg-surface-2 py-12">
          <p className="eyebrow px-gutter text-muted">{t.home.clients}</p>
          <div
            className="marquee-track mt-6 flex w-max items-center gap-12 text-[clamp(2rem,5vw,4rem)] font-bold tracking-[-1.2px]"
            style={{ animation: "marquee 28s linear infinite" }}
          >
            {[...clients, ...clients].map((client, i) => (
              <span key={`${client.id}-${i}`} className="flex items-center gap-12">
                <span>{client.name}</span>
                <span className="text-accent" aria-hidden>
                  ●
                </span>
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {testimonials.length > 0 ? (
        <section className="page-shell section-space">
          <div className="mx-auto max-w-[1280px]">
            <KineticText text={t.home.testimonials} className="section-title" />
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {testimonials.slice(0, 2).map((item) => (
                <figure key={item.id} className="pin-feature pin-feature-soft">
                  <blockquote className="text-xl leading-snug">“{item.quote}”</blockquote>
                  <figcaption className="mt-6 flex items-center gap-3 text-sm text-muted">
                    {item.portrait ? (
                      <Image
                        src={item.portrait.url}
                        alt=""
                        width={40}
                        height={40}
                        className="size-10 rounded-full object-cover"
                      />
                    ) : null}
                    <span>
                      {item.authorName}
                      {item.authorTitle ? ` · ${item.authorTitle}` : ""}
                      {item.clientName ? ` · ${item.clientName}` : ""}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {posts.items.length > 0 ? (
        <section className="page-shell section-space">
          <div className="mx-auto max-w-[1280px]">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <KineticText text={t.home.insights} className="section-title" />
              <Link href={`/${locale}/blog`} className="pin-button pin-glass">
                {t.home.allInsights}
              </Link>
            </div>
            <ul className="grid gap-4 md:grid-cols-3">
              {posts.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/${locale}/blog/${item.slug}`}
                    className="group block overflow-hidden rounded-[var(--radius-pin,16px)] bg-surface"
                  >
                    <span className="relative block aspect-[4/3] w-full bg-surface-2">
                      {item.cover ? (
                        <Image
                          src={item.cover.url}
                          alt={item.cover.alt}
                          fill
                          sizes="(min-width: 768px) 33vw, 100vw"
                          className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.02]"
                        />
                      ) : null}
                    </span>
                    <span className="block p-4">
                      <span className="block text-xs text-muted">
                        {item.category ? `${item.category.name} · ` : ""}
                        {t.blog.readingTime(item.readingMinutes)}
                        {item.publishedAt ? ` · ${formatDate(item.publishedAt, locale)}` : ""}
                      </span>
                      <span className="mt-2 block text-lg font-bold leading-tight">
                        {item.title}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* The system's one dark strip, closing the page on a single action. */}
      <section className="pin-cta-strip">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-6">
          <h2 className="section-title max-w-[18ch] text-balance">{t.footer.talk}</h2>
          <Link href={`/${locale}/contact`} className="pin-button pin-button-primary">
            {t.nav.contact}
          </Link>
        </div>
      </section>
    </>
  );
}
