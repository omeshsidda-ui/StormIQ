export interface DistrictWeather {
  district: string;
  temperature: number;
  high: number;
  low: number;
  code: number;
  modelTime: string;
}

export const OPEN_METEO = "https://open-meteo.com/";

export function weatherCondition(code: number) {
  switch (code) {
    case 0: return "clear";
    case 1:
    case 2: return "partlyCloudy";
    case 3: return "cloudy";
    case 45:
    case 48: return "fog";
    case 51:
    case 53:
    case 55:
    case 56:
    case 57: return "drizzle";
    case 61:
    case 63:
    case 65:
    case 66:
    case 67: return "rain";
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86: return "snow";
    case 80:
    case 81:
    case 82: return "showers";
    case 95:
    case 96:
    case 99: return "thunderstorm";
    default: return "unknown";
  }
}
