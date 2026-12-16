import type { Metadata, Viewport } from "next";
import "./globals.css";
import JsonLd from "@/components/JsonLd";
import AnalyticsScripts from "@/components/AnalyticsScripts";
import { LanguageProvider } from "@/lib/LanguageContext";
import { SiteSettingsProvider } from "@/components/SiteSettingsProvider";
import SiteShell from "@/components/SiteShell";
import ServerFontLoader from "@/components/ServerFontLoader";
import { getResolvedSiteSettings } from "@/lib/siteSettingsServer";

const siteStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://utero.id/#organization",
      name: "PT. Utero Kreatif Indonesia",
      alternateName: ["Utero.id", "UTERO.ID", "Utero Indonesia"],
      url: "https://utero.id",
      logo: "https://utero.id/icon.svg",
      foundingDate: "1998",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Jl. Bantaran 1 No.25, Tulusrejo, Kec. Lowokwaru",
        addressLocality: "Malang",
        addressRegion: "Jawa Timur",
        postalCode: "65141",
        addressCountry: "ID",
      },
      contactPoint: [
        {
          "@type": "ContactPoint",
          telephone: "+62-819-9990-0900",
          contactType: "customer service",
          email: "marketingutero@gmail.com",
          availableLanguage: ["Indonesian", "English"],
        },
      ],
      sameAs: [
        "https://www.instagram.com/uteroindonesia/?hl=en",
        "https://www.facebook.com/uteroadvertisingindonesia/",
        "https://www.youtube.com/@uteroindonesia",
      ],
    },
    {
      "@type": "WebSite",
      "@id": "https://utero.id/#website",
      name: "Utero.id",
      alternateName: "PT. Utero Kreatif Indonesia",
      url: "https://utero.id",
      description:
        "Utero is an Indonesian brand consultancy and multidisciplinary creative design studio based in Malang, delivering brand, product, digital, spatial, and environmental design solutions since 1998.",
      publisher: {
        "@id": "https://utero.id/#organization",
      },
    },
  ],
};

const gtmId = process.env.NEXT_PUBLIC_GTM_ID;
const gaId = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID;
const verification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL("https://utero.id"),
  ...(verification ? { verification: { google: verification } } : {}),
  title: {
    default: "UTERO.ID — Design as a Solution",
    template: "%s | Utero.id",
  },
  description:
    "Utero is an Indonesian brand consultancy and multidisciplinary creative design studio based in Malang, delivering brand, product, digital, spatial, and environmental design solutions since 1998.",
  keywords: [
    "design company",
    "brand consultant",
    "branding agency",
    "product design",
    "graphic design",
    "environmental graphics",
    "wayfinding",
    "Indonesia",
    "Malang",
    "Utero",
  ],
  authors: [{ name: "Utero Indonesia", url: "https://utero.id" }],
  creator: "Utero Indonesia",
  publisher: "Utero Indonesia",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/img/logo-utero.png", sizes: "any", type: "image/png" },
    ],
    apple: [{ url: "/img/logo-utero.png", sizes: "any", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "https://utero.id",
    siteName: "Utero.id",
    title: "UTERO.ID — Design as a Solution",
    description:
      "Utero is an Indonesian brand consultancy and multidisciplinary creative design studio based in Malang, delivering brand, product, digital, spatial, and environmental design solutions since 1998.",
    images: [
      {
        url: "/img/unnamed.webp",
        width: 1280,
        height: 720,
        alt: "UTERO.ID — Design as a Solution",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UTERO.ID — Design as a Solution",
    description:
      "Utero is an Indonesian brand consultancy and multidisciplinary creative design studio based in Malang, delivering brand, product, digital, spatial, and environmental design solutions since 1998.",
    images: ["/img/unnamed.webp"],
  },
};

export const viewport: Viewport = {
  themeColor: "#e31e24",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialSettings = await getResolvedSiteSettings();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ServerFontLoader />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <AnalyticsScripts gaId={gaId} gtmId={gtmId} />
        <JsonLd data={siteStructuredData} />
        <SiteSettingsProvider initialSettings={initialSettings}>
          <LanguageProvider>
            <SiteShell>{children}</SiteShell>
          </LanguageProvider>
        </SiteSettingsProvider>
      </body>
    </html>
  );
}
