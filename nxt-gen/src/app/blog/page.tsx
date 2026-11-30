import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";

/** Built in the CMS (Website → Pages → Blog). */
export const generateMetadata = () => pageMetadata("blog");

export default function BlogPage() {
  return <CmsPage slug="blog" />;
}
