import type { Locale } from "@/lib/i18n";

/**
 * Arabic plural agreement.
 *
 * Arabic has six plural categories, and three of them matter for the small
 * counts this site shows. Using one form for every number ("1 دقائق") reads as
 * broken to a native reader, so counts pick the right form:
 *   1        -> singular              (دقيقة)
 *   2        -> dual                  (دقيقتان)
 *   3..10    -> plural of paucity     (٣ دقائق)
 *   11+      -> singular after number (١١ دقيقة)
 */
function arabicCount(
  n: number,
  forms: { one: string; two: string; few: string; many: string },
): string {
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  const mod100 = n % 100;
  if (mod100 >= 3 && mod100 <= 10) return `${n} ${forms.few}`;
  return `${n} ${forms.many}`;
}

/**
 * UI strings.
 *
 * Every key must exist in both locales - the `Dictionary` type is derived from
 * the English tree, so a missing Arabic string is a compile error rather than a
 * silent English fallback on an Arabic page.
 */
const en = {
  nav: {
    home: "Home",
    explore: "Explore",
    services: "Services",
    studio: "Studio",
    blog: "Blog",
    search: "Search",
    contact: "Start a project",
    menu: "Menu",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    primary: "Primary navigation",
    mobilePrimary: "Main sections",
    skipToContent: "Skip to content",
  },
  locale: {
    label: "Language",
    en: "English",
    ar: "العربية",
  },
  explore: {
    title: "Explore",
    intro: "Selected work from the studio.",
    searchPlaceholder: "Search work, clients, services, tags",
    searchLabel: "Search projects",
    clearSearch: "Clear search",
    recentSearches: "Recent searches",
    clearRecent: "Clear recent searches",
    suggestions: "Suggestions",
    trendingTags: "Trending",
    filters: "Filters",
    clearFilters: "Clear all filters",
    sort: "Sort",
    sortFeatured: "Featured",
    sortNewest: "Newest",
    sortOldest: "Oldest",
    sortViews: "Most viewed",
    loadMore: "Load more",
    loading: "Loading",
    endOfResults: "That is everything.",
    empty: "No projects match this search yet.",
    emptyHint: "Try a shorter term, or browse a tag below.",
    error: "Something went wrong loading projects.",
    retry: "Try again",
    resultsCount: (n: number) => `${n} ${n === 1 ? "project" : "projects"}`,
    videoLabel: "Contains video",
    multipleLabel: "Multiple items",
    featuredLabel: "Featured",
    openProject: (title: string) => `Open project: ${title}`,
  },
  project: {
    client: "Client",
    year: "Year",
    services: "Services",
    tags: "Tags",
    credits: "Credits",
    visitProject: "Visit project",
    related: "Related work",
    published: "Published",
    views: "views",
    likes: "likes",
    comments: "comments",
    close: "Close",
    previousMedia: "Previous item",
    nextMedia: "Next item",
    mediaPosition: (current: number, total: number) => `Item ${current} of ${total}`,
    fullscreen: "View fullscreen",
    exitFullscreen: "Exit fullscreen",
    play: "Play video",
    pause: "Pause video",
  },
  share: {
    share: "Share",
    copyLink: "Copy link",
    linkCopied: "Link copied",
    failed: "Could not copy the link. Copy it from the address bar.",
  },
  blog: {
    title: "Blog",
    intro: "Notes on brand, craft and building for two languages.",
    featured: "Featured",
    readingTime: (minutes: number) => `${minutes} min read`,
    searchPlaceholder: "Search articles",
    allCategories: "All categories",
    sortNewest: "Newest",
    sortOldest: "Oldest",
    articleCount: (n: number) => `${n} ${n === 1 ? "article" : "articles"}`,
    category: "Category",
    tag: "Tag",
    author: "Author",
    tableOfContents: "On this page",
    relatedPosts: "Related reading",
    previousPost: "Previous",
    nextPost: "Next",
    updatedOn: "Updated",
    empty: "No articles here yet.",
    rss: "RSS feed",
    page: (n: number) => `Page ${n}`,
  },
  home: {
    eyebrow: "Independent creative studio",
    /** Shown while the hero's 3D models download. */
    loading: "Entering orbit",
    selected: "Selected work",
    allWork: "View all work",
    capabilities: "What we move",
    capabilitiesLead: "From first thought to unforgettable experience.",
    clients: "Built with ambitious teams",
    journal: "Journal",
    insights: "Fresh thinking",
    allInsights: "Read the blog",
    testimonials: "In their words",
    noProjects: "No published work yet.",
    noPosts: "No published articles yet.",
    servicesEyebrow: "What we do",
    servicesLead: "Four disciplines, one table.",
    workEyebrow: "Selected work",
    workLead: "Proof, not promises.",
    /* --- the three reading sections, between the work and the close --- */
    positionEyebrow: "Positioning",
    positionTitle: "The same company, said better.",
    positionBody:
      "Most of what a rebrand changes was already true. The work is finding the sentence the company has been circling, and then making every surface agree with it.",
    positionCards: [
      {
        title: "A position, not a slogan",
        body: "A sentence that rules things out. If your closest competitor could put their name on it, it is decoration.",
      },
      {
        title: "One voice, two languages",
        body: "Arabic written as Arabic, not translated English. The same argument, made twice, natively.",
      },
      {
        title: "Proof on every surface",
        body: "A deck nobody opens is not a brand. The system has to survive a form field and a receipt.",
      },
    ],
    processEyebrow: "How we work",
    processTitle: "Four moves, in order.",
    processBody:
      "No discovery theatre and no reveal. You see the thinking while it is still changeable, which is the only time an opinion is worth anything.",
    processSource: "One brief",
    processSteps: [
      "Listen, then argue",
      "Write it before drawing it",
      "Design the system, not the poster",
      "Hand over the keys",
    ],
    principlesEyebrow: "What we hold to",
    principlesTitle: "Opinions, held loosely.",
    principlesBody:
      "These are the arguments we keep having, distilled. Nothing here is a rule we would not break for a good reason.",
    principlesWatching: "A pair of eyes following the pointer",
    principles: [
      "Clarity over cleverness",
      "Arabic first, not translated",
      "Motion with a reason",
      "Fewer, better pages",
      "Accessible by default",
      "Slow decisions, fast delivery",
      "No invented numbers",
      "Ship, then refine",
    ],
    ctaEyebrow: "Next",
    ctaTitle: "Somewhere worth going.",
    ctaBody: "Tell us where you are trying to get to. We will tell you honestly whether we are the right studio to take you there.",
  },
  footer: {
    cta: "Have a meaningful problem?",
    talk: "Let’s make it matter.",
    tagline: "Independent brand and digital studio.",
    exploreHeading: "Explore",
    social: "Social",
    talkHeading: "Talk",
    credits: "3D models",
    creditBy: "by",
  },
  services: {
    eyebrow: "Capabilities",
    title: "Make meaning. Then make it visible.",
    description:
      "Integrated strategy, identity, digital, and growth teams shaped around your challenge.",
    deliver: "What we deliver",
    empty: "Services are not published yet.",
    startTogether: "Start together",
    together: "Let’s make something impossible to ignore.",
  },
  studio: {
    eyebrow: "Studio / People & principles",
    title: "Small by design. Big in ambition.",
    description:
      "Nawa is an independent, cross-disciplinary team bringing strategy, culture, design, and technology to one table.",
    people: "The people",
    team: "Core team",
    empty: "Team members are not published yet.",
  },
  contact: {
    eyebrow: "Connect / New business",
    title: "What can we move together?",
    description:
      "Tell us about the challenge and the ambition. We’ll return with a clear next step within two working days.",
    emailLabel: "Email",
    studiosLabel: "Studios",
    studios: "Dubai · Riyadh · Remote",
    availabilityLabel: "Availability",
    availability: "2 project slots next quarter",
  },
  common: {
    loading: "Loading",
    error: "Something went wrong.",
    retry: "Try again",
    close: "Close",
    cancel: "Cancel",
    save: "Save",
    submit: "Submit",
    required: "Required",
    offline: "You appear to be offline.",
    scrollDown: "Scroll to content",
  },
};

