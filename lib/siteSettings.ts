export interface BannerSlide {
  id: number;
  image: string;
  alt: string;
  title?: string;
  subtitle?: string;
}

export interface StatementBannerConfig {
  image: string;
  tag: string;
  quote: string;
  ctaText: string;
  ctaHref: string;
}

export interface PageBannersConfig {
  servicesHeroImage: string;
  insightsHeroImage: string;
  studioHeroImage: string;
  contactHeroImage: string;
}

export interface TypographyConfig {
  typeface: string;
  customFont?: string;
  googleFontFamily?: string;
}

export interface WhatsAppAdmin {
  name: string;
  number: string;
  href: string;
}

export interface ContactsConfig {
  phone: string;
  whatsapp: string;
  whatsappAdmins?: WhatsAppAdmin[];
  email: string;
  secondaryEmail?: string;
  address: string;
  city?: string;
  region?: string;
  country?: string;
  googleMapsUrl?: string;
  businessHours?: string;
  instagram: string;
  facebook: string;
  youtube: string;
  linkedin?: string;
  behance?: string;
}

export interface AppearanceConfig {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  mutedTextColor: string;
  buttonBgColor: string;
  buttonTextColor: string;
  borderColor: string;
  baseFontSize: "14px" | "16px" | "18px";
  headingScale: "compact" | "standard" | "editorial";
  headingWeight: "700" | "800" | "900";
  bodyLineHeight: "1.5" | "1.65" | "1.8";
  buttonRadius: "0px" | "4px" | "8px" | "9999px";
  cardRadius: "0px" | "4px" | "8px" | "16px";
}

export type LinkLocation = "header" | "footer" | "contact";

export interface SocialLinkItem {
  id: string;
  platform: string;
  label: string;
  handle?: string;
  url: string;
  icon: string;
  description?: string;
  enabled: boolean;
  order: number;
  locations: LinkLocation[];
}

export interface ExternalLinkItem {
  id: string;
  label: string;
  description?: string;
  url: string;
  enabled: boolean;
  order: number;
  openInNewTab: boolean;
  locations: LinkLocation[];
}

export interface GeneralInfoConfig {
  companyName: string;
  legalName: string;
  tagline: string;
  logoUrl: string;
  altLogoUrl: string;
  faviconUrl: string;
  businessHours: string;
  copyrightText: string;
  seoDefaultTitle: string;
  seoDefaultDescription: string;
}

export type BlockType =
  | "heading"
  | "paragraph"
  | "richText"
  | "image"
  | "gallery"
  | "video"
  | "button"
  | "externalLink"
  | "cardGrid"
  | "twoColumn"
  | "threeColumn"
  | "spacer"
  | "divider"
  | "cta"
  | "socialLinks";

