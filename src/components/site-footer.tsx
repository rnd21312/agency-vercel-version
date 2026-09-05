import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import type { Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { listNavigation } from "@/lib/repos/site";
import { getSettings } from "@/lib/repos/settings";
import { safeExternalUrl } from "@/lib/safe-redirect";

/**
 * Site footer.
 *
 * Contact details, social links and the footer menu come from settings and the
 * navigation table, so an administrator can change them without a deploy. Empty
 * groups render nothing rather than a heading over a blank column.
 */
export async function SiteFooter({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);

  const [footerLinks, legalLinks, settings] = await Promise.all([
    listNavigation("footer", locale),
    listNavigation("legal", locale),
    getSettings(["site.name", "contact.email", "contact.phone", "contact.address", "social.links"]),
  ]);

  const siteName = settings["site.name"][locale] || "Nawa";
  const email = settings["contact.email"];
  const phone = settings["contact.phone"];
  const address = settings["contact.address"][locale];
  // Every outbound link is protocol-checked; an unsafe one is dropped, not rendered.
  const social = settings["social.links"]
    .map((link) => ({ label: link.label, href: safeExternalUrl(link.href) }))
    .filter((link): link is { label: string; href: string } => Boolean(link.href && link.label));

  return (
    <footer className="bg-brand px-gutter pb-8 pt-24 text-on-brand">
      <div className="mx-auto max-w-frame">
        <p className="eyebrow text-accent">{t.footer.cta}</p>
        <Link
          href={`/${locale}/contact`}
          className="mt-8 flex max-w-5xl items-end justify-between border-b border-on-brand/25 pb-8 text-[clamp(3.2rem,8vw,8rem)] leading-[.9] tracking-[-.07em] hover:text-accent"
        >
          <span>{t.footer.talk}</span>
          <ArrowUpRight className="mb-2 size-[.55em] shrink-0" aria-hidden />
        </Link>

        <div className="mt-20 grid gap-10 border-t border-on-brand/15 pt-7 text-sm md:grid-cols-4">
          <div>
            {/* Latin wordmark stays LTR even on Arabic pages. */}
            <div dir="ltr" className="text-2xl font-semibold tracking-[-.06em]">
              {siteName}
              <span className="text-accent">●</span>
            </div>
            <p className="mt-3 max-w-48 text-on-brand/70">{t.footer.tagline}</p>
          </div>

          {footerLinks.length > 0 ? (
            <div>
              <p className="eyebrow text-on-brand/60">{t.footer.exploreHeading}</p>
              <nav className="mt-4 flex flex-col gap-2" aria-label={t.footer.exploreHeading}>
                {footerLinks.map((link) =>
                  link.external ? (
                    <a
                      key={link.id}
                      href={safeExternalUrl(link.href) ?? "#"}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {link.label}
                    </a>
                  ) : (
                    <Link key={link.id} href={link.href}>
                      {link.label}
                    </Link>
                  ),
                )}
              </nav>
            </div>
          ) : null}

          {social.length > 0 ? (
            <div>
              <p className="eyebrow text-on-brand/60">{t.footer.social}</p>
              <nav className="mt-4 flex flex-col gap-2" aria-label={t.footer.social}>
                {social.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    rel="noopener noreferrer me"
                    target="_blank"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
            </div>
          ) : null}

          <div>
            <p className="eyebrow text-on-brand/60">{t.footer.talkHeading}</p>
            {email ? (
              <a className="mt-4 block" href={`mailto:${email}`} dir="ltr">
                {email}
              </a>
            ) : null}
            {phone ? (
              <a className="mt-2 block" href={`tel:${phone.replace(/\s+/g, "")}`} dir="ltr">
                {phone}
              </a>
            ) : null}
            {address ? <p className="mt-2 text-on-brand/70">{address}</p> : null}
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 text-xs text-on-brand/60">
          <span>
            © {new Date().getFullYear()} {siteName}
          </span>
          {legalLinks.length > 0 ? (
            <nav className="flex gap-4" aria-label="Legal">
              {legalLinks.map((link) => (
                <Link key={link.id} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
