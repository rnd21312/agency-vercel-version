import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { listNavigation } from "@/services/site.service";
import { MODEL_CREDITS } from "@/lib/model-credits";
import { getSettings } from "@/services/settings.service";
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
    /* Canvas surface with a hairline top rule and a four-column link grid,
       per bunqlabs.com-design.md. The closing call to action lives in the dark strip on the
       page above, so the footer stays quiet. */
    <footer className="border-t border-line bg-canvas px-gutter pb-8 pt-10 text-sm">
      <div className="section-frame">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            {/* Latin wordmark stays LTR even on Arabic pages. */}
            <div dir="ltr" className="text-xl font-bold tracking-[-.04em] text-accent">
              {siteName}
              <span className="text-ink">.</span>
            </div>
            <p className="mt-3 max-w-48 text-muted">{t.footer.tagline}</p>
          </div>

          {footerLinks.length > 0 ? (
            <div>
              <p className="text-[14px] font-bold">{t.footer.exploreHeading}</p>
              <nav className="mt-4 flex flex-col gap-2 text-muted" aria-label={t.footer.exploreHeading}>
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
              <p className="text-[14px] font-bold">{t.footer.social}</p>
              <nav className="mt-4 flex flex-col gap-2 text-muted" aria-label={t.footer.social}>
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
            <p className="text-[14px] font-bold">{t.footer.talkHeading}</p>
            {email ? (
              <a className="mt-4 block text-muted" href={`mailto:${email}`} dir="ltr">
                {email}
              </a>
            ) : null}
            {phone ? (
              <a className="mt-2 block text-muted" href={`tel:${phone.replace(/\s+/g, "")}`} dir="ltr">
                {phone}
              </a>
            ) : null}
            {address ? <p className="mt-2 text-muted">{address}</p> : null}
          </div>
        </div>

        {/* CC-BY requires the credit to travel with the work wherever it is
            shared. On a website that means somewhere a visitor can reach, so
            it lives here rather than in a source comment. Adding a model
            without adding it to MODEL_CREDITS is a licence breach. */}
        <div className="mt-10 border-t border-line pt-6 text-xs text-muted">
          <p className="font-bold">{t.footer.credits}</p>
          <ul className="mt-2 space-y-1">
            {MODEL_CREDITS.map((credit) => (
              <li key={credit.file}>
                <a className="underline" href={credit.sourceUrl} rel="noopener noreferrer nofollow" target="_blank">
                  {credit.title}
                </a>{" "}
                {t.footer.creditBy}{" "}
                <a className="underline" href={credit.authorUrl} rel="noopener noreferrer nofollow" target="_blank">
                  {credit.author}
                </a>{" "}
                ·{" "}
                <a className="underline" href={credit.licenceUrl} rel="noopener noreferrer nofollow" target="_blank">
                  {credit.licence}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-xs text-muted">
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
