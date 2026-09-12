/**
 * Seeds the database with Nawa's demonstration content.
 *
 * Idempotent: every insert is keyed on a natural key (slug, locale, setting key)
 * and re-runs update rather than duplicate. Safe to run repeatedly.
 *
 * All studio, client, person and testimonial records here are fictional and are
 * labelled as demonstration content. Nothing in this file should be presented
 * as a real claim, and there are no invented performance statistics.
 */
import "dotenv/config";
import "./preflight-guard";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { normalizeHashtag } from "../src/lib/slug";
import { closeDatabase, db } from "../src/db";
import { hashtags, projectHashtags } from "../src/db/schema-discovery";
import {
  categories,
  clients,
  faqTranslations,
  faqs,
  mediaAssets,
  navigationItems,
  postSections,
  postTags,
  postTranslations,
  posts,
  projectCategories,
  projectMedia,
  projectSections,
  projectServices,
  projectTags,
  projectTranslations,
  projects,
  serviceTranslations,
  services,
  siteSettings,
  tags,
  teamMemberTranslations,
  teamMembers,
  testimonialTranslations,
  testimonials,
} from "../src/db/schema";

const now = new Date();

/* ------------------------------------------------------------------ media */

type ManifestEntry = {
  key: string;
  file: string;
  kind: "image" | "video";
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  credit: string;
  licence: string;
  source: string;
};

/**
 * Real photography and video, downloaded by `npm run media:fetch` and committed
 * under public/uploads/seed. Each asset keeps its author and licence in the
 * caption so credit is visible wherever the asset is rendered.
 */
const MANIFEST: ManifestEntry[] = JSON.parse(
  readFileSync(join(process.cwd(), "public", "uploads", "seed", "manifest.json"), "utf8"),
);

/** Alt text per asset. Written by hand: alt text is content, not metadata. */
const ALT: Record<string, { en: string; ar: string }> = {
  "sahra-cover": { en: "Desert dunes under low sun", ar: "كثبان صحراوية تحت شمس منخفضة" },
  "sahra-01": { en: "Hotel lobby with warm timber and soft daylight", ar: "بهو فندق بخشب دافئ وضوء نهار ناعم" },
  "sahra-02": { en: "Palm grove at an oasis", ar: "بستان نخيل في واحة" },
  "sahra-film": { en: "Short film clip from the identity launch", ar: "مقطع فيلم قصير من إطلاق الهوية" },
  "qamar-cover": { en: "Glass office facade reflecting the sky", ar: "واجهة مكتب زجاجية تعكس السماء" },
  "qamar-01": { en: "Desk with a computer in a working office", ar: "مكتب عليه حاسوب في مساحة عمل" },
  "qamar-02": { en: "City skyline of a financial district", ar: "أفق مدينة في حي مالي" },
  "mira-cover": { en: "Calm spa interior", ar: "مساحة داخلية هادئة لمنتجع صحي" },
  "mira-01": { en: "People in a yoga class", ar: "أشخاص في حصة يوغا" },
  "orbit-cover": { en: "Contemporary gallery exhibition hall", ar: "قاعة معرض فني معاصر" },
  "orbit-01": { en: "Visitors viewing artwork in a museum", ar: "زوار يشاهدون أعمالاً فنية في متحف" },
  "post-bilingual": { en: "Arabic calligraphy on a manuscript page", ar: "خط عربي على صفحة مخطوطة" },
  "post-motion": { en: "Light trails from a long exposure at night", ar: "خطوط ضوئية من تعريض طويل ليلاً" },
  "post-strategy": { en: "Notebook, pen and paper on a desk", ar: "دفتر وقلم وأوراق على مكتب" },
};

function creditLine(entry: ManifestEntry) {
  return `${entry.credit} - ${entry.licence}`;
}

async function seedMedia() {
  const map = new Map<string, string>();

  // Images first, so the video can reference a poster that already exists.
  const ordered = [...MANIFEST].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "image" ? -1 : 1));

  for (const entry of ordered) {
    const storageKey = `seed/${entry.file}`;
    const alt = ALT[entry.key] ?? { en: "", ar: "" };
    const caption = creditLine(entry);
    const [row] = await db
      .insert(mediaAssets)
      .values({
        storageKey,
        url: `/uploads/seed/${entry.file}`,
        kind: entry.kind,
        mimeType: entry.mimeType,
        sizeBytes: entry.sizeBytes,
        width: entry.width,
        height: entry.height,
        altEn: alt.en,
        altAr: alt.ar,
        captionEn: caption,
        captionAr: caption,
        // The video shows a still frame before playback rather than a black box.
        posterMediaId: entry.kind === "video" ? (map.get("sahra-cover") ?? null) : null,
      })
      .onConflictDoUpdate({
        target: mediaAssets.storageKey,
        set: {
          url: `/uploads/seed/${entry.file}`,
          kind: entry.kind,
          mimeType: entry.mimeType,
          sizeBytes: entry.sizeBytes,
          width: entry.width,
          height: entry.height,
          altEn: alt.en,
          altAr: alt.ar,
          captionEn: caption,
          captionAr: caption,
          posterMediaId: entry.kind === "video" ? (map.get("sahra-cover") ?? null) : null,
          updatedAt: now,
        },
      })
      .returning();
    map.set(entry.key, row.id);
  }

  return map;
}