export interface BlockCardItem {
  title: string;
  description: string;
  image?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export interface PageBlock {
  id: string;
  type: BlockType;
  visible: boolean;
  order: number;
  align?: "left" | "center" | "right";
  width?: "narrow" | "standard" | "wide" | "full";
  backgroundColor?: string;
  textColor?: string;
  heading?: string;
  headingLevel?: "h1" | "h2" | "h3" | "h4";
  text?: string;
  html?: string;
  imageUrl?: string;
  imageAlt?: string;
  caption?: string;
  images?: { url: string; alt?: string; caption?: string }[];
  videoUrl?: string;
  videoPoster?: string;
  buttonLabel?: string;
  buttonHref?: string;
  buttonVariant?: "primary" | "secondary" | "outline";
  openInNewTab?: boolean;
  cards?: BlockCardItem[];
  columns?: { heading?: string; text?: string; imageUrl?: string; ctaLabel?: string; ctaHref?: string }[];
  spacerHeight?: "sm" | "md" | "lg" | "xl";
}

export interface HomepageSectionItem {
  id: string;
  kind: "builtin" | "custom";
  builtinKey?: "hero" | "introduction" | "statement" | "services" | "selectedWork" | "manifesto" | "campaign";
  title: string;
  visible: boolean;
  order: number;
  backgroundColor?: string;
  textColor?: string;
  headingOverride?: string;
  subtitleOverride?: string;
  descriptionOverride?: string;
  imageOverride?: string;
  ctaLabelOverride?: string;
  ctaHrefOverride?: string;
  blocks?: PageBlock[];
}

export interface ServiceItemConfig {
  slug: string;
  number: string;
  category?: string;
  title: string;
  titleId?: string;
  shortDescription: string;
  shortDescriptionId?: string;
  description: string;
  descriptionId?: string;
  image: string;
  videoUrl?: string;
  deliverables?: string[];
  deliverablesId?: string[];
  ctaLabel?: string;
  ctaHref?: string;
  visible: boolean;
  order: number;
}

export interface FooterConfig {
  studioName?: string;
  legalName?: string;
  tagline?: string;
  description?: string;
  customLinks?: { label: string; href: string; external?: boolean }[];
}

export interface StudioMetric {
  num: string;
  label: string;
  sub: string;
}

export interface StudioMember {
  name: string;
  role: string;
  bio?: string;
  photo?: string;
}

export interface StudioConfig {
  heading: string;
  description: string;
  established: string;
  philosophyQuote: string;
  philosophyText: string;
  disciplinesText1: string;
  disciplinesText2: string;
  workspaceImage1: string;
  workspaceImage2: string;
  metrics: StudioMetric[];
  sectors?: string[];
  teamMembers?: StudioMember[];
}

export interface InsightArticleConfig {
  slug: string;
  title: string;
  category: string;
  date: string;
  readTime: string;
  excerpt: string;
  coverImage: string;
  content: string;
  contentHtml?: string;
  status?: "draft" | "published" | "scheduled";
  publishedAt?: string;
  featured?: boolean;
  order?: number;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
}

export interface InsightsConfig {
  headerTitle: string;
  headerDescription: string;
  headerTag: string;
  articles: InsightArticleConfig[];
}

export interface CampaignPostConfig {
  position?: string;
  headline?: string;
  description?: string;
  playAria?: string;
  mediaType?: "video" | "image";
  src?: string;
  poster?: string;
}

export interface CampaignLocaleConfig {
  sectionAria?: string;
  badgeLabel?: string;
  title?: string;
  subtitle?: string;
  tagPill?: string;
  handle?: string;
  postLeft?: CampaignPostConfig;
  postMiddle?: CampaignPostConfig;
  postRight?: CampaignPostConfig;
}

export interface CampaignConfig {
  en?: CampaignLocaleConfig;
  id?: CampaignLocaleConfig;
}

export interface HomepageConfig {
  mode?: "random" | "fixed";
  sections?: HomepageSectionItem[];
}

export interface SiteSettings {
  typography: TypographyConfig;
  appearance?: AppearanceConfig;
  general?: GeneralInfoConfig;
  socialLinks?: SocialLinkItem[];
  externalLinks?: ExternalLinkItem[];
  banners: {
    heroSlides: BannerSlide[];
    statementBanner: StatementBannerConfig;
    pageBanners: PageBannersConfig;
  };
  serviceImages: Record<string, string>;
  servicesCatalog?: ServiceItemConfig[];
  contacts: ContactsConfig;
  studio: StudioConfig;
  insights: InsightsConfig;
  footer?: FooterConfig;
  pageBlocks?: Record<string, PageBlock[]>;
  homepage?: HomepageConfig;
  campaign?: CampaignConfig;
  updatedAt?: string;
}

export interface TypefaceOption {
  id: string;
  name: string;
  fontFamily: string;
  category: "sans-serif" | "display" | "serif";
  googleFontFamily?: string;
  googleFontUrl?: string;
  description: string;
  badge: string;
}

export const AVAILABLE_TYPEFACES: TypefaceOption[] = [
  {
    id: "helvetica",
    name: "Helvetica Neue / Arial",
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    category: "sans-serif",
    description: "Font asli Utero.id — Swiss modernist yang tegas, abadi, dan netral.",
    badge: "Default Studio",
  },
  {
    id: "plus-jakarta-sans",
    name: "Plus Jakarta Sans",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    category: "sans-serif",
    googleFontFamily: "Plus+Jakarta+Sans:wght@400;500;600;700;800;900",
    googleFontUrl: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap",
    description: "Geometric grotesque modern karya desainer Indonesia — segar, dinamis, dan sangat tajam.",
    badge: "Indonesian Modern",
  },
  {
    id: "inter",
    name: "Inter",
    fontFamily: "'Inter', sans-serif",
    category: "sans-serif",
    googleFontFamily: "Inter:wght@400;500;600;700;800;900",
    googleFontUrl: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap",
    description: "Standar industri global untuk antarmuka digital dan keterbacaan mikro tinggi.",
    badge: "High Legibility",
  },
  {
    id: "syne",
    name: "Syne",
    fontFamily: "'Syne', sans-serif",
    category: "display",
    googleFontFamily: "Syne:wght@500;700;800",
    googleFontUrl: "https://fonts.googleapis.com/css2?family=Syne:wght@500;700;800&display=swap",
    description: "Tipografi avant-garde Prancis yang eksentrik, berani, dan artistik untuk studio desain.",
    badge: "Creative Brutalist",
  },
  {
    id: "space-grotesk",
    name: "Space Grotesk",
    fontFamily: "'Space Grotesk', sans-serif",
    category: "display",
    googleFontFamily: "Space+Grotesk:wght@400;500;600;700",
    googleFontUrl: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap",
    description: "Proporsi brutalist yang terinspirasi teknologi, ruang angkasa, dan arsitektur.",
    badge: "Tech & Architecture",
  },
  {
    id: "outfit",
    name: "Outfit",
    fontFamily: "'Outfit', sans-serif",
    category: "sans-serif",
    googleFontFamily: "Outfit:wght@400;500;600;700;800;900",
    googleFontUrl: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap",
    description: "Karakter geometris bersih dengan sudut halus untuk visual brand kontemporer.",
    badge: "Brand Geometric",
  },
  {
    id: "montserrat",
    name: "Montserrat",
    fontFamily: "'Montserrat', sans-serif",
    category: "sans-serif",
    googleFontFamily: "Montserrat:wght@400;500;600;700;800;900",
    googleFontUrl: "https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap",
    description: "Terinspirasi poster dan plakat tradisional perkotaan, megah dan bervolume.",
    badge: "Urban Monumental",
  },
  {
    id: "oswald",
    name: "Oswald",
    fontFamily: "'Oswald', sans-serif",
    category: "display",
    googleFontFamily: "Oswald:wght@500;600;700",
    googleFontUrl: "https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&display=swap",
    description: "Condensed headline grotesque untuk judul berbobot berat dan gaya koran/poster cetak.",
    badge: "Condensed Impact",
  },
  {
    id: "playfair",
    name: "Playfair Display",
    fontFamily: "'Playfair Display', serif",
    category: "serif",
    googleFontFamily: "Playfair+Display:wght@600;700;900",
    googleFontUrl: "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;900&display=swap",
    description: "Serif berkelas tinggi dengan kontras tajam ala majalah fashion dan editorial seni.",
    badge: "Luxury Editorial",
  },
];

export const defaultAppearance: AppearanceConfig = {
  primaryColor: "#e31e24",
  secondaryColor: "#0a0a0a",
  accentColor: "#c91a1f",
  backgroundColor: "#fafafa",
  surfaceColor: "#ffffff",
  textColor: "#0a0a0a",
  mutedTextColor: "#525252",
  buttonBgColor: "#c91a1f",
  buttonTextColor: "#ffffff",
  borderColor: "#e5e5e5",
  baseFontSize: "16px",
  headingScale: "standard",
  headingWeight: "900",
  bodyLineHeight: "1.65",
  buttonRadius: "0px",
  cardRadius: "0px",
};

export const defaultGeneralInfo: GeneralInfoConfig = {
  companyName: "UTERO.ID",
  legalName: "PT Utero Kreatif Indonesia",
  tagline: "Design As A Solution — Est. 1998",
  logoUrl: "/img/logo-utero.png",
  altLogoUrl: "/img/logo-utero.png",
  faviconUrl: "/favicon.ico",
  businessHours: "Mon – Fri, 09:00 – 17:00 WIB",
  copyrightText: "© Utero Creative Indonesia. All rights reserved.",
  seoDefaultTitle: "Utero Indonesia — Strategic Design & Brand Consultancy",
  seoDefaultDescription:
    "Indonesian creative design studio and brand consultancy based in Malang, delivering strategic brand, packaging, spatial, and digital solutions since 1998.",
};

export const defaultSocialLinks: SocialLinkItem[] = [
  {
    id: "instagram",
    platform: "Instagram",
    label: "Instagram",
    handle: "@uteroindonesia",
    url: "https://www.instagram.com/uteroindonesia/?hl=en",
    icon: "instagram",
    enabled: true,
    order: 1,
    locations: ["footer", "contact"],
  },
  {
    id: "facebook",
    platform: "Facebook",
    label: "Facebook",
    handle: "Utero Advertising Indonesia",
    url: "https://www.facebook.com/uteroadvertisingindonesia/",
    icon: "facebook",
    enabled: true,
    order: 2,
    locations: ["footer", "contact"],
  },
  {
    id: "youtube",
    platform: "YouTube",
    label: "YouTube",
    handle: "@uteroindonesia",
    url: "https://www.youtube.com/@uteroindonesia",
    icon: "youtube",
    enabled: true,
    order: 3,
    locations: ["footer", "contact"],
  },
  {
    id: "linkedin",
    platform: "LinkedIn",
    label: "LinkedIn",
    handle: "Utero Indonesia",
    url: "https://www.linkedin.com/company/utero-indonesia",
    icon: "linkedin",
    enabled: true,
    order: 4,
    locations: ["footer"],
  },
  {
    id: "behance",
    platform: "Behance",
    label: "Behance",
    handle: "UTEROINDONESIA",
    url: "https://www.behance.net/UTEROINDONESIA",
    icon: "behance",
    enabled: true,
    order: 5,
    locations: ["footer"],
  },
];

export const defaultHomepageSections: HomepageSectionItem[] = [
  { id: "hero", kind: "builtin", builtinKey: "hero", title: "Hero Slider", visible: true, order: 1 },
  { id: "introduction", kind: "builtin", builtinKey: "introduction", title: "Studio Introduction & Metrics", visible: true, order: 2 },
  { id: "statement", kind: "builtin", builtinKey: "statement", title: "Studio Statement Banner", visible: true, order: 3 },
  { id: "campaign", kind: "builtin", builtinKey: "campaign", title: "Transition Campaign Spotlight", visible: true, order: 4 },
  { id: "selectedWork", kind: "builtin", builtinKey: "selectedWork", title: "Selected Work Showcase", visible: true, order: 5 },
  { id: "manifesto", kind: "builtin", builtinKey: "manifesto", title: "Studio Manifesto", visible: true, order: 6 },
  { id: "services", kind: "builtin", builtinKey: "services", title: "Services & Disciplines", visible: true, order: 7 },
];

export const defaultSiteSettings: SiteSettings = {
  typography: {
    typeface: "'Helvetica Neue', Arial, sans-serif",
    customFont: "",
  },
  appearance: defaultAppearance,
  general: defaultGeneralInfo,
  socialLinks: defaultSocialLinks,
  externalLinks: [],
  banners: {
    heroSlides: [
      {
        id: 1,
        image: "/img/Creative Print Studio in Action.png",
        alt: "Creative Print Studio in Action",
        title: "DESIGN AS A SOLUTION",
        subtitle: "EST. 1998 — MALANG, INDONESIA",
      },
      {
        id: 2,
        image: "/img/Creative Moodboard in Red and Black.png",
        alt: "Creative Moodboard in Red and Black",
        title: "STRATEGIC BRAND SYSTEMS",
        subtitle: "PHYSICAL EXECUTION & SPATIAL WAYFINDING",
      },
      {
        id: 3,
        image: "/img/Sunlit Creative Studio Workshop.png",
        alt: "Sunlit Creative Studio Workshop",
        title: "ENDURING CRAFT & IMPACT",
        subtitle: "HOLISTIC VISUAL & PHYSICAL ENVIRONMENTS",
      },
    ],
    statementBanner: {
      image: "/img/Collaborative Design Moodboard Workspace.png",
      tag: "STUDIO STATEMENT // 02B",
      quote:
        "“Kami percaya desain bukan sekadar dekorasi, melainkan instrumen strategis yang mengakselerasi pertumbuhan bisnis dan memperjelas identitas kultural.”",
      ctaText: "Pelajari Studio Utero",
      ctaHref: "/studio",
    },
    pageBanners: {
      servicesHeroImage: "/img/Services/brand.png",
      insightsHeroImage: "/img/unnamed.webp",
      studioHeroImage: "/img/unnamed.webp",
      contactHeroImage: "/img/unnamed.webp",
    },
  },
  serviceImages: {
    brand: "/img/Services/brand.png",
    product: "/img/Services/product.png",
    promotion: "/img/Services/promotion.png",
    digital: "/img/Services/digital.png",
    environmental: "/img/Services/environment.png",
    outdoor: "/img/Services/outdoor.png",
  },
  contacts: {
    phone: "+62-819-9990-0900",
    whatsapp: "6281999900900",
    whatsappAdmins: [
      { name: "Admin 1", number: "0819 9990 0900", href: "https://wa.me/6281999900900" },
      { name: "Admin 2", number: "0817 388 616", href: "https://wa.me/62817388616" },
      { name: "Admin 3", number: "0896 2143 9416", href: "https://wa.me/6289621439416" },
      { name: "Admin 4", number: "0851 7964 5737", href: "https://wa.me/6285179645737" },
      { name: "Admin 5", number: "0895 1789 8767", href: "https://wa.me/6289517898767" },
    ],
    email: "marketingutero@gmail.com",
    secondaryEmail: "uterobranding@gmail.com",
    address: "Jl. Bantaran 1 No.25, Tulusrejo, Kec. Lowokwaru, Kota Malang, Jawa Timur 65141",
    city: "Malang",
    region: "East Java",
    country: "Indonesia",
    googleMapsUrl: "https://maps.google.com/?q=Jl.+Bantaran+1+No.25,+Tulusrejo,+Lowokwaru,+Malang",
    businessHours: "Mon – Fri, 09:00 – 17:00 WIB",
    instagram: "https://www.instagram.com/uteroindonesia/?hl=en",
    facebook: "https://www.facebook.com/uteroadvertisingindonesia/",
    youtube: "https://www.youtube.com/@uteroindonesia",
    linkedin: "https://www.linkedin.com/company/utero-indonesia",
    behance: "https://www.behance.net/UTEROINDONESIA",
  },
  studio: {
    heading: "STUDIO",
    description: "An Indonesian creative design studio and brand consultancy based in Malang, delivering strategic brand, packaging, spatial, and digital solutions since 1998.",
    established: "EST. 1998",
    philosophyQuote: "“IDE TANPA REALISASI ADALAH ILUSI.”",
    philosophyText: "Desain sejati tidak berhenti di layar monitor atau lembar presentasi. Keberhasilan sebuah identitas dibuktikan saat ia diimplementasikan di dunia nyata: pada material cetak presisi, kemasan fungsional di rak ritel, hingga sistem wayfinding yang memandu ribuan manusia setiap hari.",
    disciplinesText1: "Sejak 1998, Utero telah berevolusi dari studio periklanan independen menjadi firma konsultan desain multidisiplin dengan workshop fabrikasi dan fasilitas produksi internal di Malang, Jawa Timur.",
    disciplinesText2: "Pendekatan hibrida ini memastikan setiap gagasan konseptual memiliki kelayakan produksi mutlak tanpa kompromi kualitas estetika.",
    workspaceImage1: "/img/studio.png",
    workspaceImage2: "/img/stodio.png",
    metrics: [
      { num: "25+", label: "TAHUN PENGALAMAN", sub: "Solusi desain berkelanjutan sejak 1998" },
      { num: "06", label: "DISIPLIN UTAMA", sub: "Identitas, Kemasan, Spasial, Kampanye, Digital, Outdoor" },
      { num: "500+", label: "PROYEK SELESAI", sub: "Brand nasional, UMKM, korporasi & institusi" },
      { num: "Malang", label: "KANTOR PUSAT", sub: "Studio kreatif & workshop terintegrasi" },
    ],
  },
  insights: {
    headerTitle: "Insights",
    headerDescription: "Critical perspectives, case reflections, and design philosophies on branding, spatial environments, and physical realization.",
    headerTag: "04 / PUBLICATIONS & PERSPECTIVES",
    articles: [
      {
        slug: "power-of-identity-in-digital-noise",
        title: "The Power of Identity in the Age of Digital Noise",
        category: "Design Strategy",
        date: "March 2024",
        readTime: "4 min read",
        excerpt: "Why surface-level trends fail and how enduring identity systems create long-term enterprise equity in fragmented digital landscapes.",
        coverImage: "/img/remote/insight-identity.jpg",
        content: "Design is not cosmetic dressing; it is the visual architecture of purpose. In a crowded marketplace where attention spans are measured in milliseconds, clarity and distinctiveness become an organization's most valuable strategic assets.",
      },
      {
        slug: "environmental-graphics-and-spatial-experience",
        title: "Environmental Graphics: Bridging Physical Space and Brand Emotion",
        category: "Signage & Spaces",
        date: "January 2024",
        readTime: "5 min read",
        excerpt: "Examining the psychological impact of wayfinding, architectural typography, and human navigation in massive public creative centers.",
        coverImage: "/img/remote/space.jpg",
        content: "When visitors step into a physical facility, every sign, typography choice, and spatial junction tells a story. Environmental design transforms inert architecture into an active dialogue with human beings.",
      },
      {
        slug: "packaging-as-the-first-physical-handshake",
        title: "Packaging as the First Physical Handshake",
        category: "Packaging Design",
        date: "November 2023",
        readTime: "3 min read",
        excerpt: "Engineering tactile packaging systems that balance consumer desirability, logistical efficiency, and sustainable material choices.",
        coverImage: "/img/remote/product.jpg",
        content: "Before a customer tastes a product or experiences its utility, their hands touch the container. The weight, texture, and opening ritual of packaging define perceived value instantly.",
      },
      {
        slug: "ide-tanpa-realisasi-execution-philosophy",
        title: "Ide Tanpa Realisasi: The Philosophy of Rigorous Execution",
        category: "Studio Culture",
        date: "August 2023",
        readTime: "6 min read",
        excerpt: "Why 25+ years in Indonesian creative industries taught us that strategy without ruthless craft execution is purely theoretical.",
        coverImage: "/img/remote/insight-philosophy.jpg",
        content: "Great ideas are common; the discipline to resolve millimeter tolerances, print calibrations, and scalable identity guidelines across hundreds of applications is what separates real impact from wishful thinking.",
      },
    ],
  },
  homepage: {
    mode: "random",
    sections: defaultHomepageSections,
  },
  footer: {
    studioName: "RUMAH MERAH OXYZ",
    legalName: "PT UTERO KREATIF INDONESIA",
    tagline: "Design As A Solution — Est. 1998",
    description: "",
    customLinks: [],
  },
  pageBlocks: {},
};

/**
 * Deep-merge partial site settings over a base SiteSettings object so partial
 * backend rows never clobber nested defaults.
 */
export function mergeSiteSettings(
  base: SiteSettings,
  incoming?: Partial<SiteSettings> | Record<string, any> | null,
): SiteSettings {
  if (!incoming || typeof incoming !== "object") return base;
  const inc = incoming as Partial<SiteSettings>;
  return {
    ...base,
    ...inc,
    typography: {
      ...base.typography,
      ...(inc.typography || {}),
    },
    appearance: {
      ...defaultAppearance,
      ...(base.appearance || {}),
      ...(inc.appearance || {}),
    },
    general: {
      ...defaultGeneralInfo,
      ...(base.general || {}),
      ...(inc.general || {}),
    },
    socialLinks: Array.isArray(inc.socialLinks)
      ? inc.socialLinks
      : base.socialLinks || defaultSocialLinks,
    externalLinks: Array.isArray(inc.externalLinks)
      ? inc.externalLinks
      : base.externalLinks || [],
    banners: {
      ...base.banners,
      ...(inc.banners || {}),
      heroSlides: Array.isArray(inc.banners?.heroSlides)
        ? inc.banners.heroSlides
        : base.banners.heroSlides,
      statementBanner: {
        ...base.banners.statementBanner,
        ...(inc.banners?.statementBanner || {}),
      },
      pageBanners: {
        ...base.banners.pageBanners,
        ...(inc.banners?.pageBanners || {}),
      },
    },
    serviceImages: {
      ...base.serviceImages,
      ...(inc.serviceImages || {}),
    },
    servicesCatalog: Array.isArray(inc.servicesCatalog)
      ? inc.servicesCatalog
      : base.servicesCatalog,
    contacts: {
      ...base.contacts,
      ...(inc.contacts || {}),
      whatsappAdmins: Array.isArray(inc.contacts?.whatsappAdmins)
        ? inc.contacts.whatsappAdmins
        : base.contacts.whatsappAdmins,
    },
    studio: {
      ...base.studio,
      ...(inc.studio || {}),
      metrics: Array.isArray(inc.studio?.metrics)
        ? inc.studio.metrics
        : base.studio.metrics,
      sectors: Array.isArray(inc.studio?.sectors)
        ? inc.studio.sectors
        : base.studio.sectors,
      teamMembers: Array.isArray(inc.studio?.teamMembers)
        ? inc.studio.teamMembers
        : base.studio.teamMembers,
    },
    insights: {
      ...base.insights,
      ...(inc.insights || {}),
      articles: Array.isArray(inc.insights?.articles)
        ? inc.insights.articles
        : base.insights.articles,
    },
    footer: {
      ...(base.footer || {}),
      ...(inc.footer || {}),
      customLinks: Array.isArray(inc.footer?.customLinks)
        ? inc.footer.customLinks
        : base.footer?.customLinks,
    },
    pageBlocks: {
      ...(base.pageBlocks || {}),
      ...(inc.pageBlocks || {}),
    },
    homepage: {
      ...(base.homepage || { mode: "random" }),
      ...(inc.homepage || {}),
      sections: Array.isArray(inc.homepage?.sections)
        ? inc.homepage.sections
        : base.homepage?.sections || defaultHomepageSections,
    },
    campaign: inc.campaign
      ? {
          ...(base.campaign || {}),
          ...inc.campaign,
          en: { ...(base.campaign?.en || {}), ...(inc.campaign.en || {}) },
          id: { ...(base.campaign?.id || {}), ...(inc.campaign.id || {}) },
        }
      : base.campaign,
  };
}
