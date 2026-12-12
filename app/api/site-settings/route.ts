import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import fs from "fs";
import { mergeSiteSettings } from "@/lib/siteSettings";
import {
  getResolvedSiteSettings,
  readLocalSiteSettings,
  writeLocalSiteSettings,
} from "@/lib/siteSettingsServer";

function getBackendUrl(): string {
  let url = (process.env.PORTFOLIO_API_URL || "").replace(/\/$/, "");
  if (url && url.includes("portfolio-api") && !fs.existsSync("/.dockerenv")) {
    url = url.replace("portfolio-api", "127.0.0.1");
  }
  return url;
}

export async function GET() {
  const settings = await getResolvedSiteSettings();
  return NextResponse.json(settings, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  try {
    const payload = await request.json();

    const cleanUrl = getBackendUrl();
    if (cleanUrl) {
      const upstream = await fetch(`${cleanUrl}/admin/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: request.headers.get("cookie") || "",
          "X-CSRF-Token": request.headers.get("x-csrf-token") || "",
          Origin: process.env.FRONTEND_ORIGIN || "",
        },
        body: JSON.stringify(payload && typeof payload === "object" ? payload : {}),
      });
      if (upstream.ok) {
        for (const p of ["/", "/work", "/services", "/studio", "/insights", "/contact"]) {
          try {
            revalidatePath(p);
          } catch {}
        }
      }
      const text = await upstream.text();
      return new NextResponse(text, {
        status: upstream.status,
        headers: { "Content-Type": upstream.headers.get("content-type") || "application/json" },
      });
    }

    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "Penyimpanan tidak tersedia." }, { status: 503 });
    }

    const current = readLocalSiteSettings();
    const merged = {
      ...mergeSiteSettings(current, payload),
      updatedAt: new Date().toISOString(),
    };

    writeLocalSiteSettings(merged);
    for (const p of ["/", "/work", "/services", "/studio", "/insights", "/contact"]) {
      try {
        revalidatePath(p);
      } catch {}
    }
    return NextResponse.json(merged);
  } catch (err) {
    console.error("[site-settings] Error saving settings:", err);
    return NextResponse.json({ error: "Gagal menyimpan pengaturan website." }, { status: 500 });
  }
}
