import { WikiBook } from "@wiki/book";
import { bookBySlug, BOOKS } from "@wiki/books";
import { html } from "@wiki/document";

export const dynamic = "force-static";
// any other address is a 404
export const dynamicParams = false;
export const generateStaticParams = () => BOOKS.map((b) => ({ book: b.slug }));

export async function GET(_: Request, { params }: { params: Promise<{ book: string }> }) {
  const book = bookBySlug((await params).book);
  return book ? html(<WikiBook book={book} />) : new Response("Not found", { status: 404 });
}
