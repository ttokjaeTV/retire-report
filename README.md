# 내 노후 한 장 리포트 · 똑재TV (투자 Tool 멤버십)

나이·생활비·자산·국민연금을 넣으면 자금 수명, 소득 공백기, 연금 세금·건보료, 꺼내 쓰는 순서를 한 장으로 정리하고 PDF로 저장하는 리포트.

- 사이트: https://ttokjaetv.github.io/retire-report/
- 계산: 노후 자금 고갈 시뮬레이터(ttokjaeTV/retire-drawdown) 엔진을 **커밋 고정 주소**(jsDelivr `@92e0fb4…/src/engine.js`)로 그대로 불러 쓴다. 1인 · 수익률 직접 입력 · 보정 없음으로 같은 값을 넣으면 시뮬레이터와 결과가 같다(2026-10-24 대조: 고갈 나이·은퇴 자산·세금·건보료 합계 일치). 엔진을 바꾸면 이 주소의 커밋 번호를 올린다.
- 리포트에서 만든 '고갈 시뮬레이터에서 자세히' 링크는 같은 값을 주소로 넘긴다.
- 멤버십: 리포트 영역에 `data-member="내 노후 한 장 리포트"`, 인쇄 버튼은 `TJLock.allow`. member-lock.js 스위치가 꺼져 있으면 누구나 볼 수 있다.
- 내 정보 이어쓰기(허브 profile-v1.js)로 나이·생활비·자산·국민연금을 채우고 저장한다.
- 인쇄: A4 한 장(@media print). 입력·안내는 숨기고 리포트만 찍는다.

## 수정하는 법
`src/`를 고친 뒤 `python src/build.py` → `index.html` 생성. 시험은 `node src/test.js`(rules·calc-v1·retire-drawdown 엔진을 페이지와 같은 버전으로 불러 돌림).
