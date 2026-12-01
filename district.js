"use strict";

const get = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const group = groups.find(item => item.name === params.get("district")) ?? groups[0];
const periodOptions = [
  {year:"2025",label:"2025년 4분기"},
  {year:"2026",label:"2026년 2분기"}
];
const marketDescriptions = {
  3120103:"홍대입구역을 오가는 사람들과 주변의 문화 공간, 상점과 식당이 만나는 상권이에요.",
  3120104:"연남동 골목을 따라 카페와 식당, 개성 있는 소규모 상점이 이어지는 상권이에요.",
  3120102:"주거 골목과 큰길의 점포가 맞닿아 생활 수요와 방문 수요가 함께 흐르는 상권이에요.",
  3110564:"홍대입구역 3번 출구 주변으로 역 이용객과 인근 점포 방문이 이어지는 상권이에요.",
  3120031:"업무시설과 인쇄·공구 골목, 식당가가 가까이 이어지는 도심 상권이에요.",
  3120029:"사무실과 금융시설 사이로 식당과 오래된 골목 점포가 자리한 상권이에요.",
  3120026:"을지로입구역 주변 업무·금융 시설과 식당가가 모이는 도심 상권이에요.",
  3120033:"인쇄·조명·공구 점포와 식당이 이어지는 을지로의 생활·업무 상권이에요.",
  3120032:"충무로역 주변으로 사무실과 음식점, 인쇄·영상 관련 점포가 모인 상권이에요.",
  3120052:"성수역을 중심으로 업무 공간과 카페, 상점이 골목과 대로변에 함께 자리해요.",
  3110131:"성수동 골목을 따라 카페와 편집숍, 다양한 방문 목적의 점포가 모인 상권이에요.",
  3110137:"주거지와 학교 주변 생활 점포가 이어지는 동네 상권이에요.",
  3110134:"성수동 주거 골목과 주변의 소규모 점포가 만나는 생활 상권이에요.",
  3110132:"주민센터 주변 주거지와 생활 서비스 점포가 중심인 동네 상권이에요.",
  3120149:"여의도역을 오가는 직장인과 방문객, 인근 식당가가 만나는 업무 상권이에요.",
  3120150:"한강변의 업무·문화 시설과 주변 방문 수요가 함께 나타나는 여의도 상권이에요.",
  3120148:"공공기관과 업무시설, 주변 식당가를 오가는 사람들의 발걸음이 이어져요.",
  3120146:"병원 이용객과 인근 근무자, 생활 편의 점포가 함께하는 상권이에요.",
  3120145:"역 주변 상업시설과 시장, 식당가를 찾는 생활·방문 수요가 모이는 상권이에요.",
  3120189:"강남역을 중심으로 업무시설과 상점, 식당이 대로와 골목을 따라 이어지는 상권이에요.",
  3120197:"역삼역 주변 사무실과 식당, 편의 점포가 어우러진 업무 중심 상권이에요.",
  3120210:"업무시설과 식당가가 가까이 모여 출퇴근과 점심 시간대 이용이 이어지는 상권이에요.",
  3120198:"구 역삼세무서 일대의 업무·주거 공간과 식당, 생활 점포가 어우러진 상권이에요.",
  3110958:"역삼역 4번 출구 주변 사무실과 식당, 편의 점포 이용이 이어지는 상권이에요.",
  3001495:"대형 쇼핑·문화 시설과 석촌호수 주변 방문 수요가 함께 모이는 상권이에요.",
  3120225:"잠실새내역 주변 식당과 주거 생활 점포가 어우러져 저녁에도 활기를 띠는 상권이에요.",
  3120227:"쇼핑·문화 시설과 교통 거점을 이용하는 방문객이 모이는 잠실 중심 상권이에요.",
  3111011:"잠실나루역 주변 주거지와 생활 서비스 점포가 이어지는 동네 상권이에요.",
  3120226:"주거 골목과 소규모 식당, 생활 점포가 모여 있는 동네 상권이에요."
};
const stage = document.querySelector(".district-stage");
const districtHeading = document.querySelector(".district-heading");
const districtName = get("district-name");
const districtIntro = get("district-intro");
const journey = document.querySelector(".district-journey");
const carousel = get("district-carousel");
const analysis = get("analysis");
const satellites = get("satellites");
const periodSelector = get("period-selector");
const tooltip = get("metric-tooltip");
const panel = get("metric-panel");
const panelContent = get("metric-content");
const down = document.querySelector(".district-down");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const format = new Intl.NumberFormat("ko-KR");
const groupIndex = groups.indexOf(group);
const foundIndex = group.members.findIndex(member => member.id === Number(params.get("market")));
let current = foundIndex >= 0 ? foundIndex : group.name === "을지로" ? 1 : 0;
let carouselPosition = current;
let targetPosition = current;
const initialPosition = current;
let trackTilt = 0;
const planetOffsets = new WeakMap();
let settle;
let selectedPeriodIndex = 0;
let year = periodOptions[selectedPeriodIndex].year;
let progress = 0;
let animationTime = 0;
let previousFrame = 0;
let hovered;
let opened;
let pointerStart;
let ignoreClick = false;
let periodDrag;
let ignorePeriodClick = false;
let lastWheel = -Infinity;
let headerTimer;
let satelliteFadeTimer;
let width, height;
let carouselStep, trackRadiusX, trackRadiusY;
const planetTrack = document.querySelector(".planet-track");