/** Structural type for a locale dictionary, derived from English. */
export type Dictionary = typeof en;

const ar: Dictionary = {
  nav: {
    home: "الرئيسية",
    explore: "استكشف",
    services: "الخدمات",
    studio: "الاستوديو",
    blog: "المدونة",
    search: "بحث",
    contact: "ابدأ مشروعاً",
    menu: "القائمة",
    openMenu: "افتح القائمة",
    closeMenu: "أغلق القائمة",
    primary: "التنقل الرئيسي",
    mobilePrimary: "الأقسام الرئيسية",
    skipToContent: "تخطَّ إلى المحتوى",
  },
  locale: {
    label: "اللغة",
    en: "English",
    ar: "العربية",
  },
  explore: {
    title: "استكشف",
    intro: "أعمال مختارة من الاستوديو.",
    searchPlaceholder: "ابحث في الأعمال والعملاء والخدمات والوسوم",
    searchLabel: "ابحث في المشاريع",
    clearSearch: "امسح البحث",
    recentSearches: "عمليات بحث سابقة",
    clearRecent: "امسح عمليات البحث السابقة",
    suggestions: "اقتراحات",
    trendingTags: "الأكثر تداولاً",
    filters: "التصفية",
    clearFilters: "امسح كل عوامل التصفية",
    sort: "الترتيب",
    sortFeatured: "المميّزة",
    sortNewest: "الأحدث",
    sortOldest: "الأقدم",
    sortViews: "الأكثر مشاهدة",
    loadMore: "عرض المزيد",
    loading: "جارٍ التحميل",
    endOfResults: "لا مزيد من النتائج.",
    empty: "لا توجد مشاريع تطابق هذا البحث بعد.",
    emptyHint: "جرّب كلمة أقصر، أو تصفّح وسماً من الأسفل.",
    error: "حدث خطأ أثناء تحميل المشاريع.",
    retry: "أعد المحاولة",
    resultsCount: (n: number) =>
      arabicCount(n, { one: "مشروع واحد", two: "مشروعان", few: "مشاريع", many: "مشروعاً" }),
    videoLabel: "يحتوي فيديو",
    multipleLabel: "عناصر متعددة",
    featuredLabel: "مميّز",
    openProject: (title: string) => `افتح المشروع: ${title}`,
  },
  project: {
    client: "العميل",
    year: "السنة",
    services: "الخدمات",
    tags: "الوسوم",
    credits: "فريق العمل",
    visitProject: "زيارة المشروع",
    related: "أعمال ذات صلة",
    published: "تاريخ النشر",
    views: "مشاهدة",
    likes: "إعجاب",
    comments: "تعليق",
    close: "إغلاق",
    previousMedia: "العنصر السابق",
    nextMedia: "العنصر التالي",
    mediaPosition: (current: number, total: number) => `العنصر ${current} من ${total}`,
    fullscreen: "عرض بملء الشاشة",
    exitFullscreen: "إنهاء ملء الشاشة",
    play: "تشغيل الفيديو",
    pause: "إيقاف الفيديو",
  },
  share: {
    share: "مشاركة",
    copyLink: "نسخ الرابط",
    linkCopied: "تم نسخ الرابط",
    failed: "تعذّر نسخ الرابط. انسخه من شريط العنوان.",
  },
  blog: {
    title: "المدونة",
    intro: "ملاحظات في العلامة والحرفة والبناء بلغتين.",
    featured: "مختار",
    readingTime: (minutes: number) =>
      arabicCount(minutes, {
        one: "دقيقة قراءة",
        two: "دقيقتان قراءة",
        few: "دقائق قراءة",
        many: "دقيقة قراءة",
      }),
    searchPlaceholder: "ابحث في المقالات",
    allCategories: "كل التصنيفات",
    sortNewest: "الأحدث",
    sortOldest: "الأقدم",
    articleCount: (n: number) =>
      arabicCount(n, { one: "مقالة واحدة", two: "مقالتان", few: "مقالات", many: "مقالة" }),
    category: "التصنيف",
    tag: "الوسم",
    author: "الكاتب",
    tableOfContents: "في هذه الصفحة",
    relatedPosts: "قراءات ذات صلة",
    previousPost: "السابق",
    nextPost: "التالي",
    updatedOn: "آخر تحديث",
    empty: "لا مقالات هنا بعد.",
    rss: "تغذية RSS",
    page: (n: number) => `صفحة ${n}`,
  },
  home: {
    eyebrow: "استوديو إبداعي مستقل",
    loading: "الدخول إلى المدار",
    selected: "أعمال مختارة",
    allWork: "كل الأعمال",
    capabilities: "ما الذي نحرّكه",
    capabilitiesLead: "من الفكرة الأولى إلى تجربة لا تُنسى.",
    clients: "نبني مع فرق طموحة",
    journal: "يوميات",
    insights: "أفكار جديدة",
    allInsights: "اقرأ المدونة",
    testimonials: "بكلماتهم",
    noProjects: "لا توجد أعمال منشورة بعد.",
    noPosts: "لا توجد مقالات منشورة بعد.",
    servicesEyebrow: "ما نقوم به",
    servicesLead: "أربعة تخصصات، طاولة واحدة.",
    workEyebrow: "أعمال مختارة",
    workLead: "دليل، لا وعود.",
    positionEyebrow: "الموقع",
    positionTitle: "الشركة نفسها، بصياغة أفضل.",
    positionBody:
      "أغلب ما تغيّره إعادة بناء العلامة كان صحيحاً من قبل. العمل هو العثور على الجملة التي ظلّت الشركة تدور حولها، ثم جعل كل سطح يوافقها.",
    positionCards: [
      {
        title: "موقع، لا شعار",
        body: "جملة تستبعد أشياء. إن استطاع أقرب منافس أن يضع اسمه عليها، فهي زينة.",
      },
      {
        title: "صوت واحد بلغتين",
        body: "عربية مكتوبة كعربية، لا إنجليزية مترجمة. الحجة نفسها، تُقال مرتين، وكل مرة بأصلها.",
      },
      {
        title: "الدليل على كل سطح",
        body: "عرض لا يفتحه أحد ليس علامة. على النظام أن يصمد في حقل نموذج وفي إيصال.",
      },
    ],
    processEyebrow: "كيف نعمل",
    processTitle: "أربع خطوات، بالترتيب.",
    processBody:
      "لا استعراض اكتشاف ولا لحظة كشف. ترى التفكير وهو ما يزال قابلاً للتغيير، وهي اللحظة الوحيدة التي يساوي فيها الرأي شيئاً.",
    processSource: "موجز واحد",
    processSteps: [
      "نستمع، ثم نجادل",
      "نكتبها قبل أن نرسمها",
      "نصمّم النظام لا الملصق",
      "نسلّم المفاتيح",
    ],
    principlesEyebrow: "ما نتمسّك به",
    principlesTitle: "آراء نحملها بلا تشبّث.",
    principlesBody: "هذه خلاصة النقاشات التي تتكرر بيننا. لا قاعدة هنا لا نكسرها لسبب وجيه.",
    principlesWatching: "عينان تتبعان المؤشر",
    principles: [
      "الوضوح قبل الذكاء",
      "العربية أولاً، لا مترجمة",
      "حركة لها سبب",
      "صفحات أقل وأفضل",
      "الوصولية افتراضاً",
      "قرارات متأنية وتسليم سريع",
      "لا أرقام مخترعة",
      "أطلق، ثم حسّن",
    ],
    ctaEyebrow: "الخطوة التالية",
    ctaTitle: "وجهة تستحق الرحلة.",
    ctaBody: "أخبرنا إلى أين تريد الوصول، وسنقول لك بصراحة ما إذا كنا الاستوديو المناسب لإيصالك إلى هناك.",
  },
  footer: {
    cta: "لديك تحدٍّ يستحق الاهتمام؟",
    talk: "لنجعله مؤثراً.",
    tagline: "استوديو مستقل للعلامات والتجارب الرقمية.",
    exploreHeading: "استكشف",
    social: "تابعنا",
    talkHeading: "تحدّث إلينا",
    credits: "النماذج ثلاثية الأبعاد",
    creditBy: "بواسطة",
  },
  services: {
    eyebrow: "قدراتنا",
    title: "نبني المعنى، ثم نجعله مرئياً.",
    description:
      "فرق متكاملة للاستراتيجية والهوية والمنتجات الرقمية والنمو، مصمّمة حول تحدّيك.",
    deliver: "ما الذي نُنجزه",
    empty: "لم تُنشر الخدمات بعد.",
    startTogether: "لنبدأ معاً",
    together: "لنصنع شيئاً لا يمكن تجاهله.",
  },
  studio: {
    eyebrow: "الاستوديو / الفريق والمبادئ",
    title: "صغيرون بالقصد. كبار بالطموح.",
    description:
      "نوى فريق مستقل عابر للتخصصات، يجمع الاستراتيجية والثقافة والتصميم والتقنية حول طاولة واحدة.",
    people: "الفريق",
    team: "الفريق الأساسي",
    empty: "لم يُنشر أعضاء الفريق بعد.",
  },
  contact: {
    eyebrow: "تواصل / أعمال جديدة",
    title: "ما الذي يمكننا تحريكه معاً؟",
    description:
      "أخبرنا عن التحدّي والطموح. سنعود إليك بخطوة تالية واضحة خلال يومي عمل.",
    emailLabel: "البريد الإلكتروني",
    studiosLabel: "استوديوهاتنا",
    studios: "دبي · الرياض · عن بُعد",
    availabilityLabel: "التوافر",
    availability: "مشروعان للربع القادم",
  },
  common: {
    loading: "جارٍ التحميل",
    error: "حدث خطأ.",
    retry: "أعد المحاولة",
    close: "إغلاق",
    cancel: "إلغاء",
    save: "حفظ",
    submit: "إرسال",
    required: "مطلوب",
    offline: "يبدو أنك غير متصل بالإنترنت.",
    scrollDown: "التمرير إلى المحتوى",
  },
};

const dictionaries: Record<Locale, Dictionary> = { en, ar };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/** Locale-aware date formatting shared by every surface. */
export function formatDate(value: Date | string | null, locale: Locale): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar" : "en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

/** Locale-aware compact number formatting for counters. */
export function formatCount(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar" : "en", {
    notation: value >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}
