import { useAppStore } from '@renderer/store/useAppStore'
import { TRANSLATIONS } from './translations'

export function useTranslation() {
  const language = useAppStore((state) => state.settings.language)
  return {
    t: TRANSLATIONS[language] ?? TRANSLATIONS.en,
    language
  }
}

