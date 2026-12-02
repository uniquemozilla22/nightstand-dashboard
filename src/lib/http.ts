export function normalizeHttpUrl(input: string, options?: { stripSearch?: boolean }): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error('Enter a full URL, including http:// or https://.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Use an http:// or https:// URL.');
  }
  if (url.username || url.password) {
    throw new Error('Remove any username or password from the URL.');
  }
  url.hash = '';
  if (options?.stripSearch) url.search = '';
  const path = url.pathname.replace(/\/$/, '');
  return `${url.origin}${path}`;
}

export async function request(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs = 12_000, ...rest } = init;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...rest,
      signal: ctrl.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('The request timed out.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
