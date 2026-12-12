import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

const DEFAULT_REVALIDATE_PATHS = [
  "/",
  "/work",
  "/services",
  "/studio",
  "/insights",
  "/contact",
  "/sitemap.xml",
];

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const session = cookieStore.get("utero_admin_session");
  if (!session?.value) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let paths: string[] = DEFAULT_REVALIDATE_PATHS;
  try {
    const body = await request.json();
    if (Array.isArray(body?.paths) && body.paths.length > 0) {
      paths = body.paths.filter((p: unknown): p is string => typeof p === "string" && p.startsWith("/"));
    }
  } catch {
    // Empty body -> revalidate all default public paths
  }

  for (const p of paths) {
    try {
      revalidatePath(p);
    } catch (err) {
      console.warn(`[revalidate] Failed to revalidate ${p}:`, err);
    }
  }

  // Also revalidate dynamic routes
  try {
    revalidatePath("/work/[slug]", "page");
    revalidatePath("/services/[slug]", "page");
    revalidatePath("/insights/[slug]", "page");
  } catch {
    // Ignore
  }

  return NextResponse.json({ revalidated: true, paths, timestamp: new Date().toISOString() });
}
