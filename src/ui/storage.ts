// Preferences live in localStorage; a private window or a bad value falls back quietly.
export function stored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(`schedgen.${key}`);
    return value === null ? fallback : (JSON.parse(value) as T);
  } catch {
    return fallback;
  }
}

export function store(key: string, value: unknown): void {
  try {
    localStorage.setItem(`schedgen.${key}`, JSON.stringify(value));
  } catch {
    // Storage is optional.
  }
}
