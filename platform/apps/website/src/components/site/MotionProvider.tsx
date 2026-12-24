"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Motion (Magic UI / motion-primitives) follows the visitor's "reduce motion" setting: no movement, fades only. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