/* ------------------------------------------------------------- taxonomy */

const PROJECT_CATEGORIES = [
  { slug: "identity", en: "Identity", ar: "الهوية" },
  { slug: "digital", en: "Digital", ar: "الرقمي" },
  { slug: "platform", en: "Platform", ar: "المنصة" },
  { slug: "culture", en: "Culture", ar: "الثقافة" },
];

const POST_CATEGORIES = [
  { slug: "brand-systems", en: "Brand systems", ar: "أنظمة العلامة" },
  { slug: "digital-craft", en: "Digital craft", ar: "الحرفة الرقمية" },
  { slug: "strategy", en: "Strategy", ar: "الاستراتيجية" },
];

const TAGS = [
  { slug: "bilingual", en: "Bilingual", ar: "ثنائي اللغة" },
  { slug: "motion", en: "Motion", ar: "الحركة" },
  { slug: "editorial", en: "Editorial", ar: "تحريري" },
  { slug: "research", en: "Research", ar: "البحث" },
];

const HASHTAGS = ["branding", "identity", "motion", "editorial", "bilingual", "webdesign"];

async function seedTaxonomy() {
  const cats = new Map<string, string>();
  for (const [index, c] of [...PROJECT_CATEGORIES, ...POST_CATEGORIES].entries()) {
    const kind = PROJECT_CATEGORIES.includes(c) ? "project" : "post";
    const [row] = await db
      .insert(categories)
      .values({ slug: c.slug, kind, nameEn: c.en, nameAr: c.ar, sort: index })
      .onConflictDoUpdate({
        target: [categories.kind, categories.slug],
        set: { nameEn: c.en, nameAr: c.ar, updatedAt: now },
      })
      .returning();
    cats.set(`${kind}:${c.slug}`, row.id);
  }

  const tagMap = new Map<string, string>();
  for (const t of TAGS) {
    const [row] = await db
      .insert(tags)
      .values({ slug: t.slug, nameEn: t.en, nameAr: t.ar })
      .onConflictDoUpdate({ target: tags.slug, set: { nameEn: t.en, nameAr: t.ar, updatedAt: now } })
      .returning();
    tagMap.set(t.slug, row.id);
  }

  const hashtagMap = new Map<string, string>();
  for (const label of HASHTAGS) {
    // `normalizeHashtag` is the single source of truth for the storage key, so
    // seeded hashtags collapse the same way editor-typed ones do.
    const slug = normalizeHashtag(label);
    const [row] = await db
      .insert(hashtags)
      .values({ slug, label })
      .onConflictDoUpdate({ target: hashtags.slug, set: { label, updatedAt: now } })
      .returning();
    hashtagMap.set(slug, row.id);
  }

  return { cats, tagMap, hashtagMap };
}

/* -------------------------------------------------------------- services */

const SERVICES = [
  {
    slug: "brand-strategy",
    icon: "compass",
    en: {
      name: "Brand strategy",
      summary: "Find the sharp position, story, and system that make your next move inevitable.",
      body: "We start with evidence: interviews, category mapping, and audience work. The output is a position you can act on, not a deck that decorates a shelf.",
    },
    ar: {
      name: "استراتيجية العلامة",
      summary: "نحدّد الموقع والقصة والنظام الذي يجعل خطوتك التالية واضحة وحتمية.",
      body: "نبدأ من الدليل: مقابلات، ورسم للفئة، وعمل مع الجمهور. والنتيجة موقع قابل للتنفيذ، لا عرض تقديمي يزيّن الرفوف.",
    },
  },
  {
    slug: "brand-design",
    icon: "shapes",
    en: {
      name: "Brand design",
      summary: "Distinct visual and verbal identities made to travel across every touchpoint.",
      body: "Type, colour, image and voice built as one system, tested in both Arabic and English before anything is signed off.",
    },
    ar: {
      name: "تصميم العلامة",
      summary: "هويات بصرية ولفظية مميّزة تعمل بانسجام عبر كل نقاط التواصل.",
      body: "الخط واللون والصورة والصوت كنظام واحد، يُختبر بالعربية والإنجليزية قبل أي اعتماد نهائي.",
    },
  },
  {
    slug: "digital-experiences",
    icon: "monitor",
    en: {
      name: "Digital experiences",
      summary: "Editorial websites and products where technology strengthens the story.",
      body: "Server-rendered, accessible, bilingual by default. Motion is used to explain hierarchy, never to decorate a scroll.",
    },
    ar: {
      name: "التجارب الرقمية",
      summary: "مواقع ومنتجات رقمية تحرّر القصة وتمنحها حضوراً أقوى.",
      body: "تُبنى على الخادم، متاحة للجميع، وثنائية اللغة افتراضياً. تُستخدم الحركة لتوضيح التسلسل لا لتزيين التمرير.",
    },
  },
  {
    slug: "growth",
    icon: "trending-up",
    en: {
      name: "Growth & campaigns",
      summary: "Connected campaigns, content, and search designed to compound attention.",
      body: "Content systems your team can actually run, with search and performance considered from the first sketch.",
    },
    ar: {
      name: "النمو والحملات",
      summary: "حملات ومحتوى وبحث مترابط يحوّل الانتباه إلى نمو مستمر.",
      body: "أنظمة محتوى يستطيع فريقك تشغيلها فعلياً، مع مراعاة البحث والأداء منذ أول رسم.",
    },
  },
];

