import { api } from "@nl-convex/_generated/api";
import { load } from "@nl/lib/server";

// /wiki/pictures/<name>: a drawing or flow diagram, kept as SVG in Convex.
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const res = await load(api.wiki.picture, { name: (await params).name });
  if (!res.ok) return new Response("Unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!res.data) return new Response("Not found", { status: 404 });
  return new Response(res.data, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      // opened on its own, a drawing may style itself and nothing else
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
