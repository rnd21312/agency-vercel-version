import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-[background,color,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal disabled:pointer-events-none disabled:opacity-50 active:scale-[.98]", {
  variants: {
    variant: {
      default: "bg-ink text-canvas hover:bg-accent hover:text-on-accent",
      outline: "border border-line bg-transparent hover:bg-ink hover:text-canvas dark:hover:bg-canvas dark:hover:text-ink",
      ghost: "hover:bg-ink/5 dark:hover:bg-white/10",
      // The accent is light purple in dark mode, so white text on it fails
      // contrast. `--on-accent` flips with the theme.
      signal: "bg-accent text-on-accent hover:bg-accent-hover",
    },
    size: { default: "h-11 px-5", sm: "h-9 px-4 text-xs", lg: "h-14 px-7 text-base", icon: "size-10" },
  },
  defaultVariants: { variant: "default", size: "default" },
});

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> { asChild?: boolean }

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

