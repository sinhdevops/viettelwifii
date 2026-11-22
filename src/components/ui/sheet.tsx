"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { cn } from "@/lib/utils";
import styles from "./sheet.module.css";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetPortal = DialogPrimitive.Portal;
export const SheetClose = DialogPrimitive.Close;
export const SheetTitle = DialogPrimitive.Title;
export const SheetDescription = DialogPrimitive.Description;

export function SheetOverlay({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      className={cn(styles.overlay, className)}
      {...props}
    />
  );
}

/**
 * Mobile browsers (iOS Safari in particular) draw the on-screen keyboard over
 * fixed elements instead of shrinking the layout viewport. Track the visual
 * viewport so a bottom sheet sits above the keyboard and fits the visible area.
 */
function useKeyboardAwareSheet(enabled: boolean) {
  // Callback ref + state so the effect re-runs once the node exists.
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport || !element) return;
    const update = () => {
      const keyboard = Math.max(
        0,
        Math.round(window.innerHeight - viewport.height - viewport.offsetTop),
      );
      element.style.setProperty("--sheet-keyboard", `${keyboard}px`);
      element.style.setProperty(
        "--sheet-viewport",
        `${Math.round(viewport.height)}px`,
      );
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [enabled, element]);
  return setElement;
}

type ContentRef = ComponentProps<typeof DialogPrimitive.Content>["ref"];

function assignRef(ref: ContentRef, node: HTMLDivElement | null) {
  if (typeof ref === "function") return ref(node);
  if (ref) ref.current = node;
}

export function SheetContent({
  className,
  mobileSide = "bottom",
  ref,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  mobileSide?: "bottom" | "center";
}) {
  const setNode = useKeyboardAwareSheet(mobileSide === "bottom");
  // Radix's Portal/Presence passes its own ref (used for exit animations);
  // compose it with ours instead of letting either override the other.
  const composedRef = useCallback(
    (node: HTMLDivElement | null) => {
      setNode(node);
      return assignRef(ref, node);
    },
    [ref, setNode],
  );
  return (
    <DialogPrimitive.Content
      {...props}
      ref={composedRef}
      className={cn(
        styles.content,
        mobileSide === "bottom" ? styles.bottom : styles.center,
        className,
      )}
    />
  );
}