function node(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const market = () => group.members[current];
const integer = value => value == null ? "자료 없음" : format.format(value);
const units = (value, suffix) => value == null ? "자료 없음" : integer(value) + suffix;
const compactWon = value => {
  if (value == null) return "자료 없음";
  if (value >= 1e8) return (value/1e8).toLocaleString("ko-KR",{maximumFractionDigits:1})+"억 원";
  if (value >= 1e4) return (value/1e4).toLocaleString("ko-KR",{maximumFractionDigits:1})+"만 원";
  return units(value,"원");
};
const timeLabels = ["00–06시","06–11시","11–14시","14–17시","17–21시","21–24시"];
const ageLabels = ["10대","20대","30대","40대","50대","60대 이상"];
const dayLabels = ["월요일","화요일","수요일","목요일","금요일","토요일","일요일"];
const definitions = {
  sales: ["추정매출","2025년 4분기 추정매출과 매출건수예요. 아래는 제공된 업종 중 매출 상위 항목이에요."],
  industry: ["주요 업종","이 상권에서 추정매출이 높은 업종이에요. 비중은 분기 추정매출을 기준으로 계산했어요."],
  transactions: ["매출건수","2025년 4분기에 집계된 매출건수예요. 총 추정매출도 함께 볼 수 있어요."],
  average: ["건당 추정매출","분기 추정매출을 매출건수로 나눈 값이에요."],
  share: ["1위 업종 매출 비중","매출이 가장 큰 업종이 전체 추정매출에서 차지하는 비중이에요."],
  coverage: ["제공 업종 수","첨부 자료에 매출이 기록된 업종 수예요. 업종별 점포 수와는 다른 지표예요."],
  foot: ["추정 유동인구","길 단위로 추정한 2026년 2분기 유동인구예요. 같은 사람이 여러 번 집계될 수 있어요."],
  hours: ["시간대별 유동인구","시간대별 추정 집계량이에요. 구간마다 길이가 다르므로 막대는 시간당 평균이 아닌 구간 전체 집계량을 보여줘요."],
  change: ["상권 변화지표","첨부 자료에서 제공하는 상권의 변화 분류예요. 운영 점포와 폐업 점포의 평균 영업기간을 함께 볼 수 있어요."],
  gender: ["성별 유동인구","원자료의 성별 분류에 따른 추정 유동인구예요."],
  age: ["연령대별 유동인구","연령대별로 추정한 유동인구의 분포예요."],
  weekday: ["요일별 유동인구","분기 동안 요일별로 집계한 추정 유동인구예요."]
};
const keysByYear = {
  "2025":["sales","industry","transactions","average","share","coverage"],
  "2026":["foot","hours","change","gender","age","weekday"]
};
const metricMarks = {
  sales:"₩", industry:"◔", transactions:"≡", average:"÷", share:"%", coverage:"⊞",
  foot:"✦", hours:"◷", change:"↗", gender:"◐", age:"⋮", weekday:"▦"
};
const metricButtons = new Map();
const planets = [];

function renderMarketHeading() {
  districtName.textContent = market().name;
  districtIntro.textContent = marketDescriptions[market().id] ?? (group.name+" 권역의 도로와 골목을 따라 여러 생활 점포가 이어지는 상권이에요.");
  document.title = market().name + " · " + group.name + " · 서울은 스크롤중";
}

function transitionMarketHeading() {
  clearTimeout(headerTimer);
  districtHeading.classList.add("is-changing");
  headerTimer=setTimeout(()=>{
    renderMarketHeading();
    requestAnimationFrame(()=>districtHeading.classList.remove("is-changing"));
  },180);
}

get("district-group-name").textContent = group.name;
renderMarketHeading();
get("district-compare").href = "compare.html?a="+market().id;
stage.style.setProperty("--accent",group.color);
stage.style.setProperty("--bubble-hue",bubbleHues[groupIndex]+"deg");

for (const [index, member] of group.members.entries()) {
  const planet = node("button","district-planet");
  planet.type = "button";
  planet.setAttribute("aria-label",member.name);
  planet.addEventListener("click", () => {
    if (ignoreClick) return;
    if (current === index) {
      if (progress < .65) scrollForAnalysis();
    } else changeMarket(planet);
  });
  const copy = planet.cloneNode(true);
  copy.tabIndex = -1;
  copy.setAttribute("aria-hidden","true");
  copy.addEventListener("click",()=>{ if (!ignoreClick) changeMarket(copy); });
  get("district-planets").append(planet,copy);
  planets.push([planet,copy]);
}

function positionPlanets() {
  const count = planets.length;
  const cos = Math.cos(trackTilt);
  const sin = Math.sin(trackTilt);
  stage.style.setProperty("--track-tilt",trackTilt+"rad");
  stage.style.setProperty("--bubble-roll",motion.matches ? "0deg" : (initialPosition-carouselPosition)*78+"deg");
  planets.forEach(([planet,copy],index) => {
    const difference = ((index-carouselPosition+count/2)%count+count)%count-count/2;
    [planet,copy].forEach((item,copyIndex) => {
      const offset = copyIndex ? difference + (difference <= 0 ? count : -count) : difference;
      const distance = Math.abs(offset);
      const x = offset*carouselStep;
      const normalized = Math.min(.98,Math.abs(x)/trackRadiusX);
      const y = trackRadiusY*(1-Math.sqrt(1-normalized**2));
      const scale = distance < 1 ? 1-.36*distance : Math.max(.26,.64-.24*(distance-1));
      const opacity = distance < 2 ? 1-.235*distance : Math.max(0,.53*(1-(distance-2)/.8));
      planetOffsets.set(item,offset);
      item.style.setProperty("--offset-x",(x*cos-y*sin)+"px");
      item.style.setProperty("--offset-y",(x*sin+y*cos)+"px");
      item.style.setProperty("--planet-scale",scale);
      item.style.setProperty("--planet-opacity",opacity);
      item.style.setProperty("--planet-z",Math.round(60-distance*10));
      item.style.setProperty("--planet-focus",Math.max(0,1-distance));
      item.style.pointerEvents = distance < 2.65 ? "" : "none";
      item.hidden = distance >= 2.8;
      if (!copyIndex) item.setAttribute("aria-current",String(index === current));
    });
  });
}

function selectPosition(position) {
  clearTimeout(satelliteFadeTimer);
  satellites.classList.add("is-changing");
  satelliteFadeTimer = setTimeout(()=>satellites.classList.remove("is-changing"),390);
  targetPosition = position;
  settle = {from:carouselPosition,tilt:trackTilt,start:performance.now(),duration:Math.min(960,660+140*Math.abs(position-carouselPosition))};
  if (motion.matches) { carouselPosition = position; trackTilt = 0; settle = undefined; }
  const next = ((position % planets.length) + planets.length) % planets.length;
  current = next;
  transitionMarketHeading();
  get("district-compare").href = "compare.html?a="+market().id;
  const url = new URL(location.href);
  url.searchParams.set("market",market().id);
  history.replaceState(null,"",url);
  positionPlanets();
  get("district-announcement").textContent = market().name;
  hideTooltip();
  if (opened) renderMetric(opened.dataset.metric);
}

function changeMarket(planet) {
  selectPosition(Math.round(carouselPosition+planetOffsets.get(planet)));
}

carousel.addEventListener("keydown",event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  selectPosition(targetPosition+(event.key === "ArrowRight" ? 1 : -1));
});
stage.addEventListener("wheel",event => {
  const delta = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
  if (Math.abs(delta) < 8 || (!event.shiftKey && Math.abs(delta) <= Math.abs(event.deltaY))) return;
  event.preventDefault();
  if (performance.now()-lastWheel < 270) return;
  lastWheel = performance.now();
  selectPosition(targetPosition+Math.sign(delta));
},{passive:false});
carousel.addEventListener("pointerdown",event => {
  if (event.button !== 0) return;
  pointerStart = {id:event.pointerId,x:event.clientX,y:event.clientY,position:carouselPosition,dragging:false,lastX:event.clientX,lastTime:event.timeStamp,velocity:0};
  ignoreClick = false;
});
carousel.addEventListener("dragstart",event=>event.preventDefault());
addEventListener("pointermove",event=>{
  if (pointerStart?.id !== event.pointerId) return;
  const dx = event.clientX-pointerStart.x;
  const dy = event.clientY-pointerStart.y;
  if (!pointerStart.dragging && Math.abs(dx) >= 6 && Math.abs(dx) > Math.abs(dy)) {
    pointerStart.dragging = true;
    pointerStart.position = carouselPosition + dx/carouselStep;
    settle = undefined;
    carousel.setPointerCapture(event.pointerId);
    carousel.classList.add("is-dragging");
  }
  if (!pointerStart.dragging) return;
  const elapsed = Math.max(1,event.timeStamp-pointerStart.lastTime);
  pointerStart.velocity = (event.clientX-pointerStart.lastX)/elapsed;
  pointerStart.lastX = event.clientX;
  pointerStart.lastTime = event.timeStamp;
  carouselPosition = pointerStart.position - dx/carouselStep;
  positionPlanets();
});
addEventListener("pointerup",event => {
  if (pointerStart?.id !== event.pointerId) return;
  const drag = pointerStart;
  pointerStart = undefined;
  if (!drag.dragging) return;
  carousel.classList.remove("is-dragging");
  ignoreClick = true;
  setTimeout(()=>{ ignoreClick = false; },0);
  const velocity = event.timeStamp-drag.lastTime < 100 ? drag.velocity : 0;
  const momentum = Math.max(-.38,Math.min(.38,velocity*100/carouselStep));
  selectPosition(Math.round(carouselPosition-momentum));
});
addEventListener("pointercancel",event=>{
  if (pointerStart?.id !== event.pointerId) return;
  if (pointerStart.dragging) selectPosition(Math.round(carouselPosition));
  pointerStart = undefined;
  carousel.classList.remove("is-dragging");
});

