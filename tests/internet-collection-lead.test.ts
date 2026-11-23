import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { leadSchema } from "../src/lib/lead-schema";

vi.mock("server-only", () => ({}));
const postResponse = vi.hoisted(() => ({
  queue: [] as (() => Promise<void>)[],
}));
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: async () => {},
    after: (callback: () => Promise<void>) => postResponse.queue.push(callback),
  };
});
const store = vi.hoisted(() => ({
  configured: vi.fn(() => true),
  saveLead: vi.fn(),
  setLeadNotificationStatus: vi.fn(),
  guardLeadIntake: vi.fn(),
}));
vi.mock("../src/lib/server/lead-store", () => ({
  leadStoreConfigured: store.configured,
  saveLead: store.saveLead,
  setLeadNotificationStatus: store.setLeadNotificationStatus,
  guardLeadIntake: store.guardLeadIntake,
}));
import { POST } from "../src/app/api/leads/route";
import { GET } from "../src/app/api/leads/config/route";

const payload = {
  name: "Khách thử nghiệm",
  phone: "0900000000",
  note: "",
  installation: {
    city: "Đà Nẵng",
    wardCode: "20194",
    wardName: "Phường Hải Châu",
    address: "Địa chỉ thử nghiệm",
    region: "mien-trung",
    displayedPrice: "300.000đ/tháng",
  },
  itemId: "/internet/MESHVT3",
  itemTitle: "MESHVT3",
  pagePath: "/internet",
  attribution: {},
  privacyConsent: true,
  privacyPolicyVersion: "v1",
  company: "",
};

async function drainAfter() {
  while (postResponse.queue.length) await postResponse.queue.shift()!();
}

