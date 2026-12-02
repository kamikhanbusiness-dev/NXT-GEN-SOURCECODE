import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";

/** Built in the CMS (Website → Pages → Home). */
export const generateMetadata = () => pageMetadata("home");

export default function HomePage() {
  return <CmsPage slug="home" />;
}