function scrollForAnalysis() {
  scrollTo({top:journey.offsetHeight-stage.clientHeight,behavior:motion.matches?"instant":"smooth"});
}
down.addEventListener("click",scrollForAnalysis);

function summary(key) {
  const member = market();
  const [sales,transactions,change, , , industries = []] = districtMetrics[member.id] ?? [];
  const peak = Math.max(...member.hours.filter(Number.isFinite));
  const topIndustry = industries.reduce((top,item)=>!top || item[1]>top[1] ? item : top,undefined);
  const demographic = districtDemographics[member.id] ?? [];
  const percentage = value=>value.toLocaleString("ko-KR",{maximumFractionDigits:1})+"%";
  const highest = (labels,values) => {
    const max = Math.max(...values.filter(Number.isFinite));
    return Number.isFinite(max) ? labels[values.indexOf(max)]+" · "+units(max,"명") : "자료 없음";
  };
  switch (key) {
    case "sales": return compactWon(sales);
    case "industry": return topIndustry?.[0] ?? "자료 없음";
    case "transactions": return units(transactions,"건");
    case "average": return sales != null && transactions > 0 ? units(Math.round(sales/transactions),"원") : "자료 없음";
    case "share": return sales > 0 && topIndustry ? percentage(topIndustry[1]*100/sales) : "자료 없음";
    case "coverage": return industries.length ? units(industries.length,"개 업종") : "자료 없음";
    case "foot": return units(member.total,"명");
    case "hours": return Number.isFinite(peak) ? timeLabels[member.hours.indexOf(peak)] + " · " + units(peak,"명") : "자료 없음";
    case "change": return change ?? "자료 없음";
    case "gender": return highest(["남성","여성"],demographic.slice(0,2));
    case "age": return highest(ageLabels,demographic.slice(2,8));
    case "weekday": return highest(dayLabels,demographic.slice(8,15));
  }
}

