// 내 노후 한 장 리포트 시험 — 페이지가 부르는 rules.js·calc-v1.js·retire-drawdown 엔진(커밋 고정)을 브라우저처럼 전역으로 두고 리포트 함수를 돌린다.
// 허브·retire-drawdown clone(위쪽 폴더)을 먼저 찾고, 없으면 고정 주소에서 받는다.
const fs = require('fs'), path = require('path'), vm = require('vm');
const page = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const get = url => require('child_process').execFileSync(process.execPath, ['-e',
  `fetch(${JSON.stringify(url)}).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => process.stdout.write(t))`]).toString();
function local(repo, rel) {
  for (let d = __dirname, i = 0; i < 6; i++, d = path.dirname(d)) { const f = path.join(d, repo, rel); if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8'); }
  return null;
}
const rulesRel = page.match(/rules\/v[\d.]+\/rules\.js/)[0], calcRel = page.match(/rules\/calc-v\d+\.js/)[0];
const rdM = page.match(/gh\/ttokjaeTV\/retire-drawdown@([0-9a-f]{40})\/src\/engine\.js/);
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
const run = (src, name) => vm.runInContext(src, ctx, { filename: name });
const asModule = src => `(function(){ const module = { exports: {} }; ${src}\n; return module.exports; })()`;
ctx.TTOKJAE_RULES = run(asModule(local('ttokjaetv.github.io', rulesRel) || get('https://ttokjaetv.github.io/' + rulesRel)), 'rules');
ctx.TTOKJAE_CALC = run(asModule(local('ttokjaetv.github.io', calcRel) || get('https://ttokjaetv.github.io/' + calcRel)), 'calc');
// 엔진은 페이지와 같은 커밋으로: 이웃 clone이 그 커밋이면 그 파일, 아니면 jsDelivr
let eng = null;
try { const rd = path.join(__dirname, '..', '..', 'retire-drawdown');
  if (require('child_process').execFileSync('git', ['-C', rd, 'rev-parse', 'HEAD']).toString().trim() === rdM[1]) eng = fs.readFileSync(path.join(rd, 'src', 'engine.js'), 'utf8'); } catch (e) {}
if (!eng) eng = get(`https://cdn.jsdelivr.net/gh/ttokjaeTV/retire-drawdown@${rdM[1]}/src/engine.js`);
run(eng.replace(/if \(typeof module !== 'undefined'\)[\s\S]*$/, ''), 'rd-engine');
run(fs.readFileSync(path.join(__dirname, 'report.js'), 'utf8').replace(/if \(typeof module[^\n]*\n/, ''), 'report');

let fail = 0, n = 0;
const ok = (name, c) => { n++; if (!c) { fail++; console.log('✗ ' + name); } };
const M = 1e4, R = ctx.TTOKJAE_RULES;
const base = { age: 53, retireAge: 60, endAge: 95, inf: 2.5, spend: 300 * M, rrPre: 6, rrPost: 4, sev: 20000 * M, sevYears: 25, tc: 6000 * M, ntc: 1000 * M,
  isa: 3000 * M, cash: 2000 * M, ctc: 900 * M, cisa: 600 * M, nps: 140 * M, npsAge: null, house: 40000 * M, multi: false, dep: false };
ctx.base = base; ctx.Y = 2026;
const r = vm.runInContext(`(() => { const p = rpParams(base, TTOKJAE_RULES, Y); const res = simulate(p); const m = maxSpend(p); return { p, res, S: rpSummary(p, res, m, TTOKJAE_RULES) }; })()`, ctx);
ok('1인', r.p.persons.length === 1);
ok('연금계좌 납입 상한', vm.runInContext(`rpParams({ ...base, ctc: 5e8 }, TTOKJAE_RULES, Y).persons[0].cTc`, ctx) === R.PENSION_SAVINGS.contributionLimit);
ok('점검 6개', r.S.checks.length === 6);
ok('은퇴 7년 뒤', r.S.yrs === 7);
ok('국민연금 시작 나이 = 법정 나이', r.S.npsStart === ctx.TTOKJAE_CALC.bind(R).nps.startAge(2026 - 53));
ok('공백기', r.S.gap === Math.max(0, r.S.npsStart - 60));
ok('최대 생활비 > 0', r.S.maxS > 0);
ok('고갈 판정과 최대 생활비 일관', (r.res.depleteT == null) === (r.S.maxS >= r.p.spend - 1));
const poor = vm.runInContext(`(() => { const p = rpParams({ ...base, sev: 0, tc: 0, ntc: 0, isa: 0, cash: 1e7, ctc: 0, cisa: 0, spend: 5e6 }, TTOKJAE_RULES, Y); const res = simulate(p); return rpSummary(p, res, maxSpend(p), TTOKJAE_RULES); })()`, ctx);
ok('적은 자산이면 고갈', poor.deplAge != null && poor.checks[0].lv === 'bad');
console.log(`기본 예시: 은퇴 자산 ${Math.round(r.S.retireAssets / M)}만 · 고갈 ${r.res.deplAge ?? '없음'} · 최대 월 ${Math.round(r.S.maxS / M)}만 · 세금 ${Math.round(r.S.taxSum / M)}만 · 건보료 ${Math.round(r.S.nhSum / M)}만`);
console.log(fail ? `실패 ${fail}/${n}` : `ALL PASS (${n}개)`);
process.exit(fail ? 1 : 0);
