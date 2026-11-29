import { configStatus } from "@/lib/server/env";

export const dynamic = "force-dynamic";

/** Which optional cloud tiers are live. Never returns key material. */
export function GET() {
  return Response.json(configStatus(), { headers: { "cache-control": "no-store" } });
}
