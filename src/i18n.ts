import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';
import de from './locales/de.yml';
import en from './locales/en.yml';

export async function setupI18n(language: string): Promise<void> {
  await i18n.use(initReactI18next).init({
    resources: {de: {translation: de}, en: {translation: en}},
    lng: language,
    fallbackLng: 'en',
    interpolation: {escapeValue: false},
  });
  document.documentElement.lang = i18n.resolvedLanguage ?? 'en';
}

// An edited translation shows up without a reload.
if (import.meta.hot) {
  import.meta.hot.accept(['./locales/de.yml', './locales/en.yml'], (modules) => {
    for (const [index, language] of ['de', 'en'].entries()) {
      const translation: unknown = modules[index]?.default;
      if (translation !== undefined) {
        i18n.addResourceBundle(language, 'translation', translation, true, true);
      }
    }
    void i18n.changeLanguage(i18n.language);
  });
}
