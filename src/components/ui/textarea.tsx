import * as React from "react";
import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn("min-h-32 w-full resize-y border-b border-line bg-transparent py-3 text-base outline-none placeholder:text-on-brand/60 focus:border-signal", className)} {...props} />;
}

