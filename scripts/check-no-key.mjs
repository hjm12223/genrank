// 저장소와 빌드 결과에 GenRank 키(grk_...)가 없는지 확인합니다. 배포 전에 실행하세요.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const skip = new Set(['node_modules', '.git', '.env.local', '.env']);
const hits = [];
function walk(dir) {
  for (const f of readdirSync(dir)) {
    if (skip.has(f)) continue;
    const p = join(dir, f);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (s.size < 5_000_000 && /grk_[A-Za-z0-9]{8,}/.test(readFileSync(p, 'utf8'))) hits.push(p);
  }
}
walk('.');
if (hits.length) {
  console.error('키로 보이는 문자열이 있습니다:\n' + hits.join('\n'));
  process.exit(1);
}
console.log('키 없음: 확인 완료');