function hideTooltip() {
  hovered = undefined;
  tooltip.hidden = true;
}

function showTooltip(button) {
  hovered = button;
  const key = button.dataset.metric;
  tooltip.textContent = definitions[key][0] + "\n" + summary(key);
  tooltip.hidden = false;
  positionTooltip(button);
}

function positionTooltip(button) {
  const box = button.getBoundingClientRect();
  const stageBox = stage.getBoundingClientRect();
  tooltip.style.left = Math.max(8,Math.min(width - tooltip.offsetWidth - 8,box.right-stageBox.left+9))+"px";
  tooltip.style.top = Math.max(8,box.top-stageBox.top-tooltip.offsetHeight-5)+"px";
}

function addBars(chart,rows,formatValue=integer) {
  const valid = rows.filter(([,value])=>Number.isFinite(value));
  if (!valid.length) {
    chart.append(node("p","","이 상권에 제공된 세부 수치가 없어요."));
    return;
  }
  const largest = Math.max(1,...valid.map(([,value])=>value));
  for (const [label,value] of valid) {
    const row = node("div","bar-row");
    const track = node("span","track");
    const fill = node("i","");
    fill.style.width = Math.max(0,100*value/largest)+"%";
    track.append(fill);
    row.append(node("span","",label),track,node("span","",formatValue(value)));
    chart.append(row);
  }
}