async function seedServices(media: Map<string, string>) {
  const map = new Map<string, string>();
  for (const [index, s] of SERVICES.entries()) {
    const [row] = await db
      .insert(services)
      .values({
        slug: s.slug,
        icon: s.icon,
        sort: index,
        active: true,
        coverMediaId: media.get(["sahra-cover", "qamar-cover", "mira-cover", "orbit-cover"][index % 4]) ?? null,
      })
      .onConflictDoUpdate({ target: services.slug, set: { icon: s.icon, sort: index, updatedAt: now } })
      .returning();
    map.set(s.slug, row.id);

    for (const locale of ["en", "ar"] as const) {
      const t = s[locale];
      await db
        .insert(serviceTranslations)
        .values({ serviceId: row.id, locale, name: t.name, summary: t.summary, body: t.body })
        .onConflictDoUpdate({
          target: [serviceTranslations.serviceId, serviceTranslations.locale],
          set: { name: t.name, summary: t.summary, body: t.body },
        });
    }
  }
  return map;
}

/* --------------------------------------------------------------- clients */

const CLIENTS = [
  { slug: "sahra-house", name: "Sahra House", website: "https://example.com/sahra" },
  { slug: "qamar", name: "Qamar", website: "https://example.com/qamar" },
  { slug: "mira-health", name: "Mira Health", website: "https://example.com/mira" },
  { slug: "orbit-arts", name: "Orbit Arts", website: "https://example.com/orbit" },
];

async function seedClients() {
  const map = new Map<string, string>();
  for (const [index, c] of CLIENTS.entries()) {
    const [row] = await db
      .insert(clients)
      .values({
        slug: c.slug,
        name: c.name,
        website: c.website,
        sort: index,
        logoMediaId: null,
      })
      .onConflictDoUpdate({ target: clients.slug, set: { name: c.name, sort: index, updatedAt: now } })
      .returning();
    map.set(c.slug, row.id);
  }
  return map;
}

/* ------------------------------------------------------------------ team */

const TEAM = [
  {
    slug: "rana-khalil",
    en: { name: "Rana Khalil", role: "Strategy Director", bio: "Leads research and positioning work across the studio." },
    ar: { name: "رنا خليل", role: "مديرة الاستراتيجية", bio: "تقود أعمال البحث والتموضع في الاستوديو." },
  },
  {
    slug: "omar-nasser",
    en: { name: "Omar Nasser", role: "Creative Director", bio: "Sets the visual direction and guards the craft." },
    ar: { name: "عمر ناصر", role: "المدير الإبداعي", bio: "يضع الاتجاه البصري ويحرس جودة الصنعة." },
  },
  {
    slug: "leen-haddad",
    en: { name: "Leen Haddad", role: "Design Lead", bio: "Builds identity systems that work in two directions." },
    ar: { name: "لين حداد", role: "قائدة التصميم", bio: "تبني أنظمة هوية تعمل في اتجاهين." },
  },
  {
    slug: "sami-farah",
    en: { name: "Sami Farah", role: "Technology Lead", bio: "Responsible for performance, accessibility and delivery." },
    ar: { name: "سامي فرح", role: "قائد التقنية", bio: "مسؤول عن الأداء وإتاحة الوصول والتسليم." },
  },
];

async function seedTeam() {
  for (const [index, m] of TEAM.entries()) {
    const [row] = await db
      .insert(teamMembers)
      // No portrait: these are demo people. The UI renders a monogram rather
      // than borrowing a stock face, so nobody invented is shown as staff.
      .values({ slug: m.slug, sort: index, active: true, photoMediaId: null })
      // `photoMediaId` has to be in the update set, not just the insert: the
      // seed is meant to converge on the declared state, and leaving it out
      // meant a re-run silently kept portraits that this file no longer
      // assigns.
      .onConflictDoUpdate({
        target: teamMembers.slug,
        set: { sort: index, photoMediaId: null, updatedAt: now },
      })
      .returning();

    for (const locale of ["en", "ar"] as const) {
      const t = m[locale];
      await db
        .insert(teamMemberTranslations)
        .values({ teamMemberId: row.id, locale, name: t.name, role: t.role, bio: t.bio })
        .onConflictDoUpdate({
          target: [teamMemberTranslations.teamMemberId, teamMemberTranslations.locale],
          set: { name: t.name, role: t.role, bio: t.bio },
        });
    }
  }
}

/* ---------------------------------------------------------- testimonials */

