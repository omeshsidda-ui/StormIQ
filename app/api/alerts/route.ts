import { fetchBulletin, type Bulletin } from "../../../lib/sachet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 18;

let pending: Promise<Bulletin> | undefined;

export async function GET() {
  // Dedupe concurrent checks on the same warm instance. Never cache an outage at the edge.
  pending ??= fetchBulletin().finally(() => { pending = undefined; });
  const result = await pending;
  return Response.json(result, {
    headers: {
      "Cache-Control": "no-store",
      ...(result.state === "ok" ? { "Vercel-CDN-Cache-Control": "public, s-maxage=120" } : {}),
    },
  });
}
