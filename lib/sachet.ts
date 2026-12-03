import {
  SACHET_ANDHRA_FEED, parseIndex, parseCap, resolveAlerts, type Alert,
} from "./alerts.ts";

export interface Bulletin {
  state: "ok" | "unavailable";
  /** Present only after the complete published feed was checked. */
  checkedAt: string | null;
  alerts: Alert[];
}

type Fetcher = typeof fetch;
type BodyCache = Map<string, { body: string; etag: string }>;
const caches = new WeakMap<Fetcher, BodyCache>();
const MAX_BYTES = 512 * 1024;
const MAX_ENTRIES = 35;
const MAX_CACHE_ENTRIES = 64;
const unavailable: Readonly<Bulletin> = { state: "unavailable", checkedAt: null, alerts: [] };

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

/**
 * Fetch only the official Andhra Pradesh index and its fully qualified CAP entries.
 * A partial read is an unavailable bulletin, not a claim of no warnings.
 */
export async function fetchBulletin(fetcher: Fetcher = fetch, now: Date = new Date()): Promise<Bulletin> {
  const timeout = AbortSignal.timeout(12_000);
  const controller = new AbortController();
  const signal = AbortSignal.any([timeout, controller.signal]);
  let cache = caches.get(fetcher);
  if (!cache) { cache = new Map(); caches.set(fetcher, cache); }
  try {
    const index = await readOfficial(SACHET_ANDHRA_FEED, fetcher, signal, cache, true);
    const urls = parseIndex(index);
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
    return { state: "ok", checkedAt: now.toISOString(), alerts: resolveAlerts(groups.flat(), now) };
  } catch {
    controller.abort();
    return { ...unavailable, alerts: [] };
  }
}
