import { getCoastalDistrict, type CoastalDistrict } from "../../../lib/coast";
import type { DistrictWeather } from "../../../lib/weather";

export const runtime = "nodejs";
export const maxDuration = 10;

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;
const IST_OFFSET = 330 * MINUTE;
const CACHE_DURATION = 5 * MINUTE;
const MAX_MODEL_AGE = 45 * MINUTE;

interface CachedForecast {
  forecast: DistrictWeather;
  expiry: number;
}

type OpenMeteoForecast = {
  current?: { time?: number; temperature_2m?: number; weather_code?: number };
  daily?: { time?: number[]; temperature_2m_max?: number[]; temperature_2m_min?: number[] };
};

const cache = new Map<string, CachedForecast>();
const pending = new Map<string, Promise<CachedForecast>>();

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

async function fetchForecast(district: CoastalDistrict): Promise<CachedForecast> {
  const [latitude, longitude] = district.coordinates;
  const source = new URL(FORECAST_URL);
  source.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,weather_code",
    daily: "temperature_2m_max,temperature_2m_min",
    temperature_unit: "celsius",
    timezone: "Asia/Kolkata",
    timeformat: "unixtime",
    forecast_days: "1",
  }).toString();
  const response = await fetch(source, {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7 * SECOND),
  });
  if (!response.ok) throw new Error("Weather data unavailable");
  const data = await response.json() as OpenMeteoForecast;
  const time = data.current?.time;
  const temperature = data.current?.temperature_2m;
  const code = data.current?.weather_code;
  const today = data.daily?.time?.[0];
  const high = data.daily?.temperature_2m_max?.[0];
  const low = data.daily?.temperature_2m_min?.[0];
  if (!isFiniteNumber(temperature) || !isFiniteNumber(high) || !isFiniteNumber(low) || low > high ||
    !isFiniteNumber(code) || !Number.isInteger(code) || !isFiniteNumber(time) || !isFiniteNumber(today)) {
    throw new Error("Incomplete weather data");
  }
  const now = Date.now();
  const localMidnight = Math.floor((now + IST_OFFSET) / DAY) * DAY - IST_OFFSET;
  const modelTime = time * SECOND;
  if (modelTime < now - MAX_MODEL_AGE || modelTime > now + 5 * MINUTE || today * SECOND !== localMidnight) {
    throw new Error("Weather data timestamp is outside the current period");
  }
  return {
    forecast: { district: district.id, temperature, high, low, code, modelTime: new Date(modelTime).toISOString() },
    expiry: Math.min(now + CACHE_DURATION, localMidnight + DAY, modelTime + MAX_MODEL_AGE),
  };
}

async function getForecast(district: CoastalDistrict): Promise<CachedForecast> {
  const previous = cache.get(district.id);
  if (previous && previous.expiry > Date.now()) return previous;
  const existing = pending.get(district.id);
  if (existing) return existing;
  const request = fetchForecast(district).then((result) => {
    cache.set(district.id, result);
    return result;
  }).finally(() => pending.delete(district.id));
  pending.set(district.id, request);
  return request;
}

export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.getAll("district");
  const district = requested.length === 1 ? getCoastalDistrict(requested[0]) : undefined;
  if (!district) {
    return Response.json({ state: "unavailable" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const { forecast, expiry } = await getForecast(district);
    const freshness = Math.max(0, Math.floor((expiry - Date.now()) / SECOND));
    return Response.json({ state: "ok", ...forecast }, {
      headers: { "Cache-Control": "no-store", "Vercel-CDN-Cache-Control": `public, s-maxage=${freshness}` },
    });
  } catch {
    return Response.json({ district: district.id, state: "unavailable" }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
