import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// shadcn/ui Button, restyled as NXTGEN's pills with a small lift on hover. Red is the one main action;
// secondary and dark are quieter so a row of buttons always has a clear first choice.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-bold tracking-[-0.005em] whitespace-nowrap transition-[translate,scale,background-color,color,box-shadow] duration-200 outline-none select-none hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-ring/60 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-cta hover:bg-accent-700",
        secondary: "bg-white text-navy-900 shadow-soft ring-1 ring-navy-900/12 ring-inset hover:text-brand-700 hover:ring-brand-600/50",
        dark: "bg-navy-900 text-white shadow-soft hover:bg-navy-800",
        outline: "border-2 border-secondary bg-transparent text-brand-700 hover:bg-accent",
        white: "bg-white text-navy-900 shadow-lg hover:bg-accent",
        ghostLight: "border-2 border-white/50 text-white hover:border-white hover:bg-white/10",
        ghost: "normal-case hover:translate-y-0 hover:bg-muted",
        link: "normal-case text-secondary underline-offset-4 hover:translate-y-0 hover:underline",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
      },
      size: {
        default: "min-h-12 px-7 text-base",
        sm: "min-h-10 px-5 text-sm",
        lg: "min-h-14 min-w-56 px-8 text-lg",
        icon: "size-12 p-0",
        "icon-sm": "size-10 p-0",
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
