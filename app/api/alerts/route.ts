import { DEFAULT_DISTRICT_ID, getCoastalDistrict } from "../../../lib/coast";
import { fetchBulletin } from "../../../lib/sachet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 18;

export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.getAll("district");
  const district = requested[0] ?? DEFAULT_DISTRICT_ID;
  if (requested.length > 1 || !getCoastalDistrict(district)) {
    return Response.json({ state: "unavailable", checkedAt: null, alerts: [] }, {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const result = await fetchBulletin(fetch, new Date(), district);
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
