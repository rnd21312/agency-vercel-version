import type { Locale } from "@/lib/i18n";

export type Localized = Record<Locale, string>;
export type Project = {
  slug: string;
  title: Localized;
  client: string;
  category: Localized;
  year: string;
  color: string;
  image: string;
  summary: Localized;
  services: Localized[];
};
export type Service = {
  slug: string;
  number: string;
  title: Localized;
  summary: Localized;
  deliverables: Localized[];
};
export type Insight = {
  slug: string;
  title: Localized;
  excerpt: Localized;
  category: Localized;
  date: string;
  minutes: number;
  image: string;
};

export const projects: Project[] = [
  {
    slug: "sahra-hospitality",
    title: { en: "Sahra, reimagined", ar: "إعادة تخيّل صحراء" },
    client: "Sahra House",
    category: { en: "Hospitality identity", ar: "هوية الضيافة" },
    year: "2026",
    color: "#E86C42",
    image: "/images/field-coral.svg",
    summary: { en: "A sun-shaped identity and digital home for a desert retreat built around slow travel.", ar: "هوية مستوحاة من الشمس وتجربة رقمية لمنتجع صحراوي يحتفي بالسفر الهادئ." },
    services: [{ en: "Strategy", ar: "الاستراتيجية" }, { en: "Identity", ar: "الهوية" }, { en: "Digital", ar: "الرقمي" }],
  },
  {
    slug: "qamar-finance",
    title: { en: "Finance with a pulse", ar: "تمويل بنبض جديد" },
    client: "Qamar",
    category: { en: "Fintech platform", ar: "منصة تقنية مالية" },
    year: "2025",
    color: "#BFD5FF",
    image: "/images/field-blue.svg",
    summary: { en: "A direct, human system that turns complex wealth tools into confident decisions.", ar: "نظام إنساني مباشر يحوّل أدوات الثروة المعقّدة إلى قرارات واثقة." },
    services: [{ en: "Product", ar: "المنتج" }, { en: "UX/UI", ar: "تجربة المستخدم" }, { en: "Motion", ar: "الحركة" }],
  },
  {
    slug: "mira-wellness",
    title: { en: "Care, made visible", ar: "رعاية يمكن رؤيتها" },
    client: "Mira Health",
    category: { en: "Wellness ecosystem", ar: "منظومة العافية" },
    year: "2025",
    color: "#D7F45B",
    image: "/images/field-acid.svg",
    summary: { en: "A warm brand and service platform connecting preventive care with everyday rituals.", ar: "علامة دافئة ومنصة خدمات تربط الرعاية الوقائية بطقوس الحياة اليومية." },
    services: [{ en: "Research", ar: "البحث" }, { en: "Brand", ar: "العلامة" }, { en: "Platform", ar: "المنصة" }],
  },
  {
    slug: "orbit-culture",
    title: { en: "Culture in orbit", ar: "الثقافة في مدار" },
    client: "Orbit Arts",
    category: { en: "Cultural platform", ar: "منصة ثقافية" },
    year: "2024",
    color: "#9E8CFF",
    image: "/images/field-dark.svg",
    summary: { en: "An expressive identity and exhibition platform for emerging regional artists.", ar: "هوية تعبيرية ومنصة معارض للفنانين الصاعدين في المنطقة." },
    services: [{ en: "Identity", ar: "الهوية" }, { en: "Editorial", ar: "التحرير" }, { en: "Web", ar: "الويب" }],
  },
];

export const services: Service[] = [
  { slug: "brand-strategy", number: "01", title: { en: "Brand strategy", ar: "استراتيجية العلامة" }, summary: { en: "Find the sharp position, story, and system that make your next move inevitable.", ar: "نحدّد الموقع والقصة والنظام الذي يجعل خطوتك التالية واضحة وحتمية." }, deliverables: [{ en: "Research & insight", ar: "البحث والرؤى" }, { en: "Positioning", ar: "التموضع" }, { en: "Naming & architecture", ar: "التسمية والبنية" }] },
  { slug: "brand-design", number: "02", title: { en: "Brand design", ar: "تصميم العلامة" }, summary: { en: "Distinct visual and verbal identities made to travel across every touchpoint.", ar: "هويات بصرية ولفظية مميّزة تعمل بانسجام عبر كل نقاط التواصل." }, deliverables: [{ en: "Visual identity", ar: "الهوية البصرية" }, { en: "Verbal identity", ar: "الهوية اللفظية" }, { en: "Brand guidelines", ar: "دليل العلامة" }] },
  { slug: "digital-experiences", number: "03", title: { en: "Digital experiences", ar: "التجارب الرقمية" }, summary: { en: "Editorial websites and products where technology strengthens the story.", ar: "مواقع ومنتجات رقمية تحرّر القصة وتمنحها حضوراً أقوى." }, deliverables: [{ en: "UX & UI", ar: "تجربة وواجهة المستخدم" }, { en: "Web development", ar: "تطوير الويب" }, { en: "Motion systems", ar: "أنظمة الحركة" }] },
  { slug: "growth", number: "04", title: { en: "Growth & campaigns", ar: "النمو والحملات" }, summary: { en: "Connected campaigns, content, and search designed to compound attention.", ar: "حملات ومحتوى وبحث مترابط يحوّل الانتباه إلى نمو مستمر." }, deliverables: [{ en: "Campaigns", ar: "الحملات" }, { en: "Content systems", ar: "أنظمة المحتوى" }, { en: "SEO & performance", ar: "البحث والأداء" }] },
];

