"use client";

import { ChevronRight, ClipboardList, Phone } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { siteConfig } from "@/lib/site-config";
import { ButtonLink } from "@/components/ui/button-link";
import { CollectionDialogButton } from "@/features/collections/collection-controls";
import styles from "./floating-contact.module.css";

const phone = siteConfig.phoneNumber;

// The signup form is the primary action: "Lắp đặt mới" opens it without a
// pre-selected plan (staff recommend one on the call back). Calling stays
// available as a small, clearly labelled secondary icon so a tel: tap is never
// mistaken for a registration.
export function FloatingContact() {
  return (
    <nav aria-label="Đăng ký lắp đặt" className={styles.floating}>
      {phone && (
        <ButtonLink
          variant="unstyled"
          size="unstyled"
          href={siteConfig.phoneHref}
          className={styles.call}
          aria-label={`Gọi ${phone}`}
          title={`Gọi ${phone}`}
          onClick={() =>
            trackEvent("contact_phone_click", {
              page_path: window.location.pathname,
            })
          }
        >
          <Phone size={22} strokeWidth={2.5} aria-hidden="true" />
        </ButtonLink>
      )}
      <CollectionDialogButton
        type="button"
        dialogLabel="Lắp đặt mới"
        pagePath="/internet"
        className={styles.signup}
        onClick={() =>
          trackEvent("floating_signup_click", {
            page_path: window.location.pathname,
          })
        }
      >
        <ClipboardList
          className={styles.icon}
          size={28}
          strokeWidth={2.5}
          aria-hidden="true"
        />
        <span className={styles.label}>Lắp đặt mới</span>
        <ChevronRight size={18} strokeWidth={2.5} aria-hidden="true" />
      </CollectionDialogButton>
    </nav>
  );
}
