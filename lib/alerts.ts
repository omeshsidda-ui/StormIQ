import { XMLParser, XMLValidator } from "fast-xml-parser";
import { DEFAULT_DISTRICT_ID, getCoastalDistrict, matchesCoastalDistrict } from "./coast.ts";

export const SACHET_PORTAL = "https://sachet.ndma.gov.in/CapFeed";
const RSS_ROOT = "https://sachet.ndma.gov.in/cap_public_website/rss/rss_";
const FEED_TITLES = new Map([
  ["andaman", "Andaman and Nicobar Islands"],
  ["andhra", "Andhra Pradesh"],
  ["dadra", "Dadra and Nagar Haveli and Daman and Diu"],
  ["goa", "Goa"],
  ["gujarat", "Gujarat"],
  ["karnataka", "Karnataka"],
  ["kerala", "Kerala"],
  ["lakshadweep", "Lakshadweep"],
  ["maharashtra", "Maharashtra"],
  ["odisha", "Odisha"],
  ["puducherry", "Puducherry"],
  ["tamil", "Tamil Nadu"],
  ["west", "West Bengal"],
]);
export const SACHET_ANDHRA_FEED = RSS_ROOT + "andhra.xml";
const CAP_DETAIL = "https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile";
const parser = new XMLParser({ removeNSPrefix: true, parseTagValue: false, ignoreAttributes: true });

interface NoticeText {
  title: string;
  expiresAt: string;
  areas: string[];
  language?: string;
}

export interface Alert extends NoticeText {
  id: string;
  issuer: string;
  issuedAt: string;
  url: string;
  translations?: (NoticeText & { language: string })[];
}

type Dict = Record<string, unknown>;
const object = (value: unknown): Dict | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as Dict : undefined;
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : value === undefined ? [] : [value];
const field = (value: unknown): string => typeof value === "string" ? value.trim() : "";
const clean = (str: string) => str.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/gu, " ").trim();
function decodeXml(xml: string): Dict {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml) || XMLValidator.validate(xml) !== true) {
    throw new Error("Unsupported or malformed official XML");
  }
  const value = object(parser.parse(xml));
  if (!value) throw new Error("Missing official XML document");
  return value;
}

export function isOfficialCapUrl(url: string) {
  return url.length < 180
    && url.startsWith(CAP_DETAIL + "?identifier=")
    && /^\d{1,30}$/.test(url.slice(CAP_DETAIL.length + "?identifier=".length));
}

export function sachetFeedUrl(slug: string): string {
  if (!FEED_TITLES.has(slug)) throw new Error("Unknown official feed");
  return RSS_ROOT + slug + ".xml";
}

/** SACHET returns either RSS or its server-rendered RSS list at this URL. */
export function parseIndex(body: string, feedSlug = "andhra"): string[] {
  const feedUrl = sachetFeedUrl(feedSlug);
  const feedName = FEED_TITLES.get(feedSlug)!;
  const isFeedTitle = (name: string) => name.toLowerCase() === feedName.toLowerCase() ||
    name.toLowerCase() === (feedName + ": CAP Disaster Alert Feeds").toLowerCase();
  const input = body.trim();
  let links: string[];
  if (/^<html(?:\s|>)/i.test(input)) {
    const anchors = [...input.matchAll(/<a\s+href="([^"]+)"\s*>\s*([^<]+?)\s*<\/a>/gi)];
    const entriesView = input.match(/<dl\b[^>]*>([\s\S]*?)<\/dl>/i)?.[1];
    if (!anchors.some(([, url, title]) => url === feedUrl && isFeedTitle(clean(title)))
      || entriesView === undefined || !/<\/html>$/i.test(input)) {
      throw new Error("Unknown official feed view");
    }
    const entries = [...entriesView.matchAll(/<dd\b[^>]*>([\s\S]*?)<\/dd>/gi)];
    if ((entriesView.match(/<dd\b/gi)?.length ?? 0) !== entries.length) {
      throw new Error("Invalid official feed view");
    }
    links = entries.map((entry) => {
      const result = entry[1].match(/<a\s+href="([^"]+)"\s*>/i);
      if (!result) throw new Error("Missing official source link");
      return result[1];
    });
    // Don't interpret a malformed nonempty list as an empty bulletin.
    if (!entries.length && /FetchXMLFile|class="comments"/i.test(input)) throw new Error("Invalid official feed view");
  } else {
    const rss = object(decodeXml(input).rss);
    const channel = object(rss?.channel);
    if (!channel || !isFeedTitle(clean(field(channel.title)))) {
      throw new Error("Unexpected official RSS channel");
    }
    links = list(channel.item).map((item) => field(object(item)?.link));
  }
  if (links.some((url) => !isOfficialCapUrl(url))) throw new Error("Unexpected official source link");
  return [...new Set(links)];
}

function date(value: unknown): string | null {
  const input = field(value);
  const parts = input.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/);
  if (!parts) return null;
  const [, year, month, day, hour, minute, second] = parts;
  if (+year < 1900 || +month < 1 || +month > 12 || +day < 1 || +day > new Date(Date.UTC(+year, +month, 0)).getUTCDate()
    || +hour > 23 || +minute > 59 || +second > 59) return null;
  const time = Date.parse(input);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

