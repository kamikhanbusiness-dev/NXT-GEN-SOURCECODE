import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";

/** Built in the CMS (Website → Pages → Contact). */
export const generateMetadata = () => pageMetadata("contact");

export default function ContactPage() {
  return <CmsPage slug="contact" />;
}
