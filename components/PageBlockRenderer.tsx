"use client";

import React from "react";
import Link from "next/link";
import type { PageBlock } from "@/lib/siteSettings";
import { useSiteSettings } from "./SiteSettingsProvider";

function getMaxWidth(width?: PageBlock["width"]): string {
  switch (width) {
    case "narrow":
      return "760px";
    case "wide":
      return "1400px";
    case "full":
      return "100%";
    default:
      return "1140px";
  }
}

export default function PageBlockRenderer({
  blocks,
  sectionBg,
  sectionText,
}: {
  blocks: PageBlock[];
  sectionBg?: string;
  sectionText?: string;
}) {
  const { settings } = useSiteSettings();
  const visibleBlocks = [...(blocks || [])]
    .filter((b) => b.visible !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  if (visibleBlocks.length === 0) return null;

  return (
    <section
      style={{
        backgroundColor: sectionBg || "#ffffff",
        color: sectionText || "#0a0a0a",
        padding: "clamp(3rem, 6vw, 5.5rem) clamp(1.25rem, 4vw, 3.5rem)",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
        {visibleBlocks.map((block) => {
          const wrapStyle: React.CSSProperties = {
            maxWidth: getMaxWidth(block.width),
            width: "100%",
            margin: "0 auto",
            textAlign: block.align || "left",
            backgroundColor: block.backgroundColor || "transparent",
            color: block.textColor || "inherit",
            padding: block.backgroundColor ? "2rem" : undefined,
          };

          switch (block.type) {
            case "heading": {
              const Tag = block.headingLevel || "h2";
              const size =
                Tag === "h1"
                  ? "clamp(2.2rem, 5vw, 4rem)"
                  : Tag === "h2"
                    ? "clamp(1.7rem, 3.5vw, 2.8rem)"
                    : Tag === "h3"
                      ? "clamp(1.3rem, 2.2vw, 1.85rem)"
                      : "1.15rem";
              return (
                <div key={block.id} style={wrapStyle}>
                  <Tag
                    style={{
                      fontFamily: "var(--font-display, 'Helvetica Neue', Arial, sans-serif)",
                      fontSize: size,
                      fontWeight: 900,
                      lineHeight: 1.1,
                      letterSpacing: "-0.02em",
                      margin: 0,
                    }}
                  >
                    {block.heading || ""}
                  </Tag>
                </div>
              );
            }

            case "paragraph":
              return (
                <div key={block.id} style={wrapStyle}>
                  <p style={{ fontSize: "clamp(1rem, 1.3vw, 1.125rem)", lineHeight: 1.7, margin: 0, whiteSpace: "pre-line" }}>
                    {block.text || ""}
                  </p>
                </div>
              );

            case "richText":
              return (
                <div key={block.id} style={wrapStyle}>
                  <div style={{ fontSize: "1.02rem", lineHeight: 1.75, whiteSpace: "pre-line" }}>
                    {block.text || ""}
                  </div>
                </div>
              );

            case "image":
              if (!block.imageUrl) return null;
              return (
                <figure key={block.id} style={{ ...wrapStyle, margin: "0 auto" }}>
                  <img
                    src={block.imageUrl}
                    alt={block.imageAlt || ""}
                    style={{ width: "100%", height: "auto", display: "block", objectFit: "cover" }}
                  />
                  {block.caption && (
                    <figcaption style={{ fontSize: "0.8rem", opacity: 0.7, marginTop: "0.6rem" }}>
                      {block.caption}
                    </figcaption>
                  )}
                </figure>
              );

            case "gallery":
              if (!block.images?.length) return null;
              return (
                <div
                  key={block.id}
                  style={{
                    ...wrapStyle,
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                    gap: "1rem",
                  }}
                >
                  {block.images.map((img, i) => (
                    <figure key={i} style={{ margin: 0 }}>
                      <img src={img.url} alt={img.alt || ""} style={{ width: "100%", height: 260, objectFit: "cover", display: "block" }} />
                      {img.caption && <figcaption style={{ fontSize: "0.78rem", opacity: 0.7, marginTop: 6 }}>{img.caption}</figcaption>}
                    </figure>
                  ))}
                </div>
              );

            case "video":
              if (!block.videoUrl) return null;
              return (
                <div key={block.id} style={wrapStyle}>
                  <video
                    src={block.videoUrl}
                    poster={block.videoPoster}
                    controls
                    playsInline
                    style={{ width: "100%", maxHeight: "75vh", background: "#000", display: "block" }}
                  />
                </div>
              );

            case "button": {
              const href = block.buttonHref || "#";
              const isExternal = href.startsWith("http");
              const variant = block.buttonVariant || "primary";
              const btnStyle: React.CSSProperties = {
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.9rem 1.8rem",
                fontSize: "0.8rem",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                textDecoration: "none",
                borderRadius: "var(--cms-btn-radius, 0px)",
                backgroundColor:
                  variant === "primary"
                    ? "var(--color-red, #e31e24)"
                    : variant === "secondary"
                      ? "#0a0a0a"
                      : "transparent",
                color: variant === "outline" ? "currentColor" : "#ffffff",
                border: variant === "outline" ? "1px solid currentColor" : "none",
              };
              return (
                <div key={block.id} style={wrapStyle}>
                  {isExternal || block.openInNewTab ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" style={btnStyle}>
                      {block.buttonLabel || "Learn More"} ↗
                    </a>
                  ) : (
                    <Link href={href} style={btnStyle}>
                      {block.buttonLabel || "Learn More"} →
                    </Link>
                  )}
                </div>
              );
            }

            case "externalLink":
              return (
                <div key={block.id} style={wrapStyle}>
                  <a
                    href={block.buttonHref || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      fontWeight: 700,
                      color: "var(--color-red, #e31e24)",
                      textDecoration: "underline",
                    }}
                  >
                    {block.buttonLabel || block.buttonHref || "External Link"} ↗
                  </a>
                </div>
              );

            case "cardGrid":
              return (
                <div
                  key={block.id}
                  style={{
                    ...wrapStyle,
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: "1.5rem",
                  }}
                >
                  {(block.cards || []).map((card, i) => (
                    <div key={i} style={{ border: "1px solid rgba(128,128,128,0.2)", padding: "1.25rem" }}>
                      {card.image && (
                        <img src={card.image} alt={card.title} style={{ width: "100%", height: 180, objectFit: "cover", marginBottom: "1rem" }} />
                      )}
                      <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.15rem", fontWeight: 800 }}>{card.title}</h3>
                      <p style={{ margin: "0 0 1rem", fontSize: "0.92rem", opacity: 0.8, lineHeight: 1.6 }}>{card.description}</p>
                      {card.ctaLabel && card.ctaHref && (
                        <a href={card.ctaHref} style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--color-red, #e31e24)" }}>
                          {card.ctaLabel} →
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              );

            case "twoColumn":
            case "threeColumn": {
              const cols = block.columns || [];
              return (
                <div
                  key={block.id}
                  style={{
                    ...wrapStyle,
                    display: "grid",
                    gridTemplateColumns:
                      block.type === "threeColumn"
                        ? "repeat(auto-fit, minmax(240px, 1fr))"
                        : "repeat(auto-fit, minmax(300px, 1fr))",
                    gap: "2rem",
                  }}
                >
                  {cols.map((col, i) => (
                    <div key={i}>
                      {col.imageUrl && (
                        <img src={col.imageUrl} alt={col.heading || ""} style={{ width: "100%", height: 220, objectFit: "cover", marginBottom: "1rem" }} />
                      )}
                      {col.heading && <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.2rem", fontWeight: 800 }}>{col.heading}</h3>}
                      {col.text && <p style={{ margin: 0, lineHeight: 1.7, opacity: 0.85 }}>{col.text}</p>}
                    </div>
                  ))}
                </div>
              );
            }

            case "spacer": {
              const heights = { sm: "1.5rem", md: "3rem", lg: "5rem", xl: "7.5rem" };
              return <div key={block.id} style={{ height: heights[block.spacerHeight || "md"] }} aria-hidden="true" />;
            }

            case "divider":
              return (
                <div key={block.id} style={wrapStyle}>
                  <hr style={{ border: "none", borderTop: "1px solid rgba(128,128,128,0.25)", margin: 0 }} />
                </div>
              );

            case "cta":
              return (
                <div
                  key={block.id}
                  style={{
                    ...wrapStyle,
                    backgroundColor: block.backgroundColor || "var(--color-red, #c91a1f)",
                    color: block.textColor || "#ffffff",
                    padding: "clamp(2rem, 4vw, 3.5rem)",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "1.5rem",
                  }}
                >
                  <div>
                    {block.heading && <h3 style={{ margin: "0 0 0.4rem", fontSize: "clamp(1.4rem, 2.5vw, 2.2rem)", fontWeight: 900 }}>{block.heading}</h3>}
                    {block.text && <p style={{ margin: 0, opacity: 0.9 }}>{block.text}</p>}
                  </div>
                  {block.buttonLabel && block.buttonHref && (
                    <Link
                      href={block.buttonHref}
                      style={{
                        background: "#0a0a0a",
                        color: "#ffffff",
                        padding: "0.9rem 1.8rem",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        textDecoration: "none",
                      }}
                    >
                      {block.buttonLabel} →
                    </Link>
                  )}
                </div>
              );

            case "socialLinks": {
              const links = (settings.socialLinks || []).filter((s) => s.enabled);
              return (
                <div key={block.id} style={{ ...wrapStyle, display: "flex", gap: "1rem", flexWrap: "wrap", justifyContent: block.align === "center" ? "center" : "flex-start" }}>
                  {links.map((s) => (
                    <a
                      key={s.id}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: "0.6rem 1.1rem",
                        border: "1px solid rgba(128,128,128,0.3)",
                        textDecoration: "none",
                        color: "inherit",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                      }}
                    >
                      {s.label} ↗
                    </a>
                  ))}
                </div>
              );
            }

            default:
              return null;
          }
        })}
      </div>
    </section>
  );
}
