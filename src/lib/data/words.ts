export interface Word {
  en: string;
  cz: string;
  emoji: string;
  ipa?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  words: Word[];
}

/** Load categories from words.json. */
export async function loadCategories(): Promise<Category[]> {
  const resp = await fetch('/words.json');
  const data = await resp.json();
  if (Array.isArray(data) && data.length > 0) {
    console.log(`📚 Načteno ${data.length} kategorií z words.json`);
    return data as Category[];
  }
  throw new Error('words.json je prázdný nebo má špatný formát');
}
