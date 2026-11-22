"use client";

import { ChevronRight, ClipboardList } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import styles from "./floating-contact.module.css";

/** Cheapest plan, matching the "từ 195K" ad copy. */
const DEFAULT_SIGNUP_PLAN = "NETVT1";

/**
 * Opens the signup form of the default plan card. Plan cards render in both
 * mobile and desktop trees, so pick the visible one; if none is on the page,
 * fall back to scrolling the plans into view.
 */
function openDefaultSignup() {
  const buttons = document.querySelectorAll<HTMLButtonElement>(
    `[data-plan-signup="${DEFAULT_SIGNUP_PLAN}"]`,
  );
  const visible = [...buttons].find((button) => button.getClientRects().length);
  if (visible) {
    visible.click();
    return;
  }
  document
    .querySelector(".internet-card")
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
}

// A single floating action keeps the signup form as the primary conversion.
// The hotline stays in the footer; it is deliberately not a floating button
// so a tel: tap is never mistaken for a registration.
export function FloatingContact() {
  return (
    <nav aria-label="Đăng ký lắp đặt" className={styles.floating}>
      <button
        type="button"
        className={styles.signup}
        onClick={() => {
          trackEvent("floating_signup_click", {
            page_path: window.location.pathname,
          });
          openDefaultSignup();
        }}
      >
        <ClipboardList
          className={styles.icon}
          size={28}
          strokeWidth={2.5}
          aria-hidden="true"
        />
        <span className={styles.label}>Lắp đặt mới</span>
        <ChevronRight size={18} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </nav>
  );
}