const TESTIMONIALS = [
  {
    client: "sahra-house",
    en: {
      quote: "They treated our language as a design problem, not an afterthought. The Arabic reads as well as the English.",
      authorName: "Demo Contact",
      authorTitle: "Brand Lead, Sahra House (demonstration content)",
    },
    ar: {
      quote: "تعاملوا مع لغتنا كمسألة تصميم لا كإضافة لاحقة. العربية تُقرأ بجودة الإنجليزية نفسها.",
      authorName: "جهة اتصال تجريبية",
      authorTitle: "مسؤول العلامة، صحراء هاوس (محتوى تجريبي)",
    },
  },
  {
    client: "qamar",
    en: {
      quote: "The system they handed over is one our own team can run without calling them every week.",
      authorName: "Demo Contact",
      authorTitle: "Product Director, Qamar (demonstration content)",
    },
    ar: {
      quote: "النظام الذي سلّمونا إياه يستطيع فريقنا تشغيله دون الاتصال بهم كل أسبوع.",
      authorName: "جهة اتصال تجريبية",
      authorTitle: "مدير المنتج، قمر (محتوى تجريبي)",
    },
  },
];

async function seedTestimonials(clientMap: Map<string, string>) {
  // Testimonials have no natural slug, so a rerun replaces the seeded set
  // rather than appending duplicates.
  await db.delete(testimonials);
  for (const [index, t] of TESTIMONIALS.entries()) {
    const [row] = await db
      .insert(testimonials)
      .values({
        clientId: clientMap.get(t.client) ?? null,
        portraitMediaId: null,
        sort: index,
        active: true,
      })
      .returning();

    for (const locale of ["en", "ar"] as const) {
      const v = t[locale];
      await db.insert(testimonialTranslations).values({
        testimonialId: row.id,
        locale,
        quote: v.quote,
        authorName: v.authorName,
        authorTitle: v.authorTitle,
      });
    }
  }
}

/* ------------------------------------------------------------------- faq */

const FAQS = [
  {
    topic: "engagement",
    en: { q: "How do projects usually start?", a: "With a short paid discovery so both sides can test the fit before committing to a full engagement." },
    ar: { q: "كيف تبدأ المشاريع عادةً؟", a: "بمرحلة اكتشاف قصيرة مدفوعة، ليختبر الطرفان التوافق قبل الالتزام بمشروع كامل." },
  },
  {
    topic: "engagement",
    en: { q: "Do you work in Arabic and English equally?", a: "Yes. Both languages are designed together, and nothing ships with one language treated as a translation of the other." },
    ar: { q: "هل تعملون بالعربية والإنجليزية بالتساوي؟", a: "نعم. تُصمَّم اللغتان معاً، ولا يُطلق أي عمل تُعامَل فيه لغة كترجمة للأخرى." },
  },
  {
    topic: "process",
    en: { q: "Who owns the work?", a: "You do, on final payment, including source files and the right to modify them." },
    ar: { q: "لمن تعود ملكية العمل؟", a: "لك، عند السداد النهائي، وتشمل الملفات المصدرية وحق تعديلها." },
  },
  {
    topic: "process",
    en: { q: "Can our team keep the site updated?", a: "Yes. Everything editorial is managed from the dashboard, in both languages, without a developer." },
    ar: { q: "هل يستطيع فريقنا تحديث الموقع؟", a: "نعم. كل المحتوى التحريري يُدار من لوحة التحكم، باللغتين، دون الحاجة إلى مطوّر." },
  },
];

async function seedFaqs() {
  await db.delete(faqs);
  for (const [index, f] of FAQS.entries()) {
    const [row] = await db.insert(faqs).values({ topic: f.topic, sort: index, active: true }).returning();
    for (const locale of ["en", "ar"] as const) {
      await db.insert(faqTranslations).values({
        faqId: row.id,
        locale,
        question: f[locale].q,
        answer: f[locale].a,
      });
    }
  }
}

/* ------------------------------------------------------------ navigation */

const NAV = [
  { location: "header" as const, href: "/work", en: "Work", ar: "أعمالنا" },
  { location: "header" as const, href: "/services", en: "Services", ar: "الخدمات" },
  { location: "header" as const, href: "/studio", en: "Studio", ar: "الاستوديو" },
  { location: "header" as const, href: "/insights", en: "Insights", ar: "رؤى" },
  { location: "header" as const, href: "/contact", en: "Start a project", ar: "ابدأ مشروعاً" },
  { location: "footer" as const, href: "/work", en: "Work", ar: "أعمالنا" },
  { location: "footer" as const, href: "/services", en: "Services", ar: "الخدمات" },
  { location: "footer" as const, href: "/studio", en: "Studio", ar: "الاستوديو" },
  { location: "footer" as const, href: "/insights", en: "Insights", ar: "رؤى" },
  { location: "footer" as const, href: "/contact", en: "Contact", ar: "تواصل" },
];

async function seedNavigation() {
  await db.delete(navigationItems);
  for (const [index, item] of NAV.entries()) {
    await db.insert(navigationItems).values({
      location: item.location,
      href: item.href,
      labelEn: item.en,
      labelAr: item.ar,
      sort: index,
      active: true,
    });
  }
}

/* ---------------------------------------------------------- site settings */