export const insights: Insight[] = [
  { slug: "bilingual-brands-without-compromise", title: { en: "Bilingual brands without compromise", ar: "علامات ثنائية اللغة بلا تنازلات" }, excerpt: { en: "How to create one identity that feels native in two directions.", ar: "كيف نصنع هوية واحدة تبدو أصيلة في اتجاهين." }, category: { en: "Brand systems", ar: "أنظمة العلامة" }, date: "2026-08-19", minutes: 7, image: "/images/field-blue.svg" },
  { slug: "motion-is-information", title: { en: "Motion is information", ar: "الحركة هي معلومة" }, excerpt: { en: "A practical framework for animation that improves comprehension.", ar: "إطار عملي لحركة تعزّز الفهم بدلاً من التشتيت." }, category: { en: "Digital craft", ar: "الحرفة الرقمية" }, date: "2026-07-04", minutes: 5, image: "/images/field-dark.svg" },
  { slug: "from-service-to-story", title: { en: "From service list to brand story", ar: "من قائمة خدمات إلى قصة علامة" }, excerpt: { en: "Why agencies should sell a point of view, not a menu.", ar: "لماذا ينبغي للوكالات أن تبيع وجهة نظر لا قائمة خيارات." }, category: { en: "Strategy", ar: "الاستراتيجية" }, date: "2026-05-22", minutes: 6, image: "/images/field-coral.svg" },
];

export const team = [
  { name: "Rana Khalil", role: { en: "Strategy Director", ar: "مديرة الاستراتيجية" }, image: "/images/portrait-a.svg" },
  { name: "Omar Nasser", role: { en: "Creative Director", ar: "المدير الإبداعي" }, image: "/images/portrait-b.svg" },
  { name: "Leen Haddad", role: { en: "Design Lead", ar: "قائدة التصميم" }, image: "/images/portrait-b.svg" },
  { name: "Sami Farah", role: { en: "Technology Lead", ar: "قائد التقنية" }, image: "/images/portrait-a.svg" },
];

export const copy = {
  en: {
    nav: { work: "Work", services: "Services", studio: "Studio", insights: "Insights", contact: "Start a project" },
    hero: "We build brands people can feel—and businesses can grow into.",
    intro: "Nawa is an independent strategy, design, and digital studio working across cultures, languages, and screens.",
    selected: "Selected work", capabilities: "What we move", clients: "Built with ambitious teams", insights: "Fresh thinking", cta: "Have a meaningful problem?", talk: "Let’s make it matter.", allWork: "View all work", allInsights: "All insights",
  },
  ar: {
    nav: { work: "أعمالنا", services: "الخدمات", studio: "الاستوديو", insights: "رؤى", contact: "ابدأ مشروعاً" },
    hero: "نبني علامات تُحَسّ، وأعمالاً قادرة على النمو.",
    intro: "نوى استوديو مستقل للاستراتيجية والتصميم والتجارب الرقمية، نعمل بين الثقافات واللغات والشاشات.",
    selected: "أعمال مختارة", capabilities: "ما الذي نحرّكه", clients: "نبني مع فرق طموحة", insights: "أفكار جديدة", cta: "لديك تحدّ يستحق الاهتمام؟", talk: "لنجعله مؤثراً.", allWork: "كل الأعمال", allInsights: "كل الرؤى",
  },
};

export const getProject = (slug: string) => projects.find((item) => item.slug === slug);
export const getService = (slug: string) => services.find((item) => item.slug === slug);
export const getInsight = (slug: string) => insights.find((item) => item.slug === slug);
