import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";

/** Built in the CMS (Website → Pages → Areas). */
export const generateMetadata = () => pageMetadata("areas");

export default function AreasPage() {
  return <CmsPage slug="areas" />;
}