function setup() {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  vi.stubEnv("PRIVACY_POLICY_VERSION", "");
  vi.stubEnv("TURNSTILE_SECRET_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
  vi.stubEnv("TELEGRAM_CHAT_ID", "");
  store.configured.mockReturnValue(true);
  store.saveLead.mockResolvedValue("lead-1");
  store.setLeadNotificationStatus.mockResolvedValue(undefined);
  store.guardLeadIntake.mockResolvedValue({ allowed: true, duplicateId: null });
}

function request(body: unknown = payload) {
  return new NextRequest("http://localhost:3000/api/leads", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

afterEach(() => {
  postResponse.queue.length = 0;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("Internet collection lead delivery without manual gates", () => {
  it("opens the form without capture flags, approved privacy status, or backend credentials", async () => {
    setup();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("LEAD_CAPTURE_ENABLED", "false");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    const response = await GET();
    expect(await response.json()).toEqual({
      available: true,
      policyVersion: "v1",
    });
    expect(response.headers.get("cache-control")).toBe("no-store, max-age=0");
  });

  it("uses a default consent version instead of hiding the form for missing or placeholder config", async () => {
    setup();
    for (const version of [
      undefined,
      "",
      "unapproved",
      "bad version",
      "#bad",
    ]) {
      vi.stubEnv("PRIVACY_POLICY_VERSION", version);
      expect(await (await GET()).json()).toEqual({
        available: true,
        policyVersion: "v1",
      });
    }
    vi.stubEnv("PRIVACY_POLICY_VERSION", "policy-v2");
    expect(await (await GET()).json()).toEqual({
      available: true,
      policyVersion: "policy-v2",
    });
  });

  it("responds only after database confirmation and before delayed Telegram resolves", async () => {
    setup();
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubEnv("TELEGRAM_CHAT_ID", "test-chat");
    let save!: (id: string) => void;
    store.saveLead.mockReturnValue(
      new Promise<string>((resolve) => {
        save = resolve;
      }),
    );
    let deliver!: (response: Response) => void;
    const send = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          deliver = resolve;
        }),
    );
    vi.stubGlobal("fetch", send);
    let responded = false;
    const responseReady = POST(request()).then((response) => {
      responded = true;
      return response;
    });
    await vi.waitFor(() => expect(store.saveLead).toHaveBeenCalledOnce());
    expect(responded).toBe(false);
    expect(postResponse.queue).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
    save("lead-1");
    const response = await responseReady;
    expect(response.status).toBe(200);
    expect(await response.clone().json()).toEqual({ ok: true });
    expect(postResponse.queue).toHaveLength(1);
    expect(send).not.toHaveBeenCalled();
    expect(store.setLeadNotificationStatus).not.toHaveBeenCalled();
    expect(store.saveLead.mock.calls[0][2]).toEqual({
      consentAt: expect.any(String),
      privacyPolicyVersion: "v1",
    });
    const draining = drainAfter();
    expect(send).toHaveBeenCalledOnce();
    expect(store.saveLead).toHaveBeenCalledBefore(send);
    expect(send.mock.calls[0]).toEqual([
      "https://api.telegram.org/bottest-token/sendMessage",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining("MESHVT3"),
      }),
    ]);
    expect(store.setLeadNotificationStatus).not.toHaveBeenCalled();
    deliver(Response.json({ ok: true }));
    await draining;
    expect(store.setLeadNotificationStatus).toHaveBeenCalledWith(
      "lead-1",
      "sent",
    );
    expect(await response.json()).toEqual({ ok: true });
  });

  it.each([
    ["", ""],
    ["stale-secret", ""],
    ["", "stale-site"],
    ["stale-secret", "stale-site"],
  ])(
    "ignores stale CAPTCHA keys (%s, %s) in production without requiring a token",
    async (secret, siteKey) => {
      setup();
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("TURNSTILE_SECRET_KEY", secret);
      vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", siteKey);
      const send = vi.fn();
      vi.stubGlobal("fetch", send);
      expect(leadSchema.parse(payload)).not.toHaveProperty("turnstileToken");
      const response = await POST(request());
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });
      expect(store.saveLead).toHaveBeenCalledOnce();
      await drainAfter();
      expect(send).not.toHaveBeenCalled();
    },
  );

  it.each([
    "sent",
    "rejected",
    "http-error",
    "network-error",
    "bad-json",
    "missing-config",
  ])(
    "keeps saved success after Telegram %s and status-update failure",
    async (outcome) => {
      setup();
      if (outcome !== "missing-config") {
        vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
        vi.stubEnv("TELEGRAM_CHAT_ID", "test-chat");
      }
      const send = vi.fn().mockImplementation(async () => {
        if (outcome === "network-error") throw new Error("offline");
        if (outcome === "bad-json") return new Response("not json");
        return Response.json(
          { ok: outcome === "sent" },
          { status: outcome === "http-error" ? 502 : 200 },
        );
      });
      vi.stubGlobal("fetch", send);
      store.setLeadNotificationStatus.mockRejectedValue(
        new Error("status unavailable"),
      );
      const response = await POST(request());
      expect(response.status).toBe(200);
      expect(await response.clone().json()).toEqual({ ok: true });
      expect(store.setLeadNotificationStatus).not.toHaveBeenCalled();
      await expect(drainAfter()).resolves.toBeUndefined();
      expect(store.setLeadNotificationStatus).toHaveBeenCalledWith(
        "lead-1",
        outcome === "sent" ? "sent" : "failed",
      );
      expect(send).toHaveBeenCalledTimes(outcome === "missing-config" ? 0 : 1);
      expect(store.saveLead).toHaveBeenCalledOnce();
      expect(await response.json()).toEqual({ ok: true });
    },
  );

  it("rejects missing storage before reading the body, without pretending to save", async () => {
    setup();
    store.configured.mockReturnValue(false);
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    const req = request("{ malformed json");
    const response = await POST(req);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "lead_storage_unconfigured",
    });
    expect(req.bodyUsed).toBe(false);
    expect(store.saveLead).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(postResponse.queue).toHaveLength(0);
    expect(store.setLeadNotificationStatus).not.toHaveBeenCalled();
  });

  it("does not confirm or notify when the database fails", async () => {
    setup();
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubEnv("TELEGRAM_CHAT_ID", "test-chat");
    store.saveLead.mockRejectedValue(new Error("database unavailable"));
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "lead_intake_unavailable" });
    expect(send).not.toHaveBeenCalled();
    expect(postResponse.queue).toHaveLength(0);
    expect(store.setLeadNotificationStatus).not.toHaveBeenCalled();
  });

  it("rejects unknown products before storing", async () => {
    setup();
    const response = await POST(
      request({ ...payload, itemId: "/internet/UNKNOWN" }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_item" });
    expect(store.saveLead).not.toHaveBeenCalled();
  });

  it("accepts a general installation request without a chosen plan", async () => {
    setup();
    const response = await POST(
      request({
        ...payload,
        itemId: "/internet",
        itemTitle: "Tư vấn lắp đặt",
        note: "Chưa chọn gói, cần tư vấn gói phù hợp.",
      }),
    );
    expect(response.status).toBe(200);
    expect(store.saveLead).toHaveBeenCalledWith(
      expect.objectContaining({ itemId: "/internet" }),
      expect.any(String),
      expect.anything(),
    );
  });

  it("accepts the quick hero form with phone and plan but no address", async () => {
    setup();
    const { installation: _omit, ...rest } = payload;
    void _omit;
    const response = await POST(
      request({
        ...rest,
        name: "Khách form nhanh",
        itemId: "/internet/NETVT1",
        itemTitle: "NETVT1",
        note: "Form nhanh. Gói quan tâm: NETVT1.",
        quickLead: true,
      }),
    );
    expect(response.status).toBe(200);
    expect(store.saveLead).toHaveBeenCalled();
  });

  it("still requires an address on /internet without the quick flag", () => {
    const { installation: _omit, ...rest } = payload;
    void _omit;
    expect(leadSchema.safeParse(rest).success).toBe(false);
  });

  it("only accepts the general request from the Internet collection", async () => {
    setup();
    const response = await POST(
      request({ ...payload, itemId: "/internet", pagePath: "/" }),
    );
    expect(response.status).toBe(400);
    expect(store.saveLead).not.toHaveBeenCalled();
  });

  it.each([true, false, undefined])(
    "rejects stale policy versions with consent %s",
    async (privacyConsent) => {
      setup();
      vi.stubEnv("PRIVACY_POLICY_VERSION", "policy-v2");
      const response = await POST(request({ ...payload, privacyConsent }));
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: "privacy_policy_version_mismatch",
      });
      expect(store.saveLead).not.toHaveBeenCalled();
    },
  );

  it.each([false, undefined])(
    "accepts Internet consent %s without recording acceptance",
    async (privacyConsent) => {
      setup();
      expect((await POST(request({ ...payload, privacyConsent }))).status).toBe(
        200,
      );
      expect(store.saveLead).toHaveBeenCalledWith(
        expect.objectContaining({ privacyConsent: false }),
        expect.any(String),
        { consentAt: null, privacyPolicyVersion: null },
      );
    },
  );

  it.each([
    "/",
    "/internet/MESHVT3",
    "/goi-cuoc-viettel/5G20",
    "/internet-other",
  ])("requires affirmative consent on %s", async (pagePath) => {
    setup();
    for (const privacyConsent of [false, undefined]) {
      const response = await POST(
        request({ ...payload, pagePath, privacyConsent }),
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid_input" });
    }
    expect(store.saveLead).not.toHaveBeenCalled();
  });

  it("rejects invalid consent types and missing versions on Internet", async () => {
    setup();
    const withoutVersion = Object.fromEntries(
      Object.entries(payload).filter(([key]) => key !== "privacyPolicyVersion"),
    );
    for (const body of [
      ...[null, "true", "false", "on", 0, 1, {}, []].map((privacyConsent) => ({
        ...payload,
        privacyConsent,
      })),
      ...[true, false, undefined].flatMap((privacyConsent) =>
        [undefined, null, "", "bad version", "#bad", "a".repeat(65)].map(
          (privacyPolicyVersion) => ({
            ...payload,
            privacyConsent,
            privacyPolicyVersion,
          }),
        ),
      ),
      withoutVersion,
    ]) {
      expect((await POST(request(body))).status).toBe(400);
    }
    expect(store.saveLead).not.toHaveBeenCalled();
  });

  it.each(["MESHVT01", "NETVT01", "NETVT1", "MESHVT3"])(
    "accepts the actual ready Internet collection plan %s",
    async (code) => {
      setup();
      const response = await POST(
        request({
          ...payload,
          itemId: `/internet/${code}`,
          itemTitle: "untrusted title",
          phone: "+84 900 000 000",
        }),
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });
      expect(store.saveLead).toHaveBeenCalledWith(
        expect.objectContaining({ itemId: `/internet/${code}` }),
        expect.stringContaining(code),
        expect.any(Object),
      );
    },
  );

  it("requires a structured installation address on the Internet collection", async () => {
    setup();
    const withoutInstallation = Object.fromEntries(
      Object.entries(payload).filter(([key]) => key !== "installation"),
    );
    for (const body of [
      withoutInstallation,
      { ...payload, installation: { ...payload.installation, address: "" } },
      { ...payload, installation: { ...payload.installation, wardCode: "x1" } },
    ]) {
      expect((await POST(request(body))).status).toBe(400);
    }
    expect(store.saveLead).not.toHaveBeenCalled();
  });

  it("includes the installation address in the Telegram message", async () => {
    setup();
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubEnv("TELEGRAM_CHAT_ID", "test-chat");
    const send = vi.fn(async () => Response.json({ ok: true }));
    vi.stubGlobal("fetch", send);
    expect((await POST(request())).status).toBe(200);
    expect(store.saveLead.mock.calls[0][0].installation).toMatchObject({
      city: "Đà Nẵng",
      wardName: "Phường Hải Châu",
    });
    await drainAfter();
    const body = JSON.parse(
      (send.mock.calls[0] as unknown as [string, { body: string }])[1].body,
    ) as { text: string };
    expect(body.text).toContain(
      "Địa chỉ lắp đặt: Địa chỉ thử nghiệm, Phường Hải Châu, Đà Nẵng.",
    );
  });

  it("returns 429 without storing when the rate limit is exceeded", async () => {
    setup();
    store.guardLeadIntake.mockResolvedValue({
      allowed: false,
      duplicateId: null,
    });
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "rate_limited" });
    expect(store.saveLead).not.toHaveBeenCalled();
    expect(postResponse.queue).toHaveLength(0);
  });

  it("confirms a recent duplicate without a second row or notification", async () => {
    setup();
    store.guardLeadIntake.mockResolvedValue({
      allowed: true,
      duplicateId: "lead-0",
    });
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(store.saveLead).not.toHaveBeenCalled();
    expect(postResponse.queue).toHaveLength(0);
  });

  it("leaves Telegram to Supabase when LEAD_NOTIFY_MODE=supabase", async () => {
    setup();
    vi.stubEnv("LEAD_NOTIFY_MODE", "supabase");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubEnv("TELEGRAM_CHAT_ID", "test-chat");
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    expect((await POST(request())).status).toBe(200);
    expect(store.saveLead).toHaveBeenCalledOnce();
    expect(postResponse.queue).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
  });
});
