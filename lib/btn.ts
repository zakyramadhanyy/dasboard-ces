import type { ClassValue } from "clsx";
import { cn } from "./utils";
import { buttonVariants } from "@/components/ui/button";

/** Gaya tombol shadcn untuk <button> biasa. Kata kunci: primary, ghost, danger, small, big, wide. */
export function btn(look = "") {
  const has = (k: string) => look.split(" ").includes(k);
  const extra: ClassValue[] = [
    "cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed aria-pressed:border-primary/50 aria-pressed:text-primary",
    has("small") ? "h-9" : has("big") ? "h-11 px-5" : "h-10 px-4",
    has("wide") && "w-full",
    has("danger") && "text-destructive hover:text-destructive",
  ];
  return cn(buttonVariants({ variant: has("primary") ? "default" : has("ghost") ? "ghost" : "outline" }), extra);
}
