import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";

/** Built in the CMS (Website → Pages → About). */
export const generateMetadata = () => pageMetadata("about");

export default function AboutPage() {
  return <CmsPage slug="about" />;
}