function renderMetric(key) {
  const member = market();
  const selectedPeriod = periodOptions[selectedPeriodIndex];
  const [title,description] = definitions[key];
  const [sales,transactions, ,operating,closed, breakdown = []] = districtMetrics[member.id] ?? [];
  const industries = breakdown.toSorted((a,b)=>b[1]-a[1]).slice(0,5);
  const demographic = districtDemographics[member.id] ?? [];
  const chart = node("div","metric-chart");
  chart.setAttribute("aria-label",title+" 그래프");
  panelContent.replaceChildren(
    node("h2","",title),
    node("span","eyebrow",member.name+" · "+selectedPeriod.label),
    node("strong","total",summary(key)),node("p","",description)
  );
  if (key === "sales" || key === "transactions" || key === "coverage") {
    panelContent.append(node("p","",key === "sales" ? "매출건수 · "+units(transactions,"건") : "추정매출 · "+compactWon(sales)));
    addBars(chart,industries,compactWon);
  }
  if (key === "industry" || key === "share") {
    addBars(chart,sales > 0 ? industries.map(([label,value])=>[label,100*value/sales]) : [],
      value=>value.toLocaleString("ko-KR",{maximumFractionDigits:1})+"%");
  }
  if (key === "average") {
    chart.append(node("p","","추정매출 "+compactWon(sales)+" ÷ 매출건수 "+units(transactions,"건")));
  }
  if (key === "foot" || key === "hours") addBars(chart,timeLabels.map((label,index)=>[label,member.hours[index]]));
  if (key === "change") addBars(chart,[["운영",operating],["폐업",closed]],value=>units(value,"개월"));
  if (key === "gender") addBars(chart,[["남성",demographic[0]],["여성",demographic[1]]]);
  if (key === "age") addBars(chart,ageLabels.map((label,index)=>[label,demographic[index+2]]));
  if (key === "weekday") addBars(chart,dayLabels.map((label,index)=>[label,demographic[index+8]]));
  panelContent.append(chart);
  panelContent.append(node("p","source","출처 · 첨부 서울시 상권분석서비스 자료"));
}

