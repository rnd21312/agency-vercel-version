import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn("h-12 w-full border-b border-line bg-transparent px-0 text-base outline-none placeholder:text-ink/45 focus:border-signal dark:placeholder:text-on-brand/60", className)} {...props} />;
}

