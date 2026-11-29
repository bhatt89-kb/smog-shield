import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combines class names conditionally (clsx) and resolves conflicting Tailwind
 * utilities so the last one wins (tailwind-merge).
 *
 * @example
 * cn("px-2 py-1", isActive && "bg-purple-500", "px-4"); // "py-1 bg-purple-500 px-4"
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
