import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";

/** Built in the CMS (system page "our-work"); the gallery itself is managed under Website → Our work. */
export const generateMetadata = () => pageMetadata("our-work");

export default function OurWorkPage() {
  return <CmsPage slug="our-work" />;
}
