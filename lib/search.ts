import AsyncStorage from '@react-native-async-storage/async-storage';

export function formatFcfa(n: number): string {
  return `${Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, ' ')} FCFA`;
}

export const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const SYNONYMS: Record<string, string[]> = {
  telephone: ['phone', 'smartphone', 'iphone', 'samsung', 'mobile', 'android'],
  sac: ['sac a main', 'handbag', 'maroquinerie', 'pochette', 'portefeuille'],
  chaussure: ['basket', 'baskets', 'sneaker', 'sneakers', 'escarpin', 'mocassin'],
  montre: ['watch', 'chrono'],
  vetement: ['habit', 'tenue', 'robe', 'ensemble', 'mode', 'style'],
  parfum: ['fragrance', 'senteur', 'eau de parfum'],
  bijou: ['bijoux', 'collier', 'boucle', 'bague', 'bracelet', 'orque'],
  telephone: ['iphone'],
  maison: ['salon', 'canape', 'meuble', 'deco', 'decoration', 'interieur'],
};

export function expandQuery(q: string): string[] {
  const base = normalize(q.trim());
  const terms = new Set<string>(base.split(/\s+/).filter(Boolean));
  for (const [root, syn] of Object.entries(SYNONYMS)) {
    if (terms.has(root) || syn.some((s) => base.includes(s))) {
      terms.add(root);
      syn.forEach((s) => terms.add(s));
    }
  }
  if (terms.has('iphone')) terms.add('telephone');
  return Array.from(terms);
}

export function relevanceScore(product: { title: string; description: string; location: string }, query: string): number {
  const t = normalize(product.title);
  const d = normalize(product.description);
  const terms = expandQuery(query);
  let score = 0;
  for (const term of terms) {
    if (t.includes(term)) score += 5;
    if (d.includes(term)) score += 2;
  }
  return score;
}

export function typoMatch(text: string, term: string): boolean {
  if (text.includes(term)) return true;
  const dist = (a: string, b: string): number => {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++)
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[m][n];
  };
  return text.split(/\s+/).some((w) => dist(w, term) <= 1 && term.length >= 4);
}

export async function cacheSet(key: string, value: string) {
  try {
    await AsyncStorage.setItem(`achatia_cache_${key}`, value);
  } catch {}
}

export async function cacheGet(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(`achatia_cache_${key}`);
  } catch {
    return null;
  }
}

export const CITIES = ['Cotonou', 'Porto-Novo', 'Abomey-Calavi', 'Ouidah', 'Bohicon', 'Parakou', 'Djougou'];