const SETTINGS: Record<string, unknown> = {
  "site.name": { en: "Nawa", ar: "نوى" },
  "site.tagline": {
    en: "Independent strategy, design and digital studio.",
    ar: "استوديو مستقل للاستراتيجية والتصميم والتجارب الرقمية.",
  },
  "site.defaultLocale": "en",
  "site.enabledLocales": ["en", "ar"],
  "contact.email": "hello@nawa.studio",
  "contact.phone": "",
  "contact.address": { en: "Remote-first, working across the region.", ar: "نعمل عن بُعد أولاً، عبر المنطقة." },
  "social.links": [
    { label: "Instagram", href: "https://instagram.com" },
    { label: "LinkedIn", href: "https://linkedin.com" },
  ],
  "seo.defaultTitle": { en: "Nawa - Brand and digital studio", ar: "نوى - استوديو العلامة والتجارب الرقمية" },
  "seo.defaultDescription": {
    en: "Nawa is an independent strategy, design and digital studio working across cultures, languages and screens.",
    ar: "نوى استوديو مستقل للاستراتيجية والتصميم والتجارب الرقمية، نعمل بين الثقافات واللغات والشاشات.",
  },
  "notifications.leadRecipients": [],
  "maintenance.enabled": false,
  "consent.enabled": true,
};

async function seedSettings() {
  for (const [key, value] of Object.entries(SETTINGS)) {
    await db
      .insert(siteSettings)
      .values({ key, value })
      .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: now } });
  }
}

/* -------------------------------------------------------------- projects */

const PROJECTS = [
  {
    slug: "sahra-hospitality",
    client: "sahra-house",
    year: 2026,
    cover: "sahra-cover",
    gallery: ["sahra-cover", "sahra-01", "sahra-film", "sahra-02"],
    category: "identity",
    tags: ["bilingual", "editorial"],
    hashtags: ["branding", "identity", "bilingual"],
    services: ["brand-strategy", "brand-design", "digital-experiences"],
    featured: true,
    en: {
      title: "Sahra, reimagined",
      summary: "A sun-shaped identity and digital home for a desert retreat built around slow travel.",
      intro: "Sahra House wanted a identity that felt as unhurried as the retreat itself, and a site that worked as well in Arabic as in English.",
      quote: "The brief was to slow the visitor down without losing them.",
    },
    ar: {
      title: "إعادة تخيّل صحراء",
      summary: "هوية مستوحاة من الشمس وتجربة رقمية لمنتجع صحراوي يحتفي بالسفر الهادئ.",
      intro: "أرادت صحراء هاوس هوية تحمل الهدوء نفسه الذي يحمله المنتجع، وموقعاً يعمل بالعربية بجودة الإنجليزية.",
      quote: "كان المطلوب إبطاء إيقاع الزائر دون أن نفقده.",
    },
  },
  {
    slug: "qamar-finance",
    client: "qamar",
    year: 2025,
    cover: "qamar-cover",
    gallery: ["qamar-cover", "qamar-01", "qamar-02"],
    category: "digital",
    tags: ["motion"],
    hashtags: ["motion", "webdesign"],
    services: ["digital-experiences", "brand-design"],
    featured: true,
    en: {
      title: "Finance with a pulse",
      summary: "A direct, human system that turns complex wealth tools into confident decisions.",
      intro: "We rebuilt the product language so that the hardest screens became the clearest ones.",
      quote: "Clarity was the feature people were actually paying for.",
    },
    ar: {
      title: "تمويل بنبض جديد",
      summary: "نظام إنساني مباشر يحوّل أدوات الثروة المعقّدة إلى قرارات واثقة.",
      intro: "أعدنا بناء لغة المنتج حتى صارت أصعب الشاشات أوضحها.",
      quote: "الوضوح هو الميزة التي كان الناس يدفعون مقابلها فعلاً.",
    },
  },
  {
    slug: "mira-wellness",
    client: "mira-health",
    year: 2025,
    cover: "mira-cover",
    gallery: ["mira-cover", "mira-01"],
    category: "platform",
    tags: ["research"],
    hashtags: ["identity", "webdesign"],
    services: ["brand-strategy", "digital-experiences"],
    featured: false,
    en: {
      title: "Care, made visible",
      summary: "A warm brand and service platform connecting preventive care with everyday rituals.",
      intro: "Research came first: we followed real appointment journeys before drawing a single screen.",
      quote: "People do not want more health data. They want to know what to do next.",
    },
    ar: {
      title: "رعاية يمكن رؤيتها",
      summary: "علامة دافئة ومنصة خدمات تربط الرعاية الوقائية بطقوس الحياة اليومية.",
      intro: "بدأنا بالبحث: تتبّعنا رحلات مواعيد حقيقية قبل رسم أي شاشة.",
      quote: "الناس لا يريدون بيانات صحية أكثر، بل معرفة الخطوة التالية.",
    },
  },
  {
    slug: "orbit-culture",
    client: "orbit-arts",
    year: 2024,
    cover: "orbit-cover",
    gallery: ["orbit-cover", "orbit-01"],
    category: "culture",
    tags: ["editorial", "bilingual"],
    hashtags: ["editorial", "branding"],
    services: ["brand-design", "digital-experiences"],
    featured: false,
    en: {
      title: "Culture in orbit",
      summary: "An expressive identity and exhibition platform for emerging regional artists.",
      intro: "The identity had to step back so that the work on show could step forward.",
      quote: "A cultural brand succeeds when you remember the art, not the logo.",
    },
    ar: {
      title: "الثقافة في مدار",
      summary: "هوية تعبيرية ومنصة معارض للفنانين الصاعدين في المنطقة.",
      intro: "كان على الهوية أن تتراجع خطوة ليتقدّم العمل المعروض.",
      quote: "تنجح العلامة الثقافية حين تتذكّر الفن لا الشعار.",
    },
  },
];

