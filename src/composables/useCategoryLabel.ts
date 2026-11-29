import { useI18n } from 'vue-i18n'

/** Readable category names ("Youth A") for the selectors; the code itself when there is no translation */
export function useCategoryLabel() {
  const { t, te } = useI18n()
  function categoryLabel(code: string): string {
    const key = `common.scheduleCategories.${code}`
    return te(key) ? t(key) : code
  }
  return { categoryLabel }
}