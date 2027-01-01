// The page whose Save was pressed before the reader was signed in, kept while
// they're at Google so it's saved when they come back.
const KEY = "wiki-save";

export function rememberPressed(path: string) {
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    /* storage is off: they press Save again */
  }
}

export function takePressed(): string | null {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return path;
  } catch {
    return null;
  }
}