async function seedProjects(
  media: Map<string, string>,
  clientMap: Map<string, string>,
  cats: Map<string, string>,
  tagMap: Map<string, string>,
  serviceMap: Map<string, string>,
  hashtagMap: Map<string, string>,
) {
  for (const [index, p] of PROJECTS.entries()) {
    const [row] = await db
      .insert(projects)
      .values({
        slug: p.slug,
        status: "published",
        clientId: clientMap.get(p.client) ?? null,
        year: p.year,
        coverMediaId: media.get(p.cover) ?? null,
        featured: p.featured,
        sort: index,
        publishedAt: new Date(Date.now() - (index + 1) * 86_400_000),
        previewToken: randomUUID(),
      })
      .onConflictDoUpdate({
        target: projects.slug,
        set: {
          status: "published",
          featured: p.featured,
          sort: index,
          coverMediaId: media.get(p.cover) ?? null,
          updatedAt: now,
        },
      })
      .returning();

    for (const locale of ["en", "ar"] as const) {
      const t = p[locale];
      await db
        .insert(projectTranslations)
        .values({ projectId: row.id, locale, title: t.title, summary: t.summary })
        .onConflictDoUpdate({
          target: [projectTranslations.projectId, projectTranslations.locale],
          set: { title: t.title, summary: t.summary },
        });
    }

    // Case-study blocks. `data` carries both locales so ordering is shared.
    await db.delete(projectSections).where(eq(projectSections.projectId, row.id));
    await db.insert(projectSections).values([
      {
        projectId: row.id,
        type: "richText",
        sort: 0,
        data: { en: { html: `<p>${p.en.intro}</p>` }, ar: { html: `<p>${p.ar.intro}</p>` } },
      },
      {
        projectId: row.id,
        type: "fullImage",
        sort: 1,
        data: { mediaId: media.get(p.cover) ?? null, en: {}, ar: {} },
      },
      {
        projectId: row.id,
        type: "quote",
        sort: 2,
        data: {
          en: { quote: p.en.quote, attribution: "Nawa studio note" },
          ar: { quote: p.ar.quote, attribution: "ملاحظة من استوديو نوى" },
        },
      },
      {
        projectId: row.id,
        type: "servicesList",
        sort: 3,
        data: { serviceSlugs: p.services, en: {}, ar: {} },
      },
    ]);

    await db.delete(projectCategories).where(eq(projectCategories.projectId, row.id));
    const categoryId = cats.get(`project:${p.category}`);
    if (categoryId) await db.insert(projectCategories).values({ projectId: row.id, categoryId });

    await db.delete(projectTags).where(eq(projectTags.projectId, row.id));
    for (const slug of p.tags) {
      const tagId = tagMap.get(slug);
      if (tagId) await db.insert(projectTags).values({ projectId: row.id, tagId });
    }

    await db.delete(projectHashtags).where(eq(projectHashtags.projectId, row.id));
    for (const label of p.hashtags ?? []) {
      const hashtagId = hashtagMap.get(normalizeHashtag(label));
      if (hashtagId) await db.insert(projectHashtags).values({ projectId: row.id, hashtagId });
    }

    await db.delete(projectServices).where(eq(projectServices.projectId, row.id));
    for (const slug of p.services) {
      const serviceId = serviceMap.get(slug);
      if (serviceId) await db.insert(projectServices).values({ projectId: row.id, serviceId });
    }

    await db.delete(projectMedia).where(eq(projectMedia.projectId, row.id));
    for (const [order, key] of (p.gallery ?? []).entries()) {
      const mediaId = media.get(key);
      if (mediaId) await db.insert(projectMedia).values({ projectId: row.id, mediaId, sort: order });
    }
  }
}

/* ----------------------------------------------------------------- posts */