function closeMetric(restoreFocus=false) {
  panel.hidden = true;
  opened?.setAttribute("aria-expanded","false");
  if (restoreFocus) opened?.focus({preventScroll:true});
  opened = undefined;
}

for (const key of Object.keys(definitions)) {
  const button = node("button","satellite");
  button.type = "button";
  button.dataset.metric = key;
  const mark = node("canvas","satellite-mark");
  mark.setAttribute("aria-hidden","true");
  button.append(mark);
  button.setAttribute("aria-label",definitions[key][0]);
  button.setAttribute("aria-controls","metric-panel");
  button.setAttribute("aria-expanded","false");
  button.addEventListener("pointerenter",()=>showTooltip(button));
  button.addEventListener("pointerleave",hideTooltip);
  button.addEventListener("focus",()=>showTooltip(button));
  button.addEventListener("blur",hideTooltip);
  button.addEventListener("click",()=>{
    if (opened === button) { closeMetric(true); return; }
    closeMetric();
    hideTooltip();
    opened = button;
    button.setAttribute("aria-expanded","true");
    renderMetric(key);
    panel.hidden = false;
    panel.querySelector(".close").focus({preventScroll:true});
  });
  metricButtons.set(key,button);
  satellites.append(button);
}

function changePeriod(index) {
  const next = Math.max(0,Math.min(periodOptions.length-1,index));
  const changed = next !== selectedPeriodIndex;
  selectedPeriodIndex = next;
  year = periodOptions[next].year;
  if (changed) { closeMetric(); hideTooltip(); }
  for (const button of periodSelector.querySelectorAll("[data-period-index]")) {
    const distance = Number(button.dataset.periodIndex)-selectedPeriodIndex;
    button.dataset.slot = distance === 0 ? "center" : distance === -1 ? "left" : distance === 1 ? "right" : "hidden";
    button.setAttribute("aria-pressed",String(distance === 0));
    button.tabIndex = Math.abs(distance) <= 1 ? 0 : -1;
  }
  for (const [key,button] of metricButtons) {
    const unavailable = !keysByYear[year].includes(key);
    button.setAttribute("aria-disabled",String(unavailable));
    button.hidden = unavailable;
  }
}
periodSelector.addEventListener("click",event=>{
  const button = event.target.closest("[data-period-index]");
  if (!button) return;
  if (ignorePeriodClick) { event.preventDefault(); event.stopPropagation(); return; }
  changePeriod(Number(button.dataset.periodIndex));
});
periodSelector.addEventListener("pointerdown",event=>{
  if (!event.isPrimary || event.button !== 0) return;
  periodDrag = {id:event.pointerId,startX:event.clientX,offset:0,moved:false};
});
periodSelector.addEventListener("pointermove",event=>{
  if (periodDrag?.id !== event.pointerId) return;
  const delta = event.clientX-periodDrag.startX;
  if (!periodDrag.moved) {
    if (Math.abs(delta) <= 5) return;
    periodDrag.moved = true;
    periodSelector.setPointerCapture(event.pointerId);
    periodSelector.classList.add("is-dragging");
  }
  const step = periodSelector.clientWidth*.34;
  const offset = -delta/step;
  const bounded = Math.max(-selectedPeriodIndex,Math.min(periodOptions.length-1-selectedPeriodIndex,offset));
  periodDrag.offset = bounded;
  periodSelector.style.setProperty("--year-drag",(bounded+(offset-bounded)*.16));
});
function finishPeriodDrag(event,commit) {
  if (periodDrag?.id !== event.pointerId) return;
  const {moved,offset} = periodDrag;
  periodDrag = undefined;
  if (!moved) return;
  periodSelector.classList.remove("is-dragging");
  periodSelector.style.removeProperty("--year-drag");
  if (!commit) return;
  if (Math.abs(offset) >= .33) changePeriod(selectedPeriodIndex+Math.round(offset+Math.sign(offset)*.17));
  ignorePeriodClick = true;
  setTimeout(()=>ignorePeriodClick=false,0);
}
periodSelector.addEventListener("pointerup",event=>finishPeriodDrag(event,true));
periodSelector.addEventListener("pointercancel",event=>finishPeriodDrag(event,false));
periodSelector.addEventListener("lostpointercapture",event=>finishPeriodDrag(event,false));
periodSelector.addEventListener("keydown",event=>{
  let next = selectedPeriodIndex;
  if (event.key === "ArrowLeft") next--;
  else if (event.key === "ArrowRight") next++;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = periodOptions.length-1;
  else return;
  event.preventDefault();
  changePeriod(next);
  periodSelector.querySelector(`[data-period-index="${selectedPeriodIndex}"]`).focus({preventScroll:true});
});
panel.querySelector(".close").addEventListener("click",()=>closeMetric(true));
stage.addEventListener("click",event=>{
  if (analysis.inert || ignoreClick || event.target.closest("button,a,.metric-panel,.year-nav")) return;
  if (opened) closeMetric();
  else scrollTo({top:0,behavior:motion.matches?"instant":"smooth"});
});
addEventListener("keydown",event=>{
  if (event.key === "Escape" && opened) closeMetric(true);
});

