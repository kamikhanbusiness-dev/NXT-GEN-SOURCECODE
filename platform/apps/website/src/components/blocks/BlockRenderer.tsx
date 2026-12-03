import { Fragment } from "react";
import type { Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { HeroBlock, PageHeroBlock } from "./HeroBlocks";
import {
  BrandsBlock,
  CtaBlock,
  FeaturesBlock,
  ProcessBlock,
  QuickQuizBlock,
  RichTextBlock,
  SplitBlock,
  TeamBlock,
} from "./ContentBlocks";
import { ProjectsBlock } from "./ProjectsBlock";
import { AreasBlock, ContactBlock, FaqBlock, PostsBlock, ReviewsBlock, ServiceDetailsBlock, ServicesBlock, StatsBlock } from "./DataBlocks";

/** Renders one block. The switch is exhaustive: adding a block type without a component fails the build. */
function renderBlock(block: Block, site: SiteView, next?: Block) {
  switch (block.type) {
    case "hero":
      return <HeroBlock block={block} site={site} />;
    case "page_hero":
      return <PageHeroBlock block={block} />;
    case "split":
      return <SplitBlock block={block} site={site} />;
    case "quick_quiz":
      return <QuickQuizBlock block={block} />;
    case "features":
      return <FeaturesBlock block={block} />;
    case "process":
      return <ProcessBlock block={block} />;
    case "stats":
      return <StatsBlock block={block} />;
    case "services":
      return <ServicesBlock block={block} />;
    case "service_details":
      return <ServiceDetailsBlock block={block} />;
    case "reviews":
      return <ReviewsBlock block={block} site={site} />;
    case "faq":
      return <FaqBlock block={block} site={site} />;
    case "brands":
      return <BrandsBlock block={block} />;
    case "team":
      return <TeamBlock block={block} brands={next?.type === "brands" ? next : undefined} />;
    case "cta":
      return <CtaBlock block={block} site={site} />;
    case "rich_text":
      return <RichTextBlock block={block} />;
    case "areas":
      return <AreasBlock block={block} />;
    case "contact":
      return <ContactBlock block={block} site={site} />;
    case "posts":
      return <PostsBlock block={block} />;
    case "projects":
      return <ProjectsBlock block={block} site={site} />;
    default: {
      const never: never = block;
      return never;
    }
  }
}

export function BlockRenderer({ blocks, site }: { blocks: Block[]; site: SiteView }) {
  const visible = blocks.filter((b) => !b.hidden);
  return (
    <>
      {visible.map((block, i) => {
        // A brands strip placed straight after the team grid is drawn inside the team section.
        if (block.type === "brands" && visible[i - 1]?.type === "team") return null;
        return <Fragment key={block.id}>{renderBlock(block, site, visible[i + 1])}</Fragment>;
      })}
    </>
  );
}
