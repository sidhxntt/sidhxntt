import { allPages } from "@wiki/data";
import { html } from "@wiki/document";
import { WikiPage } from "@wiki/page";

export const dynamic = "force-static";
// any other address is a 404
export const dynamicParams = false;
export const generateStaticParams = () => allPages().map((p) => ({ book: p.book, slug: p.slug }));

export async function GET(_: Request, { params }: { params: Promise<{ book: string; slug: string }> }) {
  const { book, slug } = await params;
  const page = allPages().find((p) => p.book === book && p.slug === slug);
  return page ? html(<WikiPage page={page} />) : new Response("Not found", { status: 404 });
}
