"use client";
/* eslint-disable @next/next/no-img-element -- byte-identical captured source banner */

import { Button as AppButton } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type FocusEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import {
  INTERNET_GENERAL_ITEM_ID,
  INTERNET_GENERAL_NOTE,
  leadSchema,
} from "@/lib/lead-schema";
import { trackLeadFormConversion } from "@/lib/gtag";
import { CollectionSelect } from "./collection-select";
import {
  loadSignupWards,
  readSignupSelection,
  signupCities,
  type SignupSelection,
  type SignupWard,
} from "./collection-signup-data";

export type CollectionSignupDialogProps =
  ButtonHTMLAttributes<HTMLButtonElement> & {
    dialogLabel: string;
    pagePath: string;
  };

/** Server privacy version; null when the lookup fails (network, blocker, timeout). */
async function fetchPolicyVersion(): Promise<string | null> {
  try {
    const response = await fetch("/api/leads/config", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const { policyVersion } = (await response.json()) as {
      policyVersion?: unknown;
    };
    return typeof policyVersion === "string" &&
      /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(policyVersion)
      ? policyVersion
      : null;
  } catch {
    return null;
  }
}
// Matches the server default in api/leads/_lib/privacy-config.ts.
const DEFAULT_POLICY_VERSION = "v1";

const input =
  "h-12 w-full rounded-xl border border-[#DADADA] bg-white px-3.5 text-16 text-black transition-colors placeholder:text-[#8A8A8A] focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15";
const action =
  "inline-flex items-center justify-center whitespace-nowrap text-sm font-medium ring-offset-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950 focus-visible:ring-offset-2 px-4 py-2";
const outline =
  "border border-primary text-primary bg-white hover:bg-red-50 hover:text-primary-dark";
const description =
  "Nhập thông tin cụ thể của quý khách để chúng tôi có thể hỗ trợ tốt nhất";
const cityOptions = signupCities.map((city) => ({ value: city, label: city }));
const regionLabels: Record<string, string> = {
  "HN-HCM": "Khu vực HN & TP.HCM",
  Other: "Khu vực Tỉnh/TP khác",
};

function FormField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-[#333]">
        {label}{" "}
        <span className="text-primary" aria-hidden="true">
          *
        </span>
      </label>
      {children}
    </div>
  );
}

const coarsePointer = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(pointer: coarse)").matches;

/** On phones, keep the focused field visible once the keyboard has opened. */
function revealFocusedField(event: FocusEvent<HTMLFormElement>) {
  const field = event.target;
  if (!(field instanceof HTMLElement) || !coarsePointer()) return;
  window.setTimeout(
    () => field.scrollIntoView({ block: "center", behavior: "smooth" }),
    300,
  );
}