function updateScroll() {
  const fraction = scrollY/Math.max(1,journey.offsetHeight-stage.clientHeight);
  progress = Math.min(1,Math.max(0,(fraction-.15)/.71));
  stage.style.setProperty("--analysis",progress);
  analysis.inert = progress < .62;
  satellites.inert = progress < .62;
  down.inert = progress > .65;
  if (analysis.inert) { closeMetric(); hideTooltip(); }
}

const riverCanvas = get("district-river");
const ctx = riverCanvas.getContext("2d");
let seed = 473;
function random() {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
const riverPath = [[-.095,.29],[.045,.355],[.115,.45],[.17,.53],[.26,.585],[.35,.617],[.47,.674],[.55,.663],[.64,.597],[.73,.58],[.82,.601],[.88,.543],[.95,.567],[1.095,.515]];
function positionOnRiver(t) {
  const step=t*(riverPath.length-1);
  const index=Math.floor(step);
  const fraction=step-index;
  const a=riverPath[Math.max(0,index-1)];
  const b=riverPath[index];
  const c=riverPath[index+1];
  const d=riverPath[Math.min(riverPath.length-1,index+2)];
  return b.map((value,axis)=>.5*((2*value)+(-a[axis]+c[axis])*fraction+
    (2*a[axis]-5*value+4*c[axis]-d[axis])*fraction*fraction+
    (-a[axis]+3*b[axis]-3*c[axis]+d[axis])*fraction*fraction*fraction));
}
const dust = Array.from({length:970},()=>({
  t:random(),spread:(random()+random()+random()-1.5)*.108,
  r:.55+random()**1.8*3,alpha:.15+random()*.26,phase:random()*6.28
}));

function drawSatelliteMarks() {
  const ratio = Math.min(devicePixelRatio,2);
  for (const [key,button] of metricButtons) {
    const mark = button.querySelector(".satellite-mark");
    const style = getComputedStyle(mark);
    const size = parseFloat(style.fontSize);
    mark.width = Math.ceil(size*1.25*ratio);
    mark.height = mark.width;
    const icon = mark.getContext("2d");
    icon.setTransform(ratio,0,0,ratio,0,0);
    icon.font = style.fontWeight+" "+style.fontSize+" "+style.fontFamily;
    icon.fillStyle = style.color;
    const glyph = metricMarks[key];
    const bounds = icon.measureText(glyph);
    const center = mark.width / ratio / 2;
    icon.fillText(glyph,
      center + (bounds.actualBoundingBoxLeft-bounds.actualBoundingBoxRight)/2,
      center + (bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)/2);
  }
}

function resize() {
  drawSatelliteMarks();
  width = stage.clientWidth;
  height = stage.clientHeight;
  carouselStep = width <= 700 ? width*.37 : Math.min(width*.22,height*.32);
  trackRadiusX = planetTrack.offsetWidth/2;
  trackRadiusY = planetTrack.offsetHeight/2;
  const dpr = Math.min(devicePixelRatio,2);
  riverCanvas.width = Math.round(width*dpr);
  riverCanvas.height = Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  positionPlanets();
  updateScroll();
}

const orbitRadiusX = .455;
const orbitRadiusY = .215;
const orbitTurn = 2*Math.PI;
const orbitSamples = 256;
const orbitLengths = [0];
for (let i=1; i<=orbitSamples; i++) {
  const a = orbitTurn*(i-1)/orbitSamples;
  const b = orbitTurn*i/orbitSamples;
  const segment = Math.hypot(orbitRadiusX*(Math.cos(b)-Math.cos(a)),orbitRadiusY*(Math.sin(b)-Math.sin(a)));
  orbitLengths.push(orbitLengths[i-1]+segment);
}

function orbitAngleAt(phase) {
  const distance = (phase%orbitTurn)/orbitTurn*orbitLengths[orbitSamples];
  let low = 0;
  let high = orbitSamples;
  while (high-low>1) {
    const mid = Math.floor((low+high)/2);
    if (orbitLengths[mid] <= distance) low = mid;
    else high = mid;
  }
  const fraction = (distance-orbitLengths[low])/(orbitLengths[high]-orbitLengths[low]);
  return orbitTurn*(low+fraction)/orbitSamples;
}

function animate(now) {
  if (settle) {
    const t = Math.min(1,Math.max(0,(now-settle.start)/settle.duration));
    const eased = t*t*t*(10+t*(-15+6*t));
    const travel = targetPosition-settle.from;
    carouselPosition = settle.from+travel*eased;
    trackTilt = t === 1 ? 0 : settle.tilt*(1-eased)+Math.max(-1,Math.min(1,travel))*.10*Math.sin(Math.PI*eased);
    positionPlanets();
    if (t === 1) settle = undefined;
  }
  if (previousFrame) {
    const elapsed = Math.min(60,now-previousFrame);
    const speed = motion.matches ? .00016 : .00025;
    animationTime = (animationTime + elapsed*speed) % (2*Math.PI);
  }
  previousFrame = now;
  const tilt = -48*Math.PI/180;
  const orbitScale = .72 + .28*progress;
  const shown = keysByYear[year];
  for (const [index,key] of shown.entries()) {
    const angle = orbitAngleAt(animationTime + index*orbitTurn/shown.length + .27);
    const x = orbitRadiusX*Math.cos(angle)*orbitScale, y = orbitRadiusY*Math.sin(angle)*orbitScale;
    const button = metricButtons.get(key);
    button.style.setProperty("--sat-x",(50 + 100*(x*Math.cos(tilt)-y*Math.sin(tilt)))+"%");
    button.style.setProperty("--sat-y",(50 + 100*(x*Math.sin(tilt)+y*Math.cos(tilt)))+"%");
    const depth = Math.sin(angle);
    button.style.setProperty("--sat-depth",depth > 0 ? 3 : 1);
    button.style.setProperty("--sat-brightness",(1 + .20 * Math.min(0,depth)).toFixed(3));
    button.style.setProperty("--sat-size",[1.03,.78,1.16,.85,1.06,.73][index]);
    button.style.setProperty("--sat-flare",motion.matches ? .45 : .42+.32*Math.sin(now*.002+index*1.76));
  }
  if (hovered && !tooltip.hidden) positionTooltip(hovered);
  ctx.clearRect(0,0,width,height);
  const time = motion.matches ? 0 : now*.001;
  for (const star of dust) {
    const flowT=(star.t+time*.0015)%1;
    const [riverX,riverY]=positionOnRiver(flowT);
    const spread=star.spread*(.72+.28*Math.sin(flowT*14)**2);
    const shimmer = .9+.1*Math.sin(time*.24+star.phase);
    ctx.fillStyle = "rgba(201,187,231,"+star.alpha*shimmer*(1-.32*progress)+")";
    ctx.beginPath();
    ctx.arc(riverX*width,(riverY+spread)*height,star.r*(width<=700?.75:1),0,Math.PI*2);
    ctx.fill();
  }
  requestAnimationFrame(animate);
}

addEventListener("resize",resize);
addEventListener("scroll",updateScroll,{passive:true});
changePeriod(selectedPeriodIndex);
resize();
requestAnimationFrame(animate);
