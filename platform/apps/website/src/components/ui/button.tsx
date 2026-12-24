import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// shadcn/ui Button in NXTGEN's colours: a pill with a crisp inner highlight, semibold sentence-case label and a
// one-pixel lift. Red is the one main action; secondary (outline) and dark are quieter so a row always has a first choice.
const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-semibold tracking-[-0.011em] whitespace-nowrap transition-[translate,scale,background-color,color,box-shadow] duration-200 outline-none select-none hover:-translate-y-px focus-visible:ring-4 focus-visible:ring-ring/50 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "btn-shine bg-gradient-to-b from-accent-600 to-accent-700 text-white shadow-btn hover:from-accent-700 hover:to-accent-700",
        secondary: "bg-white text-navy-900 shadow-xs ring-1 ring-navy-900/12 ring-inset hover:bg-slate-50 hover:ring-navy-900/20",
        dark: "bg-navy-900 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_8px_18px_-10px_rgb(28_32_51/0.7)] hover:bg-navy-800",
        outline: "bg-transparent text-navy-900 ring-1 ring-navy-900/15 ring-inset hover:bg-navy-900/[0.04]",
        white: "bg-white text-navy-900 shadow-soft hover:bg-slate-50",
        ghostLight: "text-white ring-1 ring-white/30 ring-inset hover:bg-white/10 hover:ring-white/60",
        ghost: "text-navy-900 hover:translate-y-0 hover:bg-navy-900/[0.05]",
        link: "text-brand-700 underline-offset-4 hover:translate-y-0 hover:underline",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
      },
      size: {
        default: "h-11 px-5 text-[0.9375rem]",
        sm: "h-9 px-4 text-sm",
        lg: "h-12 px-6 text-base sm:h-[3.25rem] sm:px-7",
        icon: "size-11 p-0",
        "icon-sm": "size-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
