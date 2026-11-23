"use client";

import {
  ChevronRight,
  ClipboardList,
  MessageCircle,
  Phone,
  X,
} from "lucide-react";
import { useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { siteConfig } from "@/lib/site-config";
import { ButtonLink } from "@/components/ui/button-link";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
} from "@/components/ui/sheet";
import { CollectionDialogButton } from "@/features/collections/collection-controls";
import { InternetQuickLeadForm } from "@/features/collections/internet/quick-lead-form";
import styles from "./floating-contact.module.css";

const phone = siteConfig.phoneNumber;
const zalo = process.env.NEXT_PUBLIC_ZALO_URL?.trim() || "";

function trackPhone() {
  trackEvent("contact_phone_click", { page_path: window.location.pathname });
}
function trackZalo() {
  trackEvent("contact_zalo_click", { page_path: window.location.pathname });
}

/** "Nhận tư vấn" popup holding the two-field quick form. */
function QuickLeadSheet() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <button
        type="button"
        className={styles.barSignup}
        onClick={() => {
          trackEvent("floating_signup_click", {
            page_path: window.location.pathname,
          });
          setOpen(true);
        }}
      >
        <ClipboardList size={20} strokeWidth={2.5} aria-hidden="true" />
        Nhận tư vấn
      </button>
      <SheetPortal>
        <SheetOverlay />
        <SheetContent
          mobileSide="bottom"
          onEscapeKeyDown={(event) => {
            // Escape closes an open plan list first, not the whole sheet.
            if (
              document.querySelector(
                "[data-collection-select-popover]:popover-open",
              )
            )
              event.preventDefault();
          }}
          className="gap-0 border-none bg-white px-5 pt-3 pb-6"
        >
          <div
            aria-hidden="true"
            className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D9D9D9]"
          />
          <SheetTitle className="font-sarabun text-text-dark pr-10 text-xl leading-tight font-semibold">
            Nhận tư vấn lắp đặt
          </SheetTitle>
          <SheetDescription className="mt-1 mb-4 text-sm leading-5 text-[#5C5C5C]">
            Để lại số điện thoại, chúng tôi gọi lại tư vấn gói phù hợp.
          </SheetDescription>
          <InternetQuickLeadForm inSheet onSuccess={() => setOpen(false)} />
          <SheetClose
            aria-label="Đóng"
            className="absolute top-4 right-4 rounded-full p-1 text-[#6B6B6B]"
          >
            <X size={22} aria-hidden="true" />
          </SheetClose>
        </SheetContent>
      </SheetPortal>
    </Sheet>
  );
}

// Phones (94% of ad clicks) get a fixed bottom bar: call on the left, the
// quick form as the large primary action in the middle, Zalo on the right.
// Desktop keeps the floating "Lắp đặt mới" pill plus a small call icon.
export function FloatingContact() {
  return (
    <>
      <nav aria-label="Liên hệ nhanh" className={styles.bar}>
        {phone ? (
          <a
            href={siteConfig.phoneHref}
            className={styles.barCall}
            onClick={trackPhone}
          >
            <Phone size={20} strokeWidth={2.5} aria-hidden="true" />
            Gọi
          </a>
        ) : (
          <span />
        )}
        <QuickLeadSheet />
        {zalo ? (
          <a
            href={zalo}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.barZalo}
            onClick={trackZalo}
          >
            <MessageCircle size={20} strokeWidth={2.5} aria-hidden="true" />
            Zalo
          </a>
        ) : (
          <span />
        )}
      </nav>
      {/* Keeps the end of the page reachable above the fixed bar on phones. */}
      <div aria-hidden="true" className={styles.barSpacer} />

      <nav aria-label="Đăng ký lắp đặt" className={styles.floating}>
        {phone && (
          <ButtonLink
            variant="unstyled"
            size="unstyled"
            href={siteConfig.phoneHref}
            className={styles.call}
            aria-label={`Gọi ${phone}`}
            title={`Gọi ${phone}`}
            onClick={trackPhone}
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
    </>
  );
}
