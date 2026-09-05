import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary, formatDate } from "@/lib/dictionary";
import { Button } from "@/components/ui/button";
import { MotionReveal } from "@/components/motion-reveal";
import { ProjectCard } from "@/components/project-card";
import { listHomeProjects, listClients, listServices, listTestimonials } from "@/lib/repos/site";
import { listPosts } from "@/lib/repos/blog";
import { getSettings } from "@/lib/repos/settings";

/**
 * Home page.
 *
 * Every section reads the database, so publishing a project, an article, a
 * service or a testimonial changes this page. It previously rendered a
 * hard-coded array, which is why newly published content never appeared here.
 */
export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  const [projects, services, clients, testimonials, posts, settings] = await Promise.all([
    listHomeProjects(locale, 4),
    listServices(locale),
    listClients(locale),
    listTestimonials(locale),
    listPosts({ locale, perPage: 3, sort: "newest" }),
    getSettings(["site.name", "site.tagline", "seo.defaultDescription"]),
  ]);

  const hero = settings["site.tagline"][locale] || t.studio.title;
  const intro = settings["seo.defaultDescription"][locale] || t.studio.description;

  return (
    <>
      <section className="relative min-h-screen overflow-hidden bg-surface-2 px-gutter pb-10 pt-32 text-ink">
        <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-frame flex-col justify-between">
          <div className="relative z-10">
            <p className="eyebrow mb-7">
              {t.home.eyebrow} · {new Date().getFullYear()}
            </p>
            <h1 className="display max-w-[13ch] text-balance">{hero}</h1>
          </div>
          <div className="relative z-10 mt-16 flex flex-col items-start justify-between gap-8 border-t border-ink/20 pt-6 md:flex-row md:items-end">
            <p className="max-w-xl text-lg leading-relaxed md:text-xl">{intro}</p>
            <Button asChild size="lg">
              <Link href={`/${locale}/contact`}>
                {t.nav.contact}
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
          <div
            aria-hidden
            className="absolute -right-[7vw] top-[18%] size-[clamp(16rem,40vw,40rem)] rounded-[44%_56%_62%_38%] bg-accent/80 blur-[1px]"
            style={{ animation: "drift 11s ease-in-out infinite" }}
          />
          <div className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 md:block">
            <ArrowDown className="size-5 animate-bounce" aria-hidden />
          </div>
        </div>
      </section>

      <section className="page-shell section-space">
        <div className="mx-auto max-w-frame">
          <div className="mb-14 flex items-end justify-between">
            <MotionReveal>
              <p className="eyebrow text-accent">01 / {t.home.selected}</p>
              <h2 className="section-title mt-5">{t.home.selected}</h2>
            </MotionReveal>
            <Link
              className="hidden border-b border-ink pb-1 text-sm md:block"
              href={`/${locale}/explore`}
            >
              {t.home.allWork}
            </Link>
          </div>
          {projects.length === 0 ? (
            <p className="text-muted">{t.home.noProjects}</p>
          ) : (
            <div className="grid gap-x-6 gap-y-16 md:grid-cols-2">
              {projects.map((project, index) => (
                <ProjectCard
                  key={project.id}
                  locale={locale}
                  project={project}
                  priority={index < 2}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {services.length > 0 ? (
        <section className="bg-brand px-gutter py-24 text-on-brand">
          <div className="mx-auto max-w-frame">
            <MotionReveal>
              <p className="eyebrow text-accent">02 / {t.home.capabilities}</p>
              <h2 className="section-title mt-5 max-w-5xl">{t.home.capabilitiesLead}</h2>
            </MotionReveal>
            <div className="mt-20">
              {services.map((service, index) => (
                <Link
                  key={service.id}
                  href={`/${locale}/services/${service.slug}`}
                  className="group grid gap-4 border-t border-on-brand/20 py-6 md:grid-cols-[4rem_1fr_1fr_auto] md:items-center"
                >
                  <span className="text-xs text-on-brand/60">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-3xl tracking-[-.04em] md:text-5xl">{service.name}</h3>
                  <p className="max-w-md text-sm text-on-brand/70">{service.summary}</p>
                  <ArrowUpRight
                    className="size-5 transition group-hover:rotate-45"
                    aria-hidden
                  />
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Real client names only. An empty client list renders nothing rather
          than a marquee of invented logos. */}
      {clients.length > 0 ? (
        <section className="overflow-hidden bg-accent-soft py-14 text-ink">
          <p className="eyebrow px-gutter">03 / {t.home.clients}</p>
          <div
            className="marquee-track mt-8 flex w-max items-center gap-12 text-[clamp(3rem,7vw,7rem)] font-medium tracking-[-.06em]"
            style={{ animation: "marquee 24s linear infinite" }}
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
          <div className="mx-auto max-w-frame">
            <p className="eyebrow text-accent">{t.home.testimonials}</p>
            <div className="mt-12 grid gap-8 md:grid-cols-2">
              {testimonials.slice(0, 2).map((item) => (
                <MotionReveal key={item.id}>
                  <figure className="border-t border-line pt-6">
                    <blockquote className="text-2xl leading-snug tracking-[-.02em]">
                      “{item.quote}”
                    </blockquote>
                    <figcaption className="mt-5 flex items-center gap-3 text-sm text-muted">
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
                </MotionReveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="page-shell section-space">
        <div className="mx-auto max-w-frame">
          <div className="flex items-end justify-between">
            <MotionReveal>
              <p className="eyebrow text-accent">04 / {t.home.journal}</p>
              <h2 className="section-title mt-5">{t.home.insights}</h2>
            </MotionReveal>
            <Link
              className="hidden border-b border-ink pb-1 text-sm md:block"
              href={`/${locale}/blog`}
            >
              {t.home.allInsights}
            </Link>
          </div>
          {posts.items.length === 0 ? (
            <p className="mt-10 text-muted">{t.home.noPosts}</p>
          ) : (
            <div className="mt-16 grid gap-6 lg:grid-cols-3">
              {posts.items.map((item) => (
                <MotionReveal key={item.id}>
                  <Link
                    href={`/${locale}/blog/${item.slug}`}
                    className="group block border-t border-line pt-4"
                  >
                    <div className="relative aspect-[5/3] overflow-hidden rounded-media bg-surface-2">
                      {item.cover ? (
                        <Image
                          src={item.cover.url}
                          alt={item.cover.alt}
                          fill
                          sizes="(min-width: 1024px) 33vw, 100vw"
                          className="object-cover transition duration-700 group-hover:scale-105"
                        />
                      ) : null}
                    </div>
                    <p className="mt-5 text-xs text-muted">
                      {item.category ? `${item.category.name} · ` : ""}
                      {t.blog.readingTime(item.readingMinutes)}
                      {item.publishedAt ? ` · ${formatDate(item.publishedAt, locale)}` : ""}
                    </p>
                    <h3 className="mt-3 text-2xl font-medium tracking-[-.04em]">{item.title}</h3>
                  </Link>
                </MotionReveal>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
