// The wiki lives in extensions/wiki; this file only mounts it here.
export { default, generateMetadata } from "@wiki/book";

export const revalidate = 60;
// Pages are built on their first visit, then kept and refreshed.
export const generateStaticParams = () => [];
