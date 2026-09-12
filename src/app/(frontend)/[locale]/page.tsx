import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { formatDate, getDictionary } from "@/lib/dictionary";
import { pageMetadata } from "@/lib/metadata";
import { InteractionLines } from "@/components/motion/interaction-lines";
import { ServicesRail } from "@/components/motion/services-rail";
import { DeckScene } from "@/components/motion/deck-scene";
import { ClosingScene } from "@/components/motion/closing-scene";
import { CinematicHeroCanvas } from "@/components/three/cinematic-hero-canvas";
import { ParticleText, ParticleTextFlow } from "@/components/motion/particle-text";
import { ReadingScene } from "@/components/motion/reading-scene";
import { ExpandedCards } from "@/components/interactive/expanded-card";
import { FlowPaths } from "@/components/interactive/flow-paths";
import { FollowEyes } from "@/components/interactive/follow-eyes";
import { listServices } from "@/services/site.service";
import { listExploreProjects } from "@/services/explore.service";
import { listPublishedPosts } from "@/services/blog.service";
import { getSettings } from "@/services/settings.service";

/**
 * Home page.
 *
 * A single scroll story rather than a stack of blocks: the reader falls through
 * a mountain range, the scene comes apart, the services travel past sideways,
 * the work lands as cards, and the last scene asks for the call. Each scene
 * hands off to the next through `SceneExit`.
 *
 * Every section still reads from the database, so publishing changes the page.
 * The motion is layered on top of real content, never instead of it: with
 * JavaScript unavailable or reduced motion set, this is an ordinary, complete
 * page - see `docs/MOTION.md`.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale);
  const settings = await getSettings(["site.tagline", "seo.defaultDescription"]);
  return pageMetadata({
    locale,
    path: "",
    title: settings["site.tagline"][locale] || t.studio.title,
    description: settings["seo.defaultDescription"][locale] || t.studio.description,
  });
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  const [grid, services, posts, settings] = await Promise.all([
    listExploreProjects({ locale, limit: 4, sort: "featured" }),
    listServices(locale),
    listPublishedPosts(locale),
    getSettings(["site.tagline", "seo.defaultDescription"]),
  ]);

  const hero = settings["site.tagline"][locale] || t.studio.title;
  const intro = settings["seo.defaultDescription"][locale] || t.studio.description;

  return (
    <div className="relative">
      {/* Everything below sits inside the page wrapper. The hero owns its own
          full-bleed stage. */}
      <div className="snap-sections relative z-30">
        {/* -------------------------------------------------------- scene 1
          The opening. A tall section whose single child sticks to the
          viewport, so the whole scene plays out in place while the page
          scrolls past it: the range and the night sky, the headline rising
          from behind the summit, the black hole climbing out after it, a held
          beat on black, and finally the fall into the core that hands off to
          the services below.

          The height *is* the timing. Five viewports of scroll is what gives
          each of the four phases in `hero-phases.ts` room to read; shortening
          it compresses all four, not the last one. */}
        <section
          id="home-cinematic-hero"
          data-no-snap
          className="directional-hero relative h-[250svh]"
        >
          <CinematicHeroCanvas sectionId="home-cinematic-hero" loadingLabel={t.home.loading}>
            {/* The headline is a cloud of points the pointer can push through;
                the standfirst assembles itself and comes apart again with the
                scroll. Both keep their real text in the DOM - see
                `particle-text.tsx`. */}
            <div className="mx-auto max-w-[42rem] text-center">
              <ParticleTextFlow
                as="h1"
                className="directional-hero-copy display text-balance"
                density={3}
                particleSize={1.5}
                radius={120}
              >
                {hero}
              </ParticleTextFlow>
              <div className="mx-auto mt-6 max-w-2xl">
                <ParticleText
                  as="p"
                  className="directional-hero-copy text-lg leading-relaxed text-muted"
                  density={3}
                  particleSize={1.4}
                  dispersion={140}
                >
                  {intro}
                </ParticleText>
              </div>
            </div>
          </CinematicHeroCanvas>
        </section>

      {/* ---------------------------------------------------------- scene 2
          Services travel sideways while the page is pinned. No SceneExit here:
          the rail pins itself and owns its own exit, and a second scrubbed
          trigger on the same node fights the pin. */}
      {services.length > 0 ? (
        <section id="home-services" data-no-snap className="relative">
          <ServicesRail
            services={services.map((service) => ({
              id: service.id,
              slug: service.slug,
              name: service.name,
              summary: service.summary ?? null,
              cover: service.cover,
            }))}
            locale={locale}
            eyebrow={t.home.servicesEyebrow}
            heading={t.home.servicesLead}
          />
        </section>
      ) : null}

      {/* ---------------------------------------------------------- scene 3
          The argument for the work that follows, held still while it is read.
          The cards open where they are; nothing navigates. */}
      <section data-no-snap className="relative">
        <ReadingScene
          eyebrow={t.home.positionEyebrow}
          title={t.home.positionTitle}
          body={t.home.positionBody}
        >
          <ExpandedCards
            items={t.home.positionCards.map((card, index) => ({
              id: String(index),
              ...card,
              image: [
                { url: "/uploads/seed/qamar-cover.jpg", alt: "" },
                { url: "/uploads/seed/sahra-cover.jpg", alt: "" },
                { url: "/uploads/seed/mira-cover.jpg", alt: "" },
              ][index],
            }))}
          />
        </ReadingScene>
      </section>

      {/* ---------------------------------------------------------- scene 4
          The work is dealt out of a single deck, one card per gesture. */}
      {grid.items.length > 0 ? (
        <section data-no-snap className="relative">
          <DeckScene
            cards={grid.items.slice(0, 4).map((tile) => ({
              id: tile.id,
              href: `/${locale}/work/${tile.slug}`,
              title: tile.title,
              cover: tile.cover ? { url: tile.cover.url, alt: tile.cover.alt } : null,
              meta: [tile.clientName, tile.year].filter(Boolean).join(" · ") || null,
              openLabel: t.explore.openProject(tile.title),
            }))}
            eyebrow={t.home.workEyebrow}
            heading={t.home.workLead}
            archiveHref={`/${locale}/explore`}
            archiveLabel={t.home.allWork}
          />
        </section>
      ) : null}

      {/* ---------------------------------------------------------- scene 5
          How the work gets made: one brief, four moves, and something
          travelling between them. */}
      <section data-no-snap className="relative">
        <ReadingScene
          eyebrow={t.home.processEyebrow}
          title={t.home.processTitle}
          body={t.home.processBody}
        >
          <FlowPaths
            source={t.home.processSource}
            steps={t.home.processSteps}
            dir={locale === "ar" ? "rtl" : "ltr"}
          />
        </ReadingScene>
      </section>

      {/* ---------------------------------------------------------- scene 6
          The writing, dealt from the same deck as the work: one card
          component, one scene, two kinds of content. */}
      {posts.length > 0 ? (
        <section data-no-snap className="relative">
          <DeckScene
            cards={posts.slice(0, 4).map((post) => ({
              id: post.id,
              href: `/${locale}/blog/${post.slug}`,
              title: post.title,
              cover: post.cover ? { url: post.cover.url, alt: post.cover.alt } : null,
              kicker: post.category?.name ?? null,
              meta: post.publishedAt ? formatDate(post.publishedAt, locale) : null,
              openLabel: post.title,
            }))}
            eyebrow={t.home.journal}
            heading={t.home.insights}
            archiveHref={`/${locale}/blog`}
            archiveLabel={t.home.allInsights}
          />
        </section>
      ) : null}

      {/* ---------------------------------------------------------- scene 7
          What we hold to, watched by something that watches back. */}
      <section data-no-snap className="relative">
        <ReadingScene
          layout="stack"
          eyebrow={t.home.principlesEyebrow}
          title={t.home.principlesTitle}
          body={t.home.principlesBody}
        >
          <div className="flex flex-col items-center gap-8 rtl:items-start">
            <FollowEyes label={t.home.principlesWatching} />
            <ul className="flex max-w-[52rem] flex-wrap items-center justify-center gap-2 sm:gap-3 rtl:justify-start">
              {t.home.principles.map((principle) => (
                <li key={principle} className="pin-chip">
                  {principle}
                </li>
              ))}
            </ul>
          </div>
        </ReadingScene>
      </section>

      {/* ---------------------------------------------------------- scene 8
          The close: one action, over the line field. */}
      <section data-no-snap className="relative">
        <ClosingScene
          eyebrow={t.home.ctaEyebrow}
          title={t.home.ctaTitle}
          body={t.home.ctaBody}
          backdrop={<InteractionLines className="opacity-40" />}
          action={
            <Link href={`/${locale}/contact`} className="pin-button pin-button-primary">
              {t.nav.contact}
            </Link>
          }
        />
      </section>
      </div>
    </div>
  );
}
