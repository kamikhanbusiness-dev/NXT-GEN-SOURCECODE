/** Storage object keys for customer uploads: exactly the shape the API issues, nothing else. */
export const QUOTE_UPLOAD_PATH_RE = /^quotations\/\d{4}-\d{2}\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/;

export const quoteUploadPath = (yearMonth: string, id: string, fileName: string) =>
  `quotations/${yearMonth}/${id}/${safeFileName(fileName)}`;

/** Keeps letters, digits, dot, dash, underscore; strips accents and path tricks; preserves the extension. */
export function safeFileName(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+/, '');
  return (base || 'file').slice(-120);
}
