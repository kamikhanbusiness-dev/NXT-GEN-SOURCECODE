import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";

/** Built in the CMS (Website → Pages → Services). */
export const generateMetadata = () => pageMetadata("services");

export default function ServicesPage() {
  return <CmsPage slug="services" />;
}