export function CollectionSignupDialog({
  dialogLabel,
  pagePath,
  children,
  onClick,
  ...props
}: CollectionSignupDialogProps) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<SignupSelection>({});
  const [submitting, setSubmitting] = useState(false);
  const pendingRef = useRef(false);
  const [city, setCity] = useState("");
  const [ward, setWard] = useState("");
  const [privacyPolicyVersion, setPrivacyPolicyVersion] = useState("");
  const [loadedWards, setLoadedWards] = useState<{
    city: string;
    wards: readonly SignupWard[];
  }>({ city: "", wards: [] });
  const wards = loadedWards.city === city ? loadedWards.wards : [];
  useEffect(() => {
    if (!city) return;
    let active = true;
    loadSignupWards(city).then(
      (list) => {
        if (active) setLoadedWards({ city, wards: list });
      },
      () => {
        if (active)
          toast.error("Chưa tải được danh sách phường/xã. Vui lòng chọn lại.");
      },
    );
    return () => {
      active = false;
    };
  }, [city]);
  const id = useId();
  const nine = pagePath === "/goi-cuoc-nine";
  const sms = pagePath === "/goi-cuoc-gic";
  const internetPage = pagePath === "/internet";
  const supported = sms || nine || internetPage;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    if (pagePath !== "/internet") {
      toast.error("Gói này chưa hỗ trợ đăng ký qua biểu mẫu.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const code = selection.code?.trim();
    const selectedWard = wards.find((entry) => entry.ward_code === ward)?.name;
    const address = String(form.get("address") ?? "").trim();
    // No code means the floating "Lắp đặt mới" button: a general request
    // where staff recommend a plan when they call back.
    if (!city || !selectedWard || !address) {
      toast.error("Vui lòng nhập đầy đủ địa chỉ lắp đặt.");
      return;
    }
    const url = new URL(window.location.href);
    const attribution = Object.fromEntries(
      [
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_content",
        "utm_term",
        "gclid",
      ]
        .map((key) => [key, url.searchParams.get(key)?.slice(0, 200)] as const)
        .filter((entry): entry is readonly [string, string] =>
          Boolean(entry[1]),
        ),
    );
    const parsed = leadSchema.safeParse({
      name: String(form.get("name") ?? ""),
      phone: String(form.get("phone") ?? ""),
      note: code ? "" : INTERNET_GENERAL_NOTE,
      installation: {
        city,
        wardCode: ward,
        wardName: selectedWard,
        address,
        region: selection.region,
        displayedPrice: selection.price,
      },
      itemId: code ? `/internet/${code}` : INTERNET_GENERAL_ITEM_ID,
      itemTitle: code || "Tư vấn lắp đặt",
      pagePath,
      attribution,
      // Replaced with the server's version just before sending.
      privacyPolicyVersion: privacyPolicyVersion || DEFAULT_POLICY_VERSION,
      company: String(form.get("company") ?? ""),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Thông tin chưa hợp lệ.");
      return;
    }
    pendingRef.current = true;
    setSubmitting(true);
    try {
      const post = async (version: string) => {
        const response = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...parsed.data,
            privacyPolicyVersion: version,
          }),
          signal: AbortSignal.timeout(15000),
        });
        const result = (await response.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null;
        return { response, result };
      };
      const version =
        privacyPolicyVersion ||
        (await fetchPolicyVersion()) ||
        DEFAULT_POLICY_VERSION;
      let { response, result } = await post(version);
      if (result?.error === "privacy_policy_version_mismatch") {
        // The policy changed or the earlier lookup failed: retry once.
        const latest = await fetchPolicyVersion();
        if (latest && latest !== version) {
          setPrivacyPolicyVersion(latest);
          ({ response, result } = await post(latest));
        }
      }
      if (!response.ok || result?.ok !== true) {
        if (result?.error === "lead_storage_unconfigured") {
          toast.error(
            "Chưa cấu hình nơi nhận đăng ký. Vui lòng gọi hotline để được hỗ trợ; thông tin chưa được gửi.",
          );
          return;
        }
        if (
          result?.error === "lead_intake_unavailable" ||
          response.status === 503
        ) {
          toast.error(
            "Biểu mẫu tạm thời chưa khả dụng. Vui lòng quay lại sau.",
          );
          return;
        }
        if (result?.error === "rate_limited" || response.status === 429) {
          toast.error(
            "Bạn đã gửi quá nhiều lần. Vui lòng thử lại sau ít phút hoặc gọi hotline.",
          );
          return;
        }
        if (result?.error === "privacy_policy_version_mismatch") {
          toast.error(
            "Chính sách bảo mật vừa thay đổi. Biểu mẫu tạm thời chưa khả dụng; vui lòng mở lại để xem bản hiện hành.",
          );
          return;
        }
        const message =
          result?.error === "invalid_item"
            ? "Gói cước chưa được liên kết đúng. Vui lòng chọn lại gói."
            : "Chưa gửi được đăng ký. Vui lòng thử lại.";
        toast.error(message);
        return;
      }
      trackLeadFormConversion({ phone: parsed.data.phone });
      setOpen(false);
      setPrivacyPolicyVersion("");
      toast.success("Đã gửi đăng ký thành công. Chúng tôi sẽ liên hệ sớm!");
    } catch {
      toast.error(
        "Chưa nhận được xác nhận từ máy chủ. Vui lòng kiểm tra trước khi gửi lại.",
      );
    } finally {
      pendingRef.current = false;
      setSubmitting(false);
    }
  }
  if (!supported)
    return (
      <AppButton
        variant="unstyled"
        size="unstyled"
        {...props}
        type={props.type ?? "button"}
        onClick={onClick}
      >
        {children}
      </AppButton>
    );

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setPrivacyPolicyVersion("");
      }}
    >
      <SheetTrigger asChild>
        <AppButton
          variant="unstyled"
          size="unstyled"
          {...props}
          type={props.type ?? "button"}
          aria-label={props["aria-label"] ?? dialogLabel}
          onClick={(event) => {
            onClick?.(event);
            if (event.defaultPrevented) return;
            setSelection(readSignupSelection(event.currentTarget, pagePath));
            setCity("");
            setWard("");
            setPrivacyPolicyVersion("");
            // Open immediately; the policy version loads in the background
            // and submit falls back if it never arrives.
            if (internetPage)
              void fetchPolicyVersion().then((version) => {
                if (version) setPrivacyPolicyVersion(version);
              });
          }}
        >
          {children}
        </AppButton>
      </SheetTrigger>
      <SheetPortal>
        <SheetOverlay />
        <SheetContent
          mobileSide={pagePath === "/internet" ? "bottom" : "center"}
          onOpenAutoFocus={(event) => {
            // Autofocusing the first input pops the phone keyboard over the
            // form before the customer has seen it. Focus the sheet instead.
            if (!internetPage || !coarsePointer()) return;
            event.preventDefault();
            (event.target as HTMLElement | null)?.focus({
              preventScroll: true,
            });
          }}
          onEscapeKeyDown={(event) => {
            if (
              document.querySelector(
                "[data-collection-select-popover]:popover-open",
              )
            )
              event.preventDefault();
          }}
          aria-describedby={`${id}-description`}
          data-collection-signup={pagePath}
          data-source-product={selection.code}
          data-source-region={selection.region}
          data-source-price={selection.price}
          style={!sms && !nine ? { maxWidth: 480 } : undefined}
          className={
            sms
              ? "gap-8 border-none bg-white p-6 sm:max-w-[425px]"
              : nine
                ? "gap-0 !rounded-2xl border-none bg-transparent p-0 sm:max-w-[400px]"
                : internetPage
                  ? "gap-0 border-none bg-white p-0 sm:!rounded-2xl"
                  : "gap-4 bg-white px-[18px] py-6 sm:!rounded-2xl"
          }
        >
          {internetPage ? (
            <>
              <div className="px-5 pt-3 pb-4 sm:px-6 sm:pt-6">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D9D9D9] sm:hidden"
                />
                <SheetTitle className="font-sarabun text-text-dark md:text-24 pr-10 text-xl leading-tight font-semibold">
                  Thông tin đặt mua
                </SheetTitle>
                <SheetDescription
                  id={`${id}-description`}
                  className="mt-1 text-sm leading-5 text-[#5C5C5C]"
                >
                  {description}
                </SheetDescription>
                {selection.code && (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#FFD3DC] bg-[#FFF5F7] px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[#6B6B6B]">Gói đã chọn</p>
                      <p className="text-text-dark truncate text-base font-bold">
                        {selection.code}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {selection.price && (
                        <p className="text-primary text-base font-bold">
                          {selection.price}
                        </p>
                      )}
                      {selection.region && regionLabels[selection.region] && (
                        <p className="text-xs text-[#6B6B6B]">
                          {regionLabels[selection.region]}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <form
                onSubmit={(event) => {
                  void submit(event);
                }}
                onFocus={revealFocusedField}
                className="flex flex-col"
              >
                <div className="flex flex-col gap-3.5 px-5 pb-5 sm:px-6">
                  <FormField label="Họ tên" htmlFor={`${id}-name`}>
                    <input
                      id={`${id}-name`}
                      className={input}
                      placeholder="VD: Nguyễn Văn A"
                      aria-label="Nhập họ tên"
                      name="name"
                      autoComplete="name"
                      enterKeyHint="next"
                      required
                    />
                  </FormField>
                  <FormField label="Số điện thoại" htmlFor={`${id}-phone`}>
                    <input
                      id={`${id}-phone`}
                      className={input}
                      placeholder="VD: 0912 345 678"
                      aria-label="Nhập số điện thoại"
                      aria-required="true"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      required
                    />
                  </FormField>
                  <div className="grid gap-3.5 min-[420px]:grid-cols-2">
                    <FormField label="Tỉnh/Thành phố" htmlFor={`${id}-city`}>
                      <CollectionSelect
                        id={`${id}-city`}
                        label="Chọn tỉnh/thành phố"
                        placeholder="Chọn tỉnh/thành"
                        value={city}
                        options={cityOptions}
                        onChange={(value) => {
                          setCity(value);
                          setWard("");
                        }}
                      />
                    </FormField>
                    <FormField label="Phường/Xã" htmlFor={`${id}-ward`}>
                      <CollectionSelect
                        id={`${id}-ward`}
                        label="Chọn phường/xã"
                        placeholder={
                          city ? "Chọn phường/xã" : "Chọn tỉnh trước"
                        }
                        disabled={!wards.length}
                        value={ward}
                        options={wards.map((entry) => ({
                          value: entry.ward_code,
                          label: entry.name,
                        }))}
                        onChange={setWard}
                      />
                    </FormField>
                  </div>
                  <FormField label="Địa chỉ lắp đặt" htmlFor={`${id}-address`}>
                    <input
                      id={`${id}-address`}
                      className={input}
                      placeholder="Số nhà, tên đường, thôn/xóm"
                      aria-label="Nhập địa chỉ"
                      name="address"
                      autoComplete="street-address"
                      enterKeyHint="done"
                      required
                    />
                  </FormField>
                </div>
                <input
                  name="company"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: "-9999px",
                    width: 1,
                    height: 1,
                    opacity: 0,
                    pointerEvents: "none",
                  }}
                />
                {/* Sticky so the submit button stays reachable while scrolling. */}
                <div className="sticky bottom-0 z-10 border-t border-[#EFEFEF] bg-white px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
                  <AppButton
                    variant="unstyled"
                    size="unstyled"
                    className={`${action} bg-primary hover:bg-primary-dark h-12 w-full rounded-full text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60`}
                    type="submit"
                    disabled={submitting}
                  >
                    {submitting ? "Đang gửi…" : "Xác nhận đăng ký"}
                  </AppButton>
                  <p className="mt-2 text-center text-xs text-[#8A8A8A]">
                    Chúng tôi sẽ gọi lại để tư vấn và hẹn lịch lắp đặt.
                  </p>
                </div>
              </form>
            </>
          ) : (
            <>
              <div
                className={`flex flex-col space-y-1.5 text-center sm:text-left ${nine ? "bg-primary items-center rounded-[18px] border-x-[6px] border-white py-4" : ""}`}
              >
                <SheetTitle
                  className={`text-center text-lg leading-none font-semibold tracking-tight ${nine ? "font-magistral md:text-24 pb-2 text-white md:pb-4" : `font-sarabun text-text-dark md:text-24 ${sms ? "" : "pb-2 md:pb-4"}`}`}
                >
                  {sms || nine ? "Thông báo" : "Thông tin đặt mua"}
                </SheetTitle>
                <SheetDescription
                  id={`${id}-description`}
                  className="md:text-16 !mt-2 text-sm text-black"
                  hidden={nine}
                >
                  {sms ? (
                    selection.code ? (
                      <>
                        Để đăng ký gói cước, vui lòng soạn tin nhắn trên điện
                        thoại theo cú pháp{" "}
                        <span className="text-primary font-bold">
                          {selection.code} UP
                        </span>{" "}
                        gửi <span className="text-primary font-bold">290</span>.
                      </>
                    ) : (
                      "Chưa xác định được gói từ nút đăng ký. Vui lòng đóng và chọn lại gói cước."
                    )
                  ) : (
                    description
                  )}
                </SheetDescription>
                {nine && (
                  <img
                    alt="banner-nine"
                    width="438"
                    height="169"
                    className="w-[250px] md:w-[300px]"
                    src="/assets/viettelup/4eab87965bb969cd46e1953f.webp"
                    srcSet="/assets/viettelup/6efa1b0ae73d1a3756c07223.webp 1x, /assets/viettelup/4eab87965bb969cd46e1953f.webp 2x"
                  />
                )}
              </div>
              {sms ? (
                <div className="flex flex-col-reverse gap-4 sm:flex-row sm:justify-center sm:space-x-2">
                  <SheetClose asChild>
                    <AppButton
                      variant="unstyled"
                      size="unstyled"
                      type="button"
                      className={`${action} ${outline} md:text-16 h-[34px] w-[124px] rounded-full md:w-[130px]`}
                    >
                      Đóng
                    </AppButton>
                  </SheetClose>
                  {/* Original mobile SMS link stays on its source card; do not initiate it here. */}
                </div>
              ) : !internetPage ? (
                <div className="flex flex-col gap-4 text-center text-sm text-neutral-700">
                  <p role="status">Gói này chưa hỗ trợ đăng ký qua biểu mẫu.</p>
                  <SheetClose asChild>
                    <AppButton
                      variant="unstyled"
                      size="unstyled"
                      type="button"
                      className={`${action} ${outline} md:text-16 h-[34px] w-[124px] rounded-full md:w-[130px]`}
                    >
                      Đóng
                    </AppButton>
                  </SheetClose>
                </div>
              ) : null}
            </>
          )}
          <SheetClose asChild>
            <AppButton
              variant="unstyled"
              size="unstyled"
              type="button"
              aria-label="Đóng"
              className="btn-close absolute top-3 right-3 flex size-10 items-center justify-center rounded-full text-[#4A4A4A] ring-offset-white transition-colors hover:bg-[#F2F2F2] focus:ring-2 focus:ring-gray-950 focus:ring-offset-2 focus:outline-none sm:top-4 sm:right-4"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="lucide lucide-x h-5 w-5"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
              <span className="sr-only">Close</span>
            </AppButton>
          </SheetClose>
        </SheetContent>
      </SheetPortal>
    </Sheet>
  );
}
