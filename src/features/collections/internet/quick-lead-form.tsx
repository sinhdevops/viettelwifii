"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  INTERNET_GENERAL_ITEM_ID,
  INTERNET_GENERAL_NOTE,
  QUICK_LEAD_NAME,
  leadSchema,
} from "@/lib/lead-schema";
import { trackEvent } from "@/lib/analytics";
import { trackLeadFormConversion } from "@/lib/gtag";
import { CollectionSelect } from "../collection-select";

/** Anchor of the hero form. */
export const QUICK_LEAD_ID = "quick-lead";

// `code` is the plan route under /internet; options without one (undecided,
// combo family) are sent as a general request with the choice in the note.
const plans = [
  { value: "", code: "", label: "Chưa biết, cần tư vấn" },
  { value: "NETVT1", code: "NETVT1", label: "NETVT1 - 195K/tháng" },
  { value: "MESHVT1", code: "MESHVT1", label: "MESHVT1 - 210K/tháng" },
  { value: "NETVT2", code: "NETVT2", label: "NETVT2 - 240K/tháng" },
  { value: "COMBO", code: "", label: "Combo Camera / TV360" },
] as const;
const planOptions = plans.map(({ value, label }) => ({ value, label }));
// Matches the server default in api/leads/_lib/privacy-config.ts.
const DEFAULT_POLICY_VERSION = "v1";

async function fetchPolicyVersion(): Promise<string> {
  try {
    const response = await fetch("/api/leads/config", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const { policyVersion } = (await response.json()) as {
      policyVersion?: unknown;
    };
    return typeof policyVersion === "string" &&
      /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(policyVersion)
      ? policyVersion
      : DEFAULT_POLICY_VERSION;
  } catch {
    return DEFAULT_POLICY_VERSION;
  }
}

function attribution(): Record<string, string> {
  const url = new URL(window.location.href);
  return Object.fromEntries(
    [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_content",
      "utm_term",
      "gclid",
    ]
      .map((key) => [key, url.searchParams.get(key)?.slice(0, 200)] as const)
      .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
  );
}

/**
 * Two-field lead form for the top of /internet: phone number and plan of
 * interest. The address is collected when staff call back, which keeps the
 * mobile flow to a single tap after typing the number.
 */
export function InternetQuickLeadForm({
  inSheet = false,
  onSuccess,
}: {
  /** Rendered inside the "Nhận tư vấn" popup: no card chrome or own title. */
  inSheet?: boolean;
  onSuccess?: () => void;
}) {
  const id = useId();
  const [submitting, setSubmitting] = useState(false);
  const [planValue, setPlanValue] = useState("");
  const pendingRef = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const value = planValue;
    const plan = plans.find((entry) => entry.value === value) ?? plans[0];
    const code = plan.code;
    const payload = {
      name: QUICK_LEAD_NAME,
      phone: String(form.get("phone") ?? ""),
      note: plan.value
        ? `Form nhanh. Gói quan tâm: ${plan.label}.`
        : `Form nhanh. ${INTERNET_GENERAL_NOTE}`,
      itemId: code ? `/internet/${code}` : INTERNET_GENERAL_ITEM_ID,
      itemTitle: code || "Tư vấn lắp đặt",
      pagePath: "/internet",
      attribution: attribution(),
      privacyPolicyVersion: DEFAULT_POLICY_VERSION,
      company: String(form.get("company") ?? ""),
      quickLead: true,
    };
    const parsed = leadSchema.safeParse(payload);
    if (!parsed.success) {
      const phoneIssue = parsed.error.issues.find(
        (issue) => issue.path[0] === "phone",
      );
      toast.error(phoneIssue?.message ?? "Thông tin chưa hợp lệ.");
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
      const version = await fetchPolicyVersion();
      let { response, result } = await post(version);
      if (result?.error === "privacy_policy_version_mismatch") {
        const latest = await fetchPolicyVersion();
        if (latest !== version) ({ response, result } = await post(latest));
      }
      if (!response.ok || result?.ok !== true) {
        toast.error(
          result?.error === "rate_limited" || response.status === 429
            ? "Bạn đã gửi quá nhiều lần. Vui lòng thử lại sau ít phút hoặc gọi hotline."
            : "Chưa gửi được. Vui lòng thử lại hoặc gọi hotline.",
        );
        return;
      }
      trackEvent("lead_submit_success", {
        item_id: parsed.data.itemId,
        page_path: "/internet",
      });
      trackLeadFormConversion({ phone: parsed.data.phone });
      formElement.reset();
      setPlanValue("");
      toast.success("Đã nhận số của bạn. Chúng tôi sẽ gọi lại tư vấn sớm!");
      onSuccess?.();
    } catch {
      toast.error(
        "Chưa nhận được xác nhận từ máy chủ. Vui lòng kiểm tra trước khi gửi lại.",
      );
    } finally {
      pendingRef.current = false;
      setSubmitting(false);
    }
  }

  const field =
    "h-12 w-full rounded-xl border border-[#DADADA] bg-white px-3.5 text-16 text-black placeholder:text-[#8A8A8A] focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15";

  return (
    <form
      id={inSheet ? undefined : QUICK_LEAD_ID}
      onSubmit={(event) => void submit(event)}
      aria-label="Đăng ký tư vấn nhanh"
      className={
        inSheet
          ? "flex flex-col gap-3"
          : "flex scroll-mt-24 flex-col gap-3 rounded-2xl bg-white p-4 shadow-[0_8px_28px_rgb(0_0_0/10%)] md:max-w-[460px] md:p-5"
      }
      noValidate
    >
      {!inSheet && (
        <p className="font-beausans text-16 md:text-18 font-semibold text-[#282828]">
          Đăng ký tư vấn lắp đặt
        </p>
      )}
      <label htmlFor={`${id}-phone`} className="sr-only">
        Số điện thoại
      </label>
      <input
        id={`${id}-phone`}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required
        placeholder="Số điện thoại của bạn"
        className={field}
      />
      <label htmlFor={`${id}-plan`} className="sr-only">
        Gói cước quan tâm
      </label>
      <CollectionSelect
        id={`${id}-plan`}
        label="Chọn gói cước quan tâm"
        placeholder="Chưa biết, cần tư vấn"
        value={planValue}
        options={planOptions}
        onChange={setPlanValue}
      />
      {/* Honeypot: hidden from people, filled by bots. */}
      <input
        name="company"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      <button
        type="submit"
        disabled={submitting}
        className="bg-primary hover:bg-primary-dark text-16 h-12 rounded-xl font-bold text-white transition-colors disabled:opacity-60"
      >
        {submitting ? "Đang gửi..." : "Nhận tư vấn lắp trong 24h"}
      </button>
      <p className="text-12 text-[#6B6B6B]">
        Chúng tôi sẽ gọi lại để tư vấn và hẹn lịch lắp đặt.
      </p>
    </form>
  );
}
