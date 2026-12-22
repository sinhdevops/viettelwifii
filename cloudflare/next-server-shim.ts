// Minimal stand-ins so the existing lead route runs unchanged on Workers.
import { waitUntil } from "cloudflare:workers";

export type NextRequest = Request;

export class NextResponse extends Response {
  static json(body: unknown, init?: ResponseInit): Response {
    return Response.json(body, init);
  }
}

export function after(task: () => Promise<unknown>): void {
  waitUntil(task());
}

export async function connection(): Promise<void> {}
