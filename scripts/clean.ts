/** GenRank 목록에서 추천에 쓰면 안 되는 항목을 거르고 이름을 하나로 맞추는 규칙. 내용은 data/overrides.json에 있습니다. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Category } from '../lib/types';

type Overrides = {
  exclude: { id?: string; name?: string; namePattern?: string; category?: Category; reason: string }[];
  rename: { id?: string; name?: string; to: string }[];
  questionFilters: Record<string, { keepNamePattern?: string; dropNamePattern?: string }>;
};
const overrides = JSON.parse(readFileSync(resolve(import.meta.dirname, '../data/overrides.json'), 'utf8')) as Overrides;
export const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

export function excluded(id: string, name: string, category: Category) {
  return overrides.exclude.find(
    (r) =>
      (!r.category || r.category === category) &&
      ((r.id && r.id === id) ||
        (r.name && norm(r.name) === norm(name)) ||
        (r.namePattern && new RegExp(r.namePattern, 'i').test(name))),
  );
}
export function displayName(id: string, name: string) {
  const r = overrides.rename.find((r) => (r.id && r.id === id) || (r.name && norm(r.name) === norm(name)));
  return r ? r.to : name;
}
export function questionKeeps(slug: string, name: string) {
  const f = overrides.questionFilters[slug];
  if (!f) return true;
  if (f.dropNamePattern && new RegExp(f.dropNamePattern, 'i').test(name)) return false;
  if (f.keepNamePattern && !new RegExp(f.keepNamePattern, 'i').test(name)) return false;
  return true;
}
