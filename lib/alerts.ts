import { XMLParser, XMLValidator } from "fast-xml-parser";

export const SACHET_PORTAL = "https://sachet.ndma.gov.in/CapFeed";
export const SACHET_ANDHRA_FEED = "https://sachet.ndma.gov.in/cap_public_website/rss/rss_andhra.xml";
const CAP_DETAIL = "https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile";
const parser = new XMLParser({ removeNSPrefix: true, parseTagValue: false, ignoreAttributes: true });

export interface Alert {
  id: string;
  title: string;
  issuer: string;
  issuedAt: string;
  expiresAt: string;
  areas: string[];
  url: string;
  language?: string;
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

/** SACHET returns either RSS or its server-rendered RSS list at this URL. */
export function parseIndex(body: string): string[] {
  const input = body.trim();
  let links: string[];
  if (/^<html(?:\s|>)/i.test(input)) {
    // Match the observed transformed feed, not generic portal, edge, or challenge HTML.
    if (!/<a\s+href="https:\/\/sachet\.ndma\.gov\.in\/cap_public_website\/rss\/rss_andhra\.xml"\s*>\s*Andhra Pradesh:\s*CAP Disaster Alert Feeds\s*<\/a>/i.test(input)
      || !/<dl(?:\s|>)[\s\S]*<\/dl>/i.test(input) || !/<\/html>$/i.test(input)) {
      throw new Error("Unknown official feed view");
    }
    const entries = [...input.matchAll(/<dd\b[^>]*>([\s\S]*?)<\/dd>/gi)];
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
    if (!channel || !/\bAndhra\s+Pradesh\b/i.test(field(channel.title))) {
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
interface Info { title: string; language?: string; effective: string; expiresAt: string; areas: string[] }
export interface CapAlert extends MessageKey {
  type: "Alert" | "Update" | "Cancel";
  references: MessageKey[];
  info: Info[];
  url: string;
}

function isVizag(description: string): boolean {
  const names = description.normalize("NFKC").toLowerCase().replace(/\s+districts?\s+of\s+andhra\s+pradesh\.?\s*$/u, "");
  return names.split(/\s*(?:[,;]|\band\b|&)\s*/u).some((value) => {
    const name = value.trim().replace(/\s+district\.?$/u, "");
    return name === "visakhapatnam" || name === "విశాఖపట్నం" || name === "విశాఖపట్నం జిల్లా";
  });
}

function readInfo(value: unknown, issuedAt: string): Info | null {
  const item = object(value);
  if (!item) return null;
  const areas = list(item.area).map((area) => clean(field(object(area)?.areaDesc)))
    .filter((description) => description.length > 0);
  if (!areas.some(isVizag)) return null;
  const expiresAt = date(item.expires);
  const effective = field(item.effective) ? date(item.effective) : issuedAt;
  const title = clean(field(item.headline) || field(item.event));
  if (!expiresAt || !effective || expiresAt <= effective || expiresAt <= issuedAt || !title || title.length > 1200
    || areas.some((area) => area.length > 700)) throw new Error("Incomplete Vizag CAP alert");
  const language = field(item.language);
  return { title, effective, expiresAt, areas, ...(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,4}$/.test(language) ? { language } : {}) };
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

export function resolveAlerts(messages: CapAlert[], now: Date): Alert[] {
  const current = now.toISOString();
  const known = messages.filter((message) => message.issuedAt <= current);
  const superseded = new Set(known.flatMap((message) => message.type === "Alert" ? [] : message.references
    .filter((reference) => reference.issuedAt <= message.issuedAt).map(key)));
  const seen = new Set<string>();
  const alerts: Alert[] = [];
  for (const message of known.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))) {
    const messageKey = key(message);
    if (message.type === "Cancel" || superseded.has(messageKey) || seen.has(messageKey)) continue;
    const matching = message.info.filter((info) => info.effective <= current && info.expiresAt > current);
    const best = matching.find((info) => info.language?.toLowerCase().startsWith("en")) ?? matching[0];
    if (!best) continue;
    seen.add(messageKey);
    const { id, issuer, issuedAt, url } = message;
    const { title, expiresAt, areas, language } = best;
    alerts.push({ id, issuer, issuedAt, url, title, expiresAt, areas, ...(language ? { language } : {}) });
  }
  return alerts;
}
