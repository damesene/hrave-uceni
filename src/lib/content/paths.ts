/** Where content lives under static/ (served from the site root). */
export const CONTENT = {
  englishWords: (grade: number) => `/content/grade-${grade}/english/words.json`,
  cauldron: '/content/shared/cauldron.json',
  trainIncidents: '/content/shared/train-incidents.json',
  dictionary: '/content/shared/dictionary.json',
} as const;
