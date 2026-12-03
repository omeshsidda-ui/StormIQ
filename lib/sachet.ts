import {
  sachetFeedUrl, parseIndex, parseCap, resolveAlerts, type Alert, type CapAlert,
} from "./alerts.ts";
import { DEFAULT_DISTRICT_ID, getCoastalDistrict, getCoastalRegion } from "./coast.ts";

export interface Bulletin {
  district: string;
  state: "ok" | "unavailable";
  /** Present only after the complete published feed was checked. */
  checkedAt: string | null;
  alerts: Alert[];
}

type Fetcher = typeof fetch;
type BodyCache = Map<string, { body: string; etag: string }>;
const caches = new WeakMap<Fetcher, BodyCache>();
const inFlight = new WeakMap<Fetcher, Map<string, Promise<CapAlert[]>>>();
const MAX_BYTES = 512 * 1024;
const MAX_ENTRIES = 35;
const MAX_CACHE_ENTRIES = 64;

async function boundedText(response: Response) {
  if (!response.body || Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("Invalid official response size");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) return text + decoder.decode();
      size += part.value.byteLength;
      if (size > MAX_BYTES) throw new Error("Invalid official response size");
      text += decoder.decode(part.value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function readOfficial(
  url: string, fetcher: Fetcher, signal: AbortSignal, cache: BodyCache, index: boolean,
): Promise<string> {
  const accept = index ? "application/rss+xml, application/xml, text/xml, text/html" : "application/xml, text/xml";
  const cached = cache.get(url);
  const response = await fetcher(url, {
    headers: { Accept: accept, ...(cached ? { "If-None-Match": cached.etag } : {}) },
    cache: "no-store", redirect: "error", signal,
  });
  if (response.status === 304 && cached) return cached.body;
  const media = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  if (!response.ok || !(
    /^(?:application\/(?:rss\+)?xml|text\/xml)$/.test(media) || (index && media === "text/html")
  )) {
    throw new Error("SACHET returned an unexpected response");
  }
  const body = await boundedText(response);
  const etag = response.headers.get("etag");
  cache.delete(url);
  if (etag?.length && etag.length <= 256) {
    cache.set(url, { body, etag });
    if (cache.size > MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
  }
  return body;
}

async function fetchRegionalMessages(feedSlug: string, fetcher: Fetcher): Promise<CapAlert[]> {
  const timeout = AbortSignal.timeout(12_000);
  const controller = new AbortController();
  const signal = AbortSignal.any([timeout, controller.signal]);
  let cache = caches.get(fetcher);
  if (!cache) { cache = new Map(); caches.set(fetcher, cache); }
  try {
    const index = await readOfficial(sachetFeedUrl(feedSlug), fetcher, signal, cache, true);
    const urls = parseIndex(index, feedSlug);
    if (urls.length > MAX_ENTRIES) throw new Error("Official bulletin exceeds prototype capacity");
    const groups = await Promise.all(
      Array.from({ length: Math.min(urls.length, 5) }, (_, offset) => (async () => {
        const group = [];
        for (let i = offset; i < urls.length; i += 5) {
          if (signal.aborted) throw signal.reason;
          const url = urls[i];
          const raw = await readOfficial(url, fetcher, signal, cache, false);
          const alert = parseCap(raw, url);
          if (alert) group.push(alert);
        }
        return group;
      })()),
    );
    return groups.flat();
  } catch (error) {
    controller.abort();
    throw error;
  }
}

/** Read the complete published regional index before resolving a district's bulletin. */
export async function fetchBulletin(
  fetcher: Fetcher = fetch, now: Date = new Date(), districtId = DEFAULT_DISTRICT_ID,
): Promise<Bulletin> {
  const district = getCoastalDistrict(districtId);
  const unavailable: Bulletin = { district: districtId, state: "unavailable", checkedAt: null, alerts: [] };
  const region = district && getCoastalRegion(district.regionId);
  if (!region) return unavailable;

  let pending = inFlight.get(fetcher);
  if (!pending) {
    pending = new Map();
    inFlight.set(fetcher, pending);
  }
  const { feedSlug } = region;
  let request = pending.get(feedSlug);
  if (!request) {
    const requests = pending;
    request = fetchRegionalMessages(feedSlug, fetcher).finally(() => requests.delete(feedSlug));
    requests.set(feedSlug, request);
  }
  try {
    const messages = await request;
    return { district: districtId, state: "ok", checkedAt: now.toISOString(), alerts: resolveAlerts(messages, now, districtId) };
  } catch {
    return unavailable;
  }
}