const POSTS = [
  {
    slug: "bilingual-brands-without-compromise",
    category: "brand-systems",
    cover: "post-bilingual",
    bodyImage: "orbit-01",
    tags: ["bilingual"],
    featured: true,
    publishedAt: "2026-08-19",
    en: {
      title: "Bilingual brands without compromise",
      excerpt: "How to create one identity that feels native in two directions.",
      body: "<p>Most bilingual identities fail in the same place: one language is designed, the other is translated. The fix is structural, not cosmetic.</p><h2>Design both languages at once</h2><p>Put the Arabic and the English on the same grid from the first sketch. Choose type families for each other rather than pairing them after the fact, and check the pairing at the smallest size you will ship, not the largest.</p><h3>Match the vertical rhythm</h3><p>Arabic letterforms sit differently on the baseline and need more leading. Set the Arabic line height first, then tune the Latin to it, otherwise the two languages will never align across a two-column layout.</p><h2>Mirror the layout, not the logic</h2><p>Use logical CSS properties so a single stylesheet serves both directions. What must not mirror is meaning: numerals, charts, code and the brand mark stay in their own direction.</p><h3>Test with real copy</h3><p>Arabic runs roughly 25 per cent shorter than English for the same content, and placeholder text hides that. Lay out with the real translation or the design will break on launch day.</p>",
    },
    ar: {
      title: "علامات ثنائية اللغة بلا تنازلات",
      excerpt: "كيف نصنع هوية واحدة تبدو أصيلة في اتجاهين.",
      body: "<p>تفشل معظم الهويات ثنائية اللغة في المكان نفسه: لغة تُصمَّم والأخرى تُترجَم. والعلاج بنيوي لا تجميلي.</p><h2>صمّم اللغتين معاً</h2><p>ضع العربية والإنجليزية على الشبكة نفسها منذ أول رسم. اختر عائلات الخطوط لبعضها لا بعد الانتهاء، واختبر الاقتران بأصغر مقاس ستطلقه.</p><h3>وحّد الإيقاع الرأسي</h3><p>تجلس الحروف العربية على خط الأساس بشكل مختلف وتحتاج تباعداً أكبر. اضبط ارتفاع السطر العربي أولاً ثم اضبط اللاتيني عليه.</p><h2>اعكس التخطيط لا المعنى</h2><p>استخدم خصائص CSS المنطقية ليخدم ملف أنماط واحد الاتجاهين. وما لا يُعكس هو المعنى: الأرقام والرسوم والشيفرة وعلامة العلامة التجارية.</p><h3>اختبر بنص حقيقي</h3><p>يقصر النص العربي نحو 25 بالمئة مقابل الإنجليزي للمحتوى نفسه، والنص البديل يخفي ذلك.</p>",
    },
  },
  {
    slug: "motion-is-information",
    category: "digital-craft",
    cover: "post-motion",
    bodyImage: "qamar-02",
    tags: ["motion"],
    featured: false,
    publishedAt: "2026-07-04",
    en: {
      title: "Motion is information",
      excerpt: "A practical framework for animation that improves comprehension.",
      body: "<p>Animation earns its place when it answers a question the reader already has: where did that come from, what changed, what happens next.</p><h2>Three questions motion can answer</h2><p>Origin, change and consequence. If a movement does not answer one of those, it is decoration, and decoration on a scroll is a cost paid in attention and battery.</p><h3>Origin</h3><p>A panel that grows from the control that opened it tells the reader where they are without a word of copy.</p><h3>Change</h3><p>When a list reorders, moving the rows is the difference between a reader who follows the change and one who has to re-read the whole list.</p><h2>Budget your motion</h2><p>Animate transform and opacity, never layout. Keep durations under 300ms for feedback and under 600ms for transitions, and honour reduced-motion by removing movement rather than merely shortening it.</p>",
    },
    ar: {
      title: "الحركة هي معلومة",
      excerpt: "إطار عملي لحركة تعزّز الفهم بدلاً من التشتيت.",
      body: "<p>تستحق الحركة مكانها حين تجيب عن سؤال لدى القارئ أصلاً: من أين جاء هذا، وما الذي تغيّر، وماذا بعد.</p><h2>ثلاثة أسئلة تجيب عنها الحركة</h2><p>الأصل والتغيّر والنتيجة. وإن لم تجب الحركة عن أحدها فهي زينة، والزينة على التمرير تكلفة تُدفع من الانتباه والبطارية.</p><h3>الأصل</h3><p>لوحة تنمو من الزر الذي فتحها تخبر القارئ أين هو دون كلمة واحدة.</p><h3>التغيّر</h3><p>حين تُعاد ترتيب قائمة، تحريك الصفوف هو الفرق بين قارئ يتابع التغيير وآخر يعيد القراءة من البداية.</p><h2>ضع ميزانية للحركة</h2><p>حرّك التحويل والشفافية لا التخطيط. أبقِ المدد دون 300 مللي ثانية للاستجابة، واحترم تفضيل تقليل الحركة بإزالتها لا بتقصيرها.</p>",
    },
  },
  {
    slug: "from-service-to-story",
    category: "strategy",
    cover: "post-strategy",
    bodyImage: "qamar-01",
    tags: ["editorial"],
    featured: false,
    publishedAt: "2026-05-22",
    en: {
      title: "From service list to brand story",
      excerpt: "Why agencies should sell a point of view, not a menu.",
      body: "<p>A service list invites comparison on price. A point of view invites comparison on fit, which is the only comparison worth winning.</p><h2>What a menu costs you</h2><p>When every studio lists the same six services, the only remaining variable is the number at the bottom. A menu quietly volunteers your work for that race.</p><h2>Lead with the problem you solve</h2><p>Name the situation a client is in before you name what you would do about it. The right client recognises themselves in the first sentence and stops comparing you to anyone else.</p><h3>Keep the proof close</h3><p>A point of view without evidence is a slogan. Put the work next to the claim so the reader can check it in the same scroll.</p>",
    },
    ar: {
      title: "من قائمة خدمات إلى قصة علامة",
      excerpt: "لماذا ينبغي للوكالات أن تبيع وجهة نظر لا قائمة خيارات.",
      body: "<p>قائمة الخدمات تدعو للمقارنة بالسعر، ووجهة النظر تدعو للمقارنة بالتوافق، وهي المقارنة الوحيدة التي يستحق الفوز بها.</p><h2>ما تكلفك القائمة</h2><p>حين تعرض كل الاستوديوهات الخدمات الست نفسها، يبقى المتغيّر الوحيد هو الرقم في الأسفل.</p><h2>ابدأ بالمشكلة التي تحلّها</h2><p>سمِّ الموقف الذي يعيشه العميل قبل أن تسمّي ما ستفعله حياله. العميل المناسب يتعرّف على نفسه في الجملة الأولى.</p><h3>أبقِ الدليل قريباً</h3><p>وجهة نظر بلا دليل شعار. ضع العمل بجانب الادعاء ليتحقق القارئ منه في التمرير نفسه.</p>",
    },
  },
];

