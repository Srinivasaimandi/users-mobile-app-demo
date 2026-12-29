import { isHidden } from '@/lib/user-options';

// Small CSV helpers (RFC 4180: fields with commas, quotes or line breaks are in
// double quotes, "" is a quote inside). The server does the real parsing.

/** Splits CSV text into records, each kept as its raw text (line breaks inside quotes stay in their record) */
export function splitRecords(text: string): string[] {
  const records: string[] = [];
  let start = 0;
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === '\n' || ch === '\r')) {
      if (i > start) records.push(text.slice(start, i));
      if (ch === '\r' && text[i + 1] === '\n') i++;
      start = i + 1;
    }
  }
  if (start < text.length) records.push(text.slice(start));
  return records.filter((record) => record.trim() !== '');
}

/**
 * The web app never shows the built-in admin, so it never exports it either.
 * The server's export has it when no ids are given: take its row out.
 * An id is never quoted, so a record starting "0," is that user.
 */
export function withoutHiddenUsers(csv: string): { csv: string; removed: number } {
  const [header, ...rows] = splitRecords(csv.replace(/^\uFEFF/, ''));
  if (!header) return { csv, removed: 0 };
  const kept = rows.filter((row) => {
    const id = /^(\d+),/.exec(row);
    return !(id && isHidden(Number(id[1])));
  });
  return { csv: `${[header, ...kept].join('\r\n')}\r\n`, removed: rows.length - kept.length };
}

