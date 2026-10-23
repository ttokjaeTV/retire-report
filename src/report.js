/* 내 노후 한 장 리포트 — 입력 → 노후 자금 고갈 시뮬레이터 엔진 입력(p) → 리포트 요약
 * 계산은 retire-drawdown 엔진(simulate·maxSpend)을 그대로 쓴다(커밋 고정 주소로 불러옴). 여기서는 숫자를 고르고 판정만 한다.
 * 금액 원 · 나이 만 나이. 제도 숫자는 rules.js(전역 TTOKJAE_RULES)에서 읽는다.
 *
 * rpParams(v, R): retire-drawdown readParams()의 '1인 · 수익률 직접 입력' 경우와 같은 p를 만든다(같은 입력이면 같은 결과).
 *   v = { age, retireAge, endAge, inf(%), spend(월), rrPre(%), rrPost(%), sev, sevYears, tc, ntc, isa, cash,
 *         ctc(연), cisa(연), nps(월), npsAge|null, house, multi, dep }
 */
function rpParams(v, R, year0) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const age = clamp(Math.round(v.age) || 53, 20, 90);
  const retireAge = clamp(Math.round(v.retireAge) || 60, age, 90);
  const endAge = clamp(Math.round(v.endAge) || 95, Math.max(retireAge + 1, 60), 110);
  const n = x => Math.max(0, +x || 0);
  return {
    year0, inf: clamp(+v.inf || 0, 0, 10) / 100, endAge,
    rPre: clamp((+v.rrPre || 0) / 100, -0.5, 0.3), rPost: clamp((+v.rrPost || 0) / 100, -0.5, 0.3),
    crash: false, nhOn: true, taxIndex: false, divPre: null, divPost: null,
    house: n(v.house), multi: !!v.multi, dep: !!v.dep,
    spend: n(v.spend), spendAge: 75, spend2: null,   // rules-ok: 시뮬레이터 '생활비 바꾸는 나이' 기본값(제도 아님, 생활비 변경은 끔)
    persons: [{
      age, retireAge, income: true,
      sev: n(v.sev), sevYears: Math.max(1, +v.sevYears || 0), sevMode: 'irp',
      tc: n(v.tc), ntc: n(v.ntc), isa: n(v.isa), cash: n(v.cash),
      cTc: Math.min(R.PENSION_SAVINGS.contributionLimit, n(v.ctc)), cIsa: Math.min(R.ISA.annualLimit, n(v.cisa)),
      nps: n(v.nps), npsAge: v.npsAge == null || v.npsAge === '' ? null : Math.round(+v.npsAge),
    }],
  };
}

