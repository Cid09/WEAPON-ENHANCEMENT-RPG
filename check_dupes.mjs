// 사용법: node tools/check_dupes.mjs   (game.js 최상위 중복 선언 + 문법 검사)
// game.js를 수정/병합한 뒤 꼭 한 번 실행하세요. 중복 선언은 시작 버튼이 먹통이 되는 원인입니다.
import fs from 'node:fs';
const file=new URL('../game.js',import.meta.url);
const src=fs.readFileSync(file,'utf8');
const seen=new Map();let bad=0;
src.split('\n').forEach((line,i)=>{
  const m=line.match(/^(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/);
  if(!m)return;
  if(seen.has(m[1])){console.log(`중복 선언: ${m[1]}  (줄 ${seen.get(m[1])} 과 줄 ${i+1})`);bad++;}
  else seen.set(m[1],i+1);
});
console.log(bad?`❌ 중복 ${bad}건`:`✅ 중복 선언 없음 (최상위 선언 ${seen.size}개)`);
process.exit(bad?1:0);
