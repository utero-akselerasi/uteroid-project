import type { Metadata } from "next";
import HeroSection from "@/components/HeroSection";
import IntroductionSection from "@/components/IntroductionSection";
import StatementBanner from "@/components/StatementBanner";
import TransitionCampaignSpotlight from "@/components/TransitionCampaignSpotlight";
import SelectedWorkSection from "@/components/SelectedWorkSection";
import ManifestoSection from "@/components/ManifestoSection";
import ServicesSection from "@/components/ServicesSection";
import PageBlockRenderer from "@/components/PageBlockRenderer";
import { getPortfolioProjects } from "@/lib/portfolioApi";
import { defaultHomepageSections, type HomepageSectionItem } from "@/lib/siteSettings";
import { getResolvedSiteSettings } from "@/lib/siteSettingsServer";

export const metadata: Metadata = {
  title: {
    absolute: "UTERO.ID — Design as a Solution",
  },
  description:
    "Indonesian creative design studio based in Malang since 1998. Crafting enduring brand systems, packaging, interactive digital experiences, and environmental spatial wayfinding.",
  openGraph: {
    type: "website",
    title: "UTERO.ID — Design as a Solution",
    description:
      "Indonesian creative design studio based in Malang since 1998. Crafting enduring brand systems, packaging, interactive digital experiences, and environmental spatial wayfinding.",
    url: "https://utero.id",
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
      "Indonesian creative design studio based in Malang since 1998. Crafting enduring brand systems, packaging, interactive digital experiences, and environmental spatial wayfinding.",
    images: ["/img/unnamed.webp"],
  },
  alternates: {
    canonical: "/",
  },
};

export const dynamic = "force-dynamic";

export default async function Home() {
  const [portfolioProjects, settings] = await Promise.all([
    getPortfolioProjects(),
    getResolvedSiteSettings(),
  ]);

  const campaignOverride = settings.campaign;
  const homepageMode = settings.homepage?.mode === "fixed" ? "fixed" : "random";
  const sections: HomepageSectionItem[] =
    settings.homepage?.sections?.length
      ? [...settings.homepage.sections].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      : defaultHomepageSections;

  return (
    <>
      {sections
        .filter((s) => s.visible !== false)
        .map((section) => {
          if (section.kind === "custom") {
            return (
              <PageBlockRenderer
                key={section.id}
                blocks={section.blocks || []}
                sectionBg={section.backgroundColor}
                sectionText={section.textColor}
              />
            );
          }

          switch (section.builtinKey) {
            case "hero":
              return <HeroSection key={section.id} />;
            case "introduction":
              return <IntroductionSection key={section.id} />;
            case "statement":
              return <StatementBanner key={section.id} />;
            case "campaign":
              return <TransitionCampaignSpotlight key={section.id} config={campaignOverride} />;
            case "selectedWork":
              return (
                <SelectedWorkSection
                  key={section.id}
                  sourceProjects={portfolioProjects}
                  mode={homepageMode}
                />
              );
            case "manifesto":
              return <ManifestoSection key={section.id} />;
            case "services":
              return <ServicesSection key={section.id} />;
            default:
              return null;
          }
        })}
    </>
  );
}