/* 리포트 숫자와 점검 신호. res = simulate(p), maxS = maxSpend(p), R = rules */
function rpSummary(p, res, maxS, R) {
  const me = p.persons[0];
  const yrs = Math.max(0, me.retireAge - me.age);
  const ixRet = Math.pow(1 + p.inf, yrs);
  const draw = res.rows.filter(r => r.phase === 'draw');
  const first = draw[0] || null;
  const npsStart = res.npsStart[0], npsMon = res.npsMon[0];
  const gap = Math.max(0, npsStart - me.retireAge);
  // 공백기 생활비: 은퇴 첫해 생활비(명목)로 공백기 햇수만큼 (보수적으로 물가 상승은 시뮬레이터가 따로 반영)
  const gapNeed = first ? first.spend * gap : 0;
  // 은퇴할 때 바로 꺼낼 수 있는 돈: 예금·일반계좌 + ISA (연금계좌·퇴직금은 연금으로 받는 게 유리해 따로 본다)
  const quick = res.retireAssetsBy ? res.retireAssetsBy.reduce((a, b) => a + b.T + b.F, 0) : me.cash + me.isa;   // 은퇴할 때 예금·일반계좌 + ISA
  const withdrawRate = 0.04;   // rules-ok: 4% 룰 인출률(제도 아님, 현금흐름 역산 계산기 기본값과 같음)
  const need4 = p.spend * 12 * ixRet / withdrawRate;
  const sepYears = res.sum.compYears + res.sum.sepYears;   // 연금계좌 꺼내는 돈이 연 분리과세 기준을 넘긴 해
  const firstNhM = first ? first.nh / 12 : 0;
  const firstTax = first ? first.taxW + (first.pubTax || 0) + (first.taxDiv || 0) : 0;
  const ctcRoom = Math.max(0, R.PENSION_SAVINGS.creditLimitTotal - me.cTc);

  const sepMan = (R.PENSION.separateLimit / 1e4).toLocaleString('ko-KR');
  const pr = R.PENSION.rateByAge, pct = x => Math.round(x * 1000) / 10;
  const prTxt = `${pct(pr[0][1])}~${pct(pr[pr.length - 1][1])}%`, otherTxt = `${pct(R.PENSION.separateRate)}%`;
  const checks = [];
  checks.push(res.depleteT == null
    ? { lv: 'ok', t: '자금 수명', d: `계획한 ${p.endAge}세까지 버팁니다. 그때 금융자산이 남아요.` }
    : { lv: 'bad', t: '자금 수명', d: `만 ${res.deplAge}세에 금융자산이 바닥납니다. 그 뒤로는 공적연금만으로 생활해야 해요.` });
  if (gap > 0) checks.push(quick >= gapNeed
    ? { lv: 'ok', t: '소득 공백기', d: `은퇴 후 국민연금까지 ${gap}년. 예금·일반계좌·ISA로 공백기 생활비를 댈 수 있어요.` }
    : { lv: 'warn', t: '소득 공백기', d: `은퇴 후 국민연금까지 ${gap}년. 예금·일반계좌·ISA만으로는 모자라 연금계좌를 일찍 꺼내야 해요.` });
  else checks.push({ lv: 'ok', t: '소득 공백기', d: '은퇴하자마자 국민연금을 받아 소득 공백기가 없어요.' });
  checks.push(sepYears > 0
    ? { lv: 'warn', t: `연금 연 ${sepMan}만원 기준`, d: `연금계좌에서 기준을 넘겨 꺼내는 해가 ${sepYears}년 있어요. 넘는 해엔 종합과세와 ${otherTxt} 분리과세 중 적은 쪽으로 계산했어요.` }
    : { lv: 'ok', t: `연금 연 ${sepMan}만원 기준`, d: `연금계좌에서 꺼내는 돈이 해마다 기준 안이라 연금소득세(${prTxt})만 내요.` });
  checks.push(res.sum.nh > 0
    ? { lv: 'info', t: '건보료', d: `은퇴 첫해 지역 건보료가 월 약 ${Math.round(firstNhM / 1e4).toLocaleString('ko-KR')}만원 나와요. 계획 나이까지 합계에 넣어 계산했어요.` }
    : { lv: 'ok', t: '건보료', d: '피부양자로 남아 은퇴 후 건보료가 나오지 않는 것으로 계산됐어요.' });
  if (yrs > 0) checks.push(ctcRoom > 0
    ? { lv: 'info', t: '은퇴 전 절세', d: `연금저축·IRP에 해마다 ${Math.round(ctcRoom / 1e4).toLocaleString('ko-KR')}만원 더 넣으면 세액공제 한도를 채워요.` }
    : { lv: 'ok', t: '은퇴 전 절세', d: '연금저축·IRP 세액공제 한도를 해마다 채우고 있어요.' });
  checks.push(res.retireAssets >= need4
    ? { lv: 'ok', t: '필요 자산 (4% 룰)', d: `은퇴할 때 금융자산이 4% 룰 필요 자산보다 많아요.` }
    : { lv: 'warn', t: '필요 자산 (4% 룰)', d: `은퇴할 때 금융자산이 4% 룰 필요 자산보다 적어요. 다만 국민연금·연금계좌 세금까지 넣은 위 자금 수명이 더 정확한 판단이에요.` });

  return { me, yrs, ixRet, first, npsStart, npsMon, gap, gapNeed, quick, need4, withdrawRate, sepYears, firstNhM, firstTax, ctcRoom, checks,
    retireAssets: res.retireAssets, retireAssetsReal: res.retireAssets / ixRet, deplAge: res.deplAge, maxS,
    taxSum: res.sum.tax, nhSum: res.sum.nh, order: res.order };
}

if (typeof module !== 'undefined') module.exports = { rpParams, rpSummary };
