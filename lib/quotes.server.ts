/** 빌드할 때만 씁니다. public/quotes를 읽어 첫 HTML에 원문을 넣습니다. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QuoteFile } from './types';

export function readQuotes(slug: string): QuoteFile | null {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), 'public', 'quotes', `${slug}.json`), 'utf8')) as QuoteFile;
  } catch {
    return null;
  }
}