/** Words per minute used for the reading-time estimate. */
const WPM = 200;

function readingMinutes(html: string): number {
  const words = html.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WPM));
}

/** Resolves a manifest key to the public URL the block renderer expects. */
function mediaUrlFor(key: string | undefined): string | null {
  if (!key) return null;
  const entry = MANIFEST.find((m) => m.key === key);
  return entry ? `/uploads/seed/${entry.file}` : null;
}

async function seedPosts(
  media: Map<string, string>,
  cats: Map<string, string>,
  tagMap: Map<string, string>,
  authorId: string | null,
) {
  for (const p of POSTS) {
    const [row] = await db
      .insert(posts)
      .values({
        slug: p.slug,
        status: "published",
        authorId,
        categoryId: cats.get(`post:${p.category}`) ?? null,
        coverMediaId: media.get(p.cover) ?? null,
        featured: p.featured,
        readingMinutes: readingMinutes(p.en.body),
        publishedAt: new Date(p.publishedAt),
        previewToken: randomUUID(),
      })
      .onConflictDoUpdate({
        target: posts.slug,
        set: {
          status: "published",
          featured: p.featured,
          readingMinutes: readingMinutes(p.en.body),
          updatedAt: now,
        },
      })
      .returning();

    for (const locale of ["en", "ar"] as const) {
      const t = p[locale];
      await db
        .insert(postTranslations)
        .values({ postId: row.id, locale, title: t.title, excerpt: t.excerpt })
        .onConflictDoUpdate({
          target: [postTranslations.postId, postTranslations.locale],
          set: { title: t.title, excerpt: t.excerpt },
        });
    }

    await db.delete(postSections).where(eq(postSections.postId, row.id));
    const bodyMediaUrl = mediaUrlFor(p.bodyImage ?? p.cover);
    await db.insert(postSections).values([
      {
        postId: row.id,
        type: "richText",
        sort: 0,
        data: { en: { html: p.en.body }, ar: { html: p.ar.body } },
      },
      ...(bodyMediaUrl
        ? [
            {
              postId: row.id,
              type: "image",
              sort: 1,
              data: {
                mediaUrl: bodyMediaUrl,
                en: { alt: p.en.title, caption: "" },
                ar: { alt: p.ar.title, caption: "" },
              },
            },
          ]
        : []),
    ]);

    await db.delete(postTags).where(eq(postTags.postId, row.id));
    for (const slug of p.tags) {
      const tagId = tagMap.get(slug);
      if (tagId) await db.insert(postTags).values({ postId: row.id, tagId });
    }
  }
}

/* ------------------------------------------------------------------ main */

async function main() {
  const [author] = await db.execute<{ id: string }>(
    sql`select id from users order by case when role = 'owner' then 0 else 1 end, created_at limit 1`,
  ).then((r) => (Array.isArray(r) ? r : ((r as { rows?: { id: string }[] }).rows ?? [])));

  const media = await seedMedia();
  const { cats, tagMap, hashtagMap } = await seedTaxonomy();
  const serviceMap = await seedServices(media);
  const clientMap = await seedClients();
  await seedTeam();
  await seedTestimonials(clientMap);
  await seedFaqs();
  await seedNavigation();
  await seedSettings();
  await seedProjects(media, clientMap, cats, tagMap, serviceMap, hashtagMap);
  await seedPosts(media, cats, tagMap, author?.id ?? null);

  console.log("Seed complete:");
  console.log(`  media ${MANIFEST.length} | services ${SERVICES.length} | clients ${CLIENTS.length}`);
  console.log(`  team ${TEAM.length} | testimonials ${TESTIMONIALS.length} | faqs ${FAQS.length}`);
  console.log(`  projects ${PROJECTS.length} | posts ${POSTS.length} | nav ${NAV.length}`);
  console.log(`  hashtags ${HASHTAGS.length}`);
  if (!author) {
    console.log("\n  No user found, so posts have no author. Run `npm run db:create-owner` first.");
  }
  await closeDatabase();
}

main()
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error(error);
    // Release the lock even on failure, otherwise the next run is blocked.
    await closeDatabase().catch(() => {});
    process.exit(1);
  });
