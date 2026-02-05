import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const helpModules = import.meta.glob('./locales/*/help.json', { eager: true });

function buildResources() {
  const resources: Record<string, { help: Record<string, unknown> }> = {};
  for (const [path, module] of Object.entries(helpModules)) {
    const match = path.match(/\.\/locales\/([^/]+)\/help\.json$/);
    if (!match) continue;
    const lang = match[1];
    const data = (module as { default: Record<string, unknown> }).default;
    resources[lang] = { help: data };
  }
  return resources;
}

export const resources = buildResources();
export const availableLanguages = Object.keys(resources);

const STORAGE_KEY = 'gv_lang';

export function getStoredLanguage() {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem(STORAGE_KEY);
}

export function setStoredLanguage(lang: string) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, lang);
}

export function setLanguage(lang: string) {
  if (!resources[lang]) {
    throw new Error(`Language not loaded: ${lang}`);
  }
  setStoredLanguage(lang);
  return i18n.changeLanguage(lang);
}

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: getStoredLanguage() ?? 'en',
    fallbackLng: 'en',
    defaultNS: 'help',
    interpolation: { escapeValue: false }
  });

export default i18n;
