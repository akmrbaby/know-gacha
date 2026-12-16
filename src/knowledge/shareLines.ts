// Widths in em. Keep English words together when possible and avoid orphan punctuation.
export function shareLines(text: string, limit: number) {
  const lines: string[] = [];
  let line = '';
  const width = (value: string) => Array.from(value).reduce((sum, ch) =>
    sum + (/[il.,' ]/.test(ch) ? 0.32 : /[a-z0-9]/.test(ch) ? 0.59 : /[A-Z]/.test(ch) ? 0.79 : 1), 0);
  for (const part of text.match(/[A-Za-z0-9'-]+|[ァ-ヺー]{2,9}|./gu) ?? []) {
    if (line && width(line + part) > limit && !/^[?!？。、」,.)]/.test(part)) {
      lines.push(line.trim());
      line = '';
    }
    if (line || part !== ' ') line += part;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}
