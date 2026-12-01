"use strict";

(() => {

const first = document.querySelector("#compare-first");
const second = document.querySelector("#compare-second");
const report = document.querySelector("#compare-report");
const empty = document.querySelector("#compare-empty");
const chart = document.querySelector("#compare-plot");
const comparison = document.querySelector("#compare");
const metrics = [...comparison.querySelectorAll(".compare-metrics [data-metric]")];
const params = new URLSearchParams(location.search);
const numbers = new Intl.NumberFormat("ko-KR",{maximumFractionDigits:1});
const integer = new Intl.NumberFormat("ko-KR",{maximumFractionDigits:0});
const times = ["00–06시","06–11시","11–14시","14–17시","17–21시","21–24시"];
const lengths = [6,5,3,3,4,3];
const timeValue = value => integer.format(value)+"명";
const salesValue = value => value >= 1e8 ? numbers.format(value/1e8)+"억 원"
  : value >= 1e4 ? numbers.format(value/1e4)+"만 원" : integer.format(value)+"원";
const ratioValue = value => numbers.format(value)+"%";
const storageKey = "scrolling-seoul-comparison";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey)) ?? {}; } catch {}
const requestedMetric = params.get("metric") ?? saved.metric;
let metric = metrics.some(button=>button.dataset.metric === requestedMetric) ? requestedMetric : "traffic";
const requestedSlot = Number(params.get("time") ?? saved.time ?? 3);
let timeSlot = Number.isInteger(requestedSlot) && requestedSlot >= 0 && requestedSlot < times.length ? requestedSlot : 3;
const timeline = document.querySelector("#compare-time");
const timeReadout = document.querySelector("#compare-time-readout");
const slider = document.querySelector("#compare-slider");
const sliderWrap = slider.closest(".compare-slider-wrap");
let sliderPosition = timeSlot;
let scrubFrame = 0;
let graphAnimation = 0;
let trajectory;
let pairKey;
let visited = new Set([timeSlot]);
const trailTimestamps = new Map();
let trailFrame = 0;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function element(tag,text,className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

const featured = new Set(groups.flatMap(group=>group.members.map(member=>member.id)));
const otherMarkets = records.filter(record=>!featured.has(record.id)).sort((a,b)=>a.name.localeCompare(b.name,"ko"));
for (const picker of [first,second]) {
  picker.add(new Option("상권 선택",""));
  for (const [name,members] of [...groups.map(group=>[group.name,group.members]),["그 외 서울 상권",otherMarkets]]) {
    const list = document.createElement("optgroup");
    list.label = name;
    for (const member of members) list.append(new Option(member.name,String(member.id)));
    picker.append(list);
  }
  picker.addEventListener("change",()=>render(true));
}
const validId = value => recordsById.has(Number(value)) ? String(Number(value)) : "";
first.value = validId(params.get("a") ?? saved.a ?? "3120029");
second.value = validId(params.get("b") ?? saved.b ?? "3120031");
if (first.value === second.value) second.value = "";

for (const button of metrics) {
  button.addEventListener("click",()=>{
    metric = button.dataset.metric;
    render(true);
  });
}

function hourlyValues(record) {
  return times.map((_,index)=>Number.isFinite(record?.hours[index]) ? record.hours[index]/lengths[index] : null);
}

function saveSelection(updateUrl) {
  const selection = {a:first.value,b:second.value,metric,time:String(timeSlot)};
  try { localStorage.setItem(storageKey,JSON.stringify(selection)); } catch {}
  if (!updateUrl) return;
  const url = new URL(location.href);
  for (const [key,value] of Object.entries(selection)) url.searchParams.set(key,value);
  history.replaceState(null,"",url);
}

function drawTrafficChart(selected, values) {
  const maximum = Math.max(1,...values.flat().filter(Number.isFinite));
  const step = 10**Math.floor(Math.log10(maximum));
  const upper = Math.ceil(maximum/step)*step;
  const plot = element("div",undefined,"distance-plot");
  const field = element("div",undefined,"distance-field");
  const canvas = element("canvas",undefined,"distance-trails");
  canvas.setAttribute("aria-hidden","true");
  const axis = element("div",undefined,"distance-axis");
  axis.setAttribute("aria-hidden","true");
  for (const amount of [upper,upper/2,0]) axis.append(element("span",integer.format(amount)));
  const orbs = selected.map((market,side)=>{
    const orb = element("span",String(side+1),"distance-orb distance-orb-"+side);
    orb.setAttribute("role","img");
    return orb;
  });
  field.append(canvas,...orbs);
  plot.append(axis,field);
  chart.replaceChildren(plot);
  trajectory = {field,canvas,orbs,values,upper,selected};
}

const trajectoryPosition = (values,slot,upper) => {
  const x = 7 + 86*slot/(times.length-1);
  return values.map((series,side)=>({
    x:x+(side===0?-2.3:2.3),
    y:Number.isFinite(series[slot]) ? 100-100*series[slot]/upper : null
  }));
};

function paintTrails() {
  if (!trajectory) return;
  const {canvas,values,upper,field} = trajectory;
  const {width,height} = field.getBoundingClientRect();
  if (!width || !height) return;
  const ratio = Math.min(devicePixelRatio,2);
  const pixelWidth = Math.round(width*ratio), pixelHeight = Math.round(height*ratio);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  const visibleSteps = new Set(visited);
  visibleSteps.add(Math.floor(sliderPosition));
  visibleSteps.add(Math.ceil(sliderPosition));
  const steps = Array.from(visibleSteps).sort((a,b)=>a-b);
  const edge = trajectoryPosition(values,sliderPosition,upper);
  const now = performance.now();
  const opacityAt = slot => reducedMotion.matches || !trailTimestamps.has(slot) ? 1 : Math.min(1,(now-trailTimestamps.get(slot))/440);
  for (const side of [0,1]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,edge[side].x*width/100+.3,height);
    ctx.clip();
    ctx.strokeStyle = side===0 ? "#e9e9e98f" : "#909090ae";
    ctx.lineWidth = 1.2;
    ctx.lineJoin = "round";
    for (const slot of steps) {
      if (!visibleSteps.has(slot-1)) continue;
      const a = trajectoryPosition(values,slot-1,upper)[side];
      const b = trajectoryPosition(values,slot,upper)[side];
      if (a.y===null || b.y===null) continue;
      ctx.globalAlpha = Math.min(opacityAt(slot-1),opacityAt(slot));
      ctx.beginPath();
      ctx.moveTo(a.x*width/100,a.y*height/100);
      ctx.lineTo(b.x*width/100,b.y*height/100);
      ctx.stroke();
    }
    ctx.fillStyle = side===0 ? "#f5f5f5ad" : "#949494b0";
    for (const slot of steps) {
      if (slot===timeSlot) continue;
      const point = trajectoryPosition(values,slot,upper)[side];
      if (point.y===null) continue;
      ctx.beginPath();
      ctx.globalAlpha = opacityAt(slot);
      ctx.arc(point.x*width/100,point.y*height/100,2.5,0,2*Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function animateTrail() {
  cancelAnimationFrame(trailFrame);
  const end = performance.now()+440;
  function frame(now) {
    paintTrails();
    if (now<end) trailFrame=requestAnimationFrame(frame);
  }
  if (!reducedMotion.matches) trailFrame=requestAnimationFrame(frame);
}
new ResizeObserver(paintTrails).observe(chart);

function updateTrajectory(position = sliderPosition) {
  if (!trajectory) return;
  const {values,selected,orbs,upper} = trajectory;
  const left = Math.floor(position);
  const right = Math.min(times.length-1,left+1);
  const progress = position-left;
  const start = trajectoryPosition(values,left,upper);
  const end = trajectoryPosition(values,right,upper);
  const points = start.map((point,index)=>{
    const next = end[index];
    return {
      x:point.x+(next.x-point.x)*progress,
      y:point.y!==null && next.y!==null ? point.y+(next.y-point.y)*progress
        : (progress<.5 ? point.y : next.y)
    };
  });
  orbs.forEach((orb,side)=>{
    const point = points[side];
    orb.hidden = point.y===null;
    if (orb.hidden) return;
    orb.style.left = point.x+"%";
    orb.style.top = point.y+"%";
    orb.setAttribute("aria-label",selected[side].name+" · 시간당 "+timeValue(values[side][timeSlot]));
  });
}

function renderTime(selected) {
  const active = metric === "traffic";
  timeline.hidden = !active;

  report.classList.toggle("is-traffic",active);
  const values = selected.map(hourlyValues);
  slider.value = sliderPosition;
  slider.setAttribute("aria-valuetext",times[timeSlot]);
  sliderWrap.style.setProperty("--time-fill",100*sliderPosition/(times.length-1)+"%");
  document.querySelectorAll("#compare-slots span").forEach((tick,index)=>tick.classList.toggle("is-current",index===timeSlot));
  const [a,b] = values.map(series=>series[timeSlot]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) timeReadout.textContent = times[timeSlot]+" · 자료 없음";
  else if (a===b) timeReadout.textContent = times[timeSlot]+" · 두 상권의 시간당 추정 인원이 같아요.";
  else timeReadout.textContent = times[timeSlot]+" · "+selected[a>b?0:1].name+"이(가) 시간당 "+timeValue(Math.abs(a-b))+" 더 많아요.";
  if (active) { updateTrajectory(); paintTrails(); }
}

function chooseTime(index, position = index, save = true) {
  sliderPosition = position;
  const now = performance.now();
  for (let cursor=Math.min(timeSlot,index); cursor<=Math.max(timeSlot,index); cursor++) {
    if (!visited.has(cursor)) { visited.add(cursor); trailTimestamps.set(cursor,now); }
  }
  timeSlot = index;
  if (save) saveSelection(true);
  renderTime([first,second].map(picker=>recordsById.get(Number(picker.value))));
  animateTrail();
}
document.querySelector("#compare-slots").append(...times.map(label=>element("span",label)));
slider.addEventListener("input",()=>{
  sliderPosition = Number(slider.value);
  chart.classList.add("is-scrubbing");
  sliderWrap.style.setProperty("--time-fill",100*sliderPosition/(times.length-1)+"%");
  if (scrubFrame) return;
  scrubFrame = requestAnimationFrame(()=>{
    scrubFrame = 0;
    const nearest = Math.round(sliderPosition);
    if (nearest !== timeSlot) chooseTime(nearest,sliderPosition,false);
    else { updateTrajectory(); paintTrails(); }
  });
});
slider.addEventListener("change",()=>{
  cancelAnimationFrame(scrubFrame);
  scrubFrame = 0;
  chart.classList.remove("is-scrubbing");
  chooseTime(Math.round(Number(slider.value)));
});
slider.addEventListener("keydown",event=>{
  const next = {ArrowLeft:timeSlot-1,ArrowDown:timeSlot-1,ArrowRight:timeSlot+1,ArrowUp:timeSlot+1,Home:0,End:times.length-1}[event.key];
  if (next===undefined) return;
  event.preventDefault();
  chooseTime(Math.max(0,Math.min(times.length-1,next)));
});

function getComparison(selected) {
  if (metric === "traffic") {
    return {
      title:"시간대별 유동인구",period:"2026년 2분기 · 시간당 평균 추정치",
      labels:times, values:selected.map(hourlyValues),
      format:timeValue,note:"시간 구간별 집계량을 구간 길이로 나눴어요. 동일 인원이 여러 번 집계될 수 있어요."
    };
  }
  const details = selected.map(record=>districtMetrics[record.id]);
  if (metric === "sales") {
    return {
      title:"분기 추정매출",period:"2025년 4분기",labels:["추정매출"],
      values:details.map(data=>[data?.[0] ?? null]),format:salesValue,
      note:"첨부 자료의 분기 추정매출을 비교했어요."
    };
  }
  const shares = details.map(data => {
    const total = data?.[0];
    return new Map(total > 0 ? data[5].map(([name,value])=>[name,100*value/total]) : []);
  });
  const labels = [...new Set(shares.flatMap(share=>[...share].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name])=>name)))];
  return {
    title:"주요 업종 매출 비중",period:"2025년 4분기",labels,maximum:100,
    values:shares.map(share=>labels.map(label=>share.get(label) ?? null)),format:ratioValue,
    note:"두 상권의 매출 상위 세 업종을 모아 비교했어요. 원자료에 해당 업종의 값이 없으면 ‘자료 없음’으로 표시해요."
  };
}

function buildPicker(select) {
  const choice = select.closest(".compare-choice");
  const picker = element("div",undefined,"compare-picker");
  const trigger = element("button",undefined,"compare-picker-trigger");
  trigger.type = "button";
  trigger.setAttribute("aria-haspopup","listbox");
  const value = element("span");
  trigger.append(value);
  const list = element("div",undefined,"compare-picker-list");
  list.id = select.id+"-list";
  list.setAttribute("role","listbox");
  list.setAttribute("aria-label",choice.dataset.label);
  trigger.setAttribute("aria-controls",list.id);
  const options = new Map();

  function addOption(option,target) {
    const button = element("button",option.textContent,"compare-picker-option");
    button.type = "button";
    button.dataset.value = option.value;
    button.setAttribute("role","option");
    button.tabIndex = -1;
    target.append(button);
    options.set(option,button);
  }

  for (const child of select.children) {
    if (child.tagName === "OPTION") { addOption(child,list); continue; }
    const group = element("div");
    group.setAttribute("role","group");
    group.setAttribute("aria-label",child.label);
    const heading = element("span",child.label,"compare-picker-group-label");
    heading.setAttribute("aria-hidden","true");
    group.append(heading);
    for (const option of child.children) addOption(option,group);
    list.append(group);
  }
  picker.append(trigger,list);
  choice.append(picker);

  function close(restoreFocus=false) {
    list.hidden = true;
    choice.classList.remove("is-open");
    trigger.setAttribute("aria-expanded","false");
    if (restoreFocus) trigger.focus();
  }
  function moveFocus(option) {
    if (!option) return;
    option.focus({preventScroll:true});
    const item = option.getBoundingClientRect(), area = list.getBoundingClientRect();
    if (item.top < area.top) list.scrollTop -= area.top-item.top;
    if (item.bottom > area.bottom) list.scrollTop += item.bottom-area.bottom;
  }
  const enabled = () => [...options.values()].filter(option=>!option.disabled);
  function open() {
    list.hidden = false;
    choice.classList.add("is-open");
    trigger.setAttribute("aria-expanded","true");
    const items = enabled();
    moveFocus(items.find(option=>option.dataset.value === select.value) ?? items[0]);
  }

  trigger.addEventListener("click",()=>list.hidden ? open() : close());
  trigger.addEventListener("keydown",event=>{
    if (event.key === "ArrowDown") { event.preventDefault(); open(); }
  });
  list.addEventListener("click",event=>{
    const option = event.target.closest("[data-value]");
    if (!option || option.disabled) return;
    select.value = option.dataset.value;
    close(true);
    select.dispatchEvent(new Event("change"));
  });
  list.addEventListener("keydown",event=>{
    if (event.key === "Escape") { event.preventDefault(); close(true); return; }
    const items = enabled();
    const index = items.indexOf(document.activeElement);
    const next = {ArrowDown:index+1,ArrowUp:index-1,Home:0,End:items.length-1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    moveFocus(items[Math.max(0,Math.min(items.length-1,next))]);
  });
  picker.addEventListener("focusout",event=>{if (!picker.contains(event.relatedTarget)) close();});
  document.addEventListener("pointerdown",event=>{if (!picker.contains(event.target)) close();});
  close();

  return () => {
    value.textContent = select.selectedOptions[0]?.textContent ?? "상권 선택";
    trigger.setAttribute("aria-label",choice.dataset.label+" · "+value.textContent);
    for (const [option,button] of options) {
      button.disabled = option.disabled;
      button.setAttribute("aria-selected",String(option.selected));
    }
  };
}

const syncPickers = [first,second].map(buildPicker);

function render(updateUrl = false) {
  for (const button of metrics) button.setAttribute("aria-pressed",String(button.dataset.metric === metric));
  for (const [picker,other] of [[first,second],[second,first]]) {
    for (const option of picker.options) option.disabled = !!option.value && option.value === other.value;
  }
  for (const sync of syncPickers) sync();
  saveSelection(updateUrl);
  const selected = [first,second].map(picker=>recordsById.get(Number(picker.value)));
  const ready = selected.every(Boolean);
  const traffic = metric === "traffic";
  comparison.classList.toggle("is-trajectory",traffic);
  cancelAnimationFrame(trailFrame);
  trajectory = undefined;
  const nextPair = first.value+"|"+second.value;
  if (nextPair !== pairKey) {
    pairKey = nextPair;
    visited = new Set([timeSlot]);
    trailTimestamps.clear();
  }
  empty.hidden = ready;
  report.hidden = !ready;
  if (!ready) { chart.replaceChildren(); renderTime(selected); return; }
  const metricData = getComparison(selected);
  const {title,period,labels,values,format,note} = metricData;
  document.querySelector("#compare-chart-title").textContent = title;
  document.querySelector("#compare-period").textContent = period;
  document.querySelector("#compare-legend").replaceChildren(...selected.map(item=>element("span",item.name)));
  const scale = metricData.maximum ?? Math.max(1,...values.flat().filter(Number.isFinite));
  if (metric === "traffic") drawTrafficChart(selected,values);
  else {
  chart.replaceChildren(...labels.map((label,index)=>{
    const bars = element("span",undefined,"compare-bars");
    bars.setAttribute("aria-hidden","true");
    const numbers = element("span",undefined,"compare-values");
    const row = element("div",undefined,"compare-row");
    values.forEach((series,seriesIndex)=>{
      const value = series[index];
      const available = Number.isFinite(value);
      const bar = element("i");
      bar.style.width = available ? Math.min(100,100*value/scale)+"%" : "0";
      bar.style.setProperty("--bar-scale",available ? 1 : 0);
      bar.style.setProperty("--bar-delay",index*75+"ms");
      bars.append(bar);
      const readout = element("span",available ? format(value) : "자료 없음");
      readout.setAttribute("aria-label",selected[seriesIndex].name+" "+readout.textContent);
      numbers.append(readout);
    });
    row.append(element("span",label),bars,numbers);
    return row;
  }));
  const currentGraphAnimation=++graphAnimation;
  const animatedBars=[...chart.querySelectorAll(".compare-bars i")];
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if (currentGraphAnimation!==graphAnimation) return;
    animatedBars.forEach(bar=>bar.classList.add("is-visible"));
  }));
  }
  const comparable = labels.flatMap((label,index)=>{
    const a = values[0][index], b = values[1][index];
    return Number.isFinite(a) && Number.isFinite(b) ? [{label,difference:Math.abs(a-b),higher:a>b?0:1}] : [];
  });
  const largest = comparable.reduce((best,entry)=>!best || entry.difference>best.difference ? entry : best,null);
  const insight = document.querySelector("#compare-insight");
  const statistic = document.querySelector("#compare-stat");
  const caption = document.querySelector("#compare-stat-caption");
  if (!largest) {
    insight.textContent = metric === "traffic" ? "시간대별 유동인구" : metric === "sales" ? "분기 추정매출" : "주요 업종";
    statistic.textContent = "—";
    caption.textContent = "두 상권에서 비교할 수 있는 수치가 없어요.";
  } else {
    insight.textContent = largest.label;
    statistic.textContent = metric === "industry" ? numbers.format(largest.difference)+"%p"
      : metric === "sales" ? salesValue(largest.difference) : format(largest.difference);
    if (largest.difference === 0) caption.textContent = "비교 가능한 두 상권의 수치가 같아요.";
    else if (metric === "traffic") caption.textContent = selected[largest.higher].name+"의 시간당 추정 유동인구가 더 높아요.";
    else if (metric === "sales") caption.textContent = selected[largest.higher].name+"의 추정매출이 더 높아요.";
    else caption.textContent = selected[largest.higher].name+"의 업종 매출 비중이 더 높아요.";
  }
  document.querySelector("#compare-note").textContent = note+" 출처 · 첨부 서울시 상권분석서비스 자료";
  renderTime(selected);
}
render();
})();
