import { bn } from './locales/bn';
import { en, type Copy } from './locales/en';
import { gu } from './locales/gu';
import { hi } from './locales/hi';
import { kn } from './locales/kn';
import { kok } from './locales/kok';
import { ml } from './locales/ml';
import { mr } from './locales/mr';
import { or } from './locales/or';
import { ta } from './locales/ta';
import { te } from './locales/te';

type Locale = { name: string; locale: string; font: string };

export const locales = {
  en: { name: 'English', locale: 'en-IN', font: 'Georgia' },
  gu: { name: 'ગુજરાતી', locale: 'gu-IN', font: 'Noto Sans Gujarati' },
  mr: { name: 'मराठी', locale: 'mr-IN', font: 'Noto Sans Devanagari' },
  kok: { name: 'कोंकणी', locale: 'kok-IN', font: 'Noto Sans Devanagari' },
  kn: { name: 'ಕನ್ನಡ', locale: 'kn-IN', font: 'Noto Sans Kannada' },
  ml: { name: 'മലയാളം', locale: 'ml-IN', font: 'Noto Sans Malayalam' },
  ta: { name: 'தமிழ்', locale: 'ta-IN', font: 'Noto Sans Tamil' },
  te: { name: 'తెలుగు', locale: 'te-IN', font: 'Noto Sans Telugu' },
  or: { name: 'ଓଡ଼ିଆ', locale: 'or-IN', font: 'Noto Sans Oriya' },
  bn: { name: 'বাংলা', locale: 'bn-IN', font: 'Noto Sans Bengali' },
  hi: { name: 'हिन्दी', locale: 'hi-IN', font: 'Noto Sans Devanagari' },
} as const satisfies Record<string, Locale>;

export type Lang = keyof typeof locales;

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && Object.hasOwn(locales, value);
}

export const copy: Record<Lang, Copy> = { en, gu, mr, kok, kn, ml, ta, te, or, bn, hi };
