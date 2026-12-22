import { POST } from "../src/app/api/leads/route";
import { GET } from "../src/app/api/leads/config/route";

const noStore = { "Cache-Control": "no-store, max-age=0" };

/** Pages are static assets; only /api/* reaches this Worker. */
const worker = {
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/leads/config" && request.method === "GET")
      return GET();
    if (pathname === "/api/leads") {
      if (request.method !== "POST")
        return new Response(null, { status: 405, headers: { Allow: "POST" } });
      // Trust only Cloudflare's client IP; X-Forwarded-For can be spoofed.
      const headers = new Headers(request.headers);
      headers.set(
        "x-forwarded-for",
        request.headers.get("cf-connecting-ip") ?? "unknown",
      );
      return POST(new Request(request, { headers }) as never);
    }
    return Response.json(
      { error: "not_found" },
      { status: 404, headers: noStore },
    );
  },
};

export default worker;