interface MessageKey { id: string; issuer: string; issuedAt: string }
interface Area { description: string; districtCodes: string[] }
interface Info {
  title: string; language?: string; effective: string | null; expiresAt: string | null; areas: Area[];
}
export interface CapAlert extends MessageKey {
  type: "Alert" | "Update" | "Cancel";
  references: MessageKey[];
  info: Info[];
  url: string;
}

function readArea(value: unknown): Area {
  const area = object(value);
  const districtCodes = list(area?.geocode).flatMap((entry) => {
    const code = object(entry);
    const id = field(code?.value);
    return field(code?.valueName).toLowerCase() === "lgd district code" && /^\d{1,6}$/.test(id) ? [id] : [];
  });
  return { description: clean(field(area?.areaDesc)), districtCodes };
}

function readInfo(value: unknown, issuedAt: string): Info | null {
  const item = object(value);
  if (!item) return null;
  const areas = list(item.area).map(readArea);
  const expiresAt = date(item.expires);
  const effective = field(item.effective) ? date(item.effective) : issuedAt;
  const title = clean(field(item.headline) || field(item.event));
  // SACHET also publishes Telugu and Odia info blocks under these legacy tags.
  const tag = field(item.language);
  const language = tag === "TL" && /[\u0c00-\u0c7f]/u.test(title) ? "te"
    : tag === "OD" && /[\u0b00-\u0b7f]/u.test(title) ? "or"
    : tag;
  return { title, effective, expiresAt, areas, ...(/^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,4}$/i.test(language) ? { language } : {}) };
}

export function parseCap(xml: string, url: string): CapAlert | null {
  if (!isOfficialCapUrl(url)) throw new Error("Unexpected official source link");
  const root = object(decodeXml(xml).alert);
  if (!root) throw new Error("Missing official CAP alert");
  const status = field(root.status);
  const scope = field(root.scope);
  if (!["Actual", "Exercise", "System", "Test", "Draft"].includes(status)
    || !["Public", "Restricted", "Private"].includes(scope)) throw new Error("Missing or unknown CAP visibility");
  if (status !== "Actual" || scope !== "Public") return null;
  const type = field(root.msgType);
  if (type === "Ack" || type === "Error") return null;
  if (type !== "Alert" && type !== "Update" && type !== "Cancel") throw new Error("Unknown CAP message type");
  const id = field(root.identifier);
  const issuer = field(root.sender);
  const issuedAt = date(root.sent);
  if (!id || /[,\s]/.test(id) || id.length > 160 || !issuer || /[,\s]/.test(issuer) || issuer.length > 180 || !issuedAt) {
    throw new Error("Invalid official CAP identity");
  }
  const referenceText = field(root.references);
  if (type !== "Alert" && !referenceText) throw new Error("CAP update or cancellation has no references");
  const references: MessageKey[] = type === "Alert" ? [] : referenceText.split(/\s+/).map((reference) => {
    const [issuer, id, sent, extra] = reference.split(",");
    const referenceTime = date(sent);
    if (!issuer || !id || !referenceTime || extra !== undefined || referenceTime > issuedAt) {
      throw new Error("CAP update or cancellation has an invalid reference");
    }
    return { issuer, id, issuedAt: referenceTime };
  });
  return { id, issuer, issuedAt, type, references, url, info: list(root.info).flatMap((value) => {
    const info = readInfo(value, issuedAt);
    return info ? [info] : [];
  }) };
}

const key = ({ id, issuer, issuedAt }: MessageKey) => JSON.stringify([issuer, id, issuedAt]);

export function resolveAlerts(messages: CapAlert[], now: Date, districtId = DEFAULT_DISTRICT_ID): Alert[] {
  const district = getCoastalDistrict(districtId);
  if (!district) throw new Error("Unknown coastal district");
  const current = now.toISOString();
  const known = messages.filter((message) => message.issuedAt <= current);
  const superseded = new Set(known.flatMap((message) => message.type === "Alert" ? [] : message.references
    .filter((reference) => reference.issuedAt <= message.issuedAt).map(key)));
  const seen = new Set<string>();
  const alerts: Alert[] = [];
  for (const message of known.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))) {
    const messageKey = key(message);
    if (message.type === "Cancel" || superseded.has(messageKey) || seen.has(messageKey)) continue;
    const matching = message.info.flatMap((info): NoticeText[] => {
      if (!info.areas.some(({ description, districtCodes }) =>
        district.lgdCode && districtCodes.length
          ? districtCodes.includes(district.lgdCode)
          : matchesCoastalDistrict(description, district),
      )) return [];
      const { title, effective, expiresAt, language } = info;
      const areas = info.areas.map(({ description }) => description).filter(Boolean);
      if (!expiresAt || !effective || expiresAt <= effective || expiresAt <= message.issuedAt || !title || title.length > 1200
        || !areas.length || areas.some((area) => area.length > 700)) throw new Error("Incomplete district CAP alert");
      return effective <= current && expiresAt > current ? [{ title, expiresAt, areas, ...(language ? { language } : {}) }] : [];
    });
    const best = matching.find((info) => info.language?.toLowerCase().split("-")[0] === "en") ?? matching[0];
    if (!best) continue;
    seen.add(messageKey);
    const { id, issuer, issuedAt, url } = message;
    const translations = matching.flatMap((info) => info !== best && info.language ? [{ ...info, language: info.language }] : []);
    alerts.push({ id, issuer, issuedAt, url, ...best, ...(translations.length ? { translations } : {}) });
  }
  return alerts;
}
