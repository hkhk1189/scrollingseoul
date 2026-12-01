"use strict";

const byId = id => document.getElementById(id);
const stage = document.querySelector(".stage");
const map = document.querySelector(".map-ui");
const cue = document.querySelector(".scroll-cue");
const canvas = byId("sky");
const context = canvas.getContext("2d");
const tooltip = byId("tooltip");
const detail = byId("detail");
const content = byId("detail-content");
const marketIndex = byId("index");
const results = byId("results");
const search = byId("search");
const timeInput = byId("map-time");
const timeSelection = byId("time-selection");
const weekPlanet = byId("week-planet");
const weekStatus = byId("week-status");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const format = new Intl.NumberFormat("ko-KR");
const peak = Math.max(...groups.map(group => group.total));
const selectedIds = new Set(groups.flatMap(group => group.members.map(member => member.id)));
// Desktop diameters on the 1440 × 1024 composition.
const groupDiameters = [240,142,138,120,320,198];
// Each orbit is offset from its group center in units of the group's diameter.
const orbitLayouts = [
  [[0,0,1.22],[-.09,.05,1.57],[-.2,.09,1.98],[-.36,.25,2.55]],
  [[.01,-.02,1.24],[-.13,-.08,1.74]],
  [[-.025,0,1.31],[-.17,-.19,2.20]],
  [[.045,.035,1.28],[.14,.16,1.89],[-.04,.16,2.31]],
  [[-.015,.005,1.29],[-.07,.04,1.58],[-.22,.14,1.96],[-.27,.28,2.37],[-.03,.38,2.74]],
  [[-.06,-.005,1.36],[-.19,-.04,1.85],[-.32,-.07,2.33],[-.59,-.06,2.98]]
];
const hours = ["00–06", "06–11", "11–14", "14–17", "17–21", "21–24"];
const hourLengths = [6,5,3,3,4,3];
const timeWeights = [1,0,0,0,0,0,0];
let timeSlot = 0;
let previousMapFrame;
const weekDays = ["일요일","월요일","화요일","수요일","목요일","금요일","토요일"];
const millisecondsPerDay = 10000;
let weekProgress = 0;
let announcedWeekDay = -1;
const groupMotionProfiles = [
  {speed:.72,phase:.18,spread:.92},
  {speed:1.13,phase:1.47,spread:1.18},
  {speed:.86,phase:2.83,spread:.84},
  {speed:1.29,phase:4.21,spread:1.12},
  {speed:.94,phase:2.16,spread:1.32},
  {speed:1.19,phase:5.08,spread:.98}
];
const orbitPulseRates = [.82,1.17,.94,1.31,.76];
const orbitStrokeFactors = [.72,1.28,.88,1.46,1.02];
const orbitSpreadFactors = [.96,1.04,.93,1.08,1];
const bubbleGeometry = [[177.355,330.355,108.355],[379.5,171.5,87.5],[460.495,307.495,58.4951],[141.17,172.17,44.1698],[363.367,420.367,77.3674]];
let width = 0;
let height = 0;
let progress = 0;
let reveal = 0;
let mobile = false;
let mapActive = false;
let returnFocus;
let hoveredStar;
let starPositions = [];
function hourlyRates(series) {
  const dailyRate = series.reduce((sum,value)=>sum+(value ?? 0),0)/24;
  return [1,...series.map((value,index)=>dailyRate && Number.isFinite(value) ? value/hourLengths[index]/dailyRate : 1)];
}

function trafficRateAt(group,dayFraction) {
  const hour=dayFraction*24;
  let start=0;
  for (let index=0;index<hourLengths.length;index++) {
    const duration=hourLengths[index];
    if (hour<start+duration) {
      const phase=(hour-start)/duration;
      const eased=phase*phase*(3-2*phase);
      const current=group.hourlyRates[index+1] ?? 1;
      const next=group.hourlyRates[(index+1)%hourLengths.length+1] ?? 1;
      return current+(next-current)*eased;
    }
    start+=duration;
  }
  return group.hourlyRates[1] ?? 1;
}

function updateMapTime() {
  timeSlot = Number(timeInput.value);
  const label = timeSlot ? hours[timeSlot-1]+"시" : "전체 시간";
  timeSelection.value = label;
  timeInput.setAttribute("aria-valuetext",label);
  for (const group of groups) {
    const rate = group.hourlyRates[timeSlot];
    group.node.style.setProperty("--time-scale",Math.max(.76,Math.min(1.16,Math.sqrt(rate)*.56+.44)));
  }
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}

function tooltipAt(name, x, y) {
  tooltip.textContent = name;
  tooltip.hidden = false;
  tooltip.style.left = Math.max(8, Math.min(width - tooltip.offsetWidth - 8, x + 12)) + "px";
  tooltip.style.top = Math.max(8, y - 38) + "px";
}

function hideDetail(restoreFocus = false) {
  detail.hidden = true;
  if (returnFocus?.classList.contains("ring")) returnFocus.setAttribute("aria-expanded","false");
  if (restoreFocus && mapActive) returnFocus?.focus({preventScroll:true});
  returnFocus = undefined;
}

function showDetail(item, trigger, color) {
  hideDetail();
  tooltip.hidden = true;
  returnFocus = trigger;
  if (trigger?.classList.contains("ring")) trigger.setAttribute("aria-expanded","true");
  content.replaceChildren();
  detail.style.setProperty("--accent", color);
  content.append(
    element("div","eyebrow","2026년 2분기 · 추정 유동인구"),
    element("h2","",item.name),
    element("div","eyebrow",item.members ? "표시된 "+item.members.length+"개 상권 합계" : item.type)
  );
  const total = element("strong","total",format.format(item.total));
  total.append(element("small",""," 명"));
  content.append(total);
  const series = item.members
    ? hours.map((_,index)=>item.members.reduce((sum,member)=>sum+(member.hours[index] ?? 0),0))
    : item.hours;
  content.append(element("div","eyebrow","시간대별 유동인구"));
  const largest = Math.max(1, ...series);
  series.forEach((value, index) => {
    const row = element("div","bar-row");
    const bar = element("span","track");
    const fill = element("i","");
    fill.style.width = (100 * value / largest) + "%";
    bar.append(fill);
    row.append(element("span","",hours[index]),bar,element("span","",format.format(value)));
    content.append(row);
  });
  if (item.members) {
    content.append(
      element("p","source","구성 상권 · "+item.members.map(member=>member.name).join(" · ")),
      element("p","source","개별 상권 추정치의 합계이며, 동일 인원이 중복 집계될 수 있어요.")
    );
  } else if (item.industry) {
    content.append(element("p","source","매출 1위 업종 · " + item.industry + " (2025년 4분기)"));
  }
  detail.hidden = false;
  detail.querySelector(".close").focus({preventScroll:true});
}

for (const [groupIndex, group] of groups.entries()) {
  const cluster = element("div","cluster");
  group.node = cluster;
  group.motion = groupMotionProfiles[groupIndex];
  group.hourlyRates = hourlyRates(hours.map((_,index)=>group.members.reduce((sum,member)=>sum+(member.hours[index] ?? 0),0)));
  group.orbits = [];
  cluster.style.setProperty("--color",group.color);
  cluster.style.setProperty("--stroke-weight",.9 + 1.15 * group.total / peak);
  orbitLayouts[groupIndex].forEach(([x,y,diameter], index) => {
    const orbit = element("span","orbit");
    orbit.style.setProperty("--orbit-x",50+100*x+"%");
    orbit.style.setProperty("--orbit-y",50+100*y+"%");
    orbit.style.setProperty("--orbit-size",100*diameter+"%");
    orbit.style.setProperty("--orbit-alpha",.28-index*.041);
    orbit.style.setProperty("--orbit-base-alpha",.28-index*.041);
    orbit.motionSpeed=group.motion.speed*(.96+(orbitPulseRates[index%orbitPulseRates.length]-1)*.08);
    const phaseJitter=((groupIndex*3+index*5)%5-2)*.035;
    orbit.motionPhase=group.motion.phase-index*.52+phaseJitter;
    orbit.strokeFactor=orbitStrokeFactors[(index+groupIndex)%orbitStrokeFactors.length];
    orbit.spreadFactor=orbitSpreadFactors[(index+groupIndex)%orbitSpreadFactors.length];
    group.orbits.push(orbit);
    cluster.append(orbit);
  });
  const groupLink = element("a","cluster-name",group.name);
  groupLink.href = districtUrl(group);
  cluster.append(groupLink);
  const ring = element("button","ring");
  ring.type = "button";
  ring.setAttribute("aria-label",group.name + " 유동인구");
  ring.setAttribute("aria-controls","detail");
  ring.setAttribute("aria-expanded","false");
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 120 120");
  svg.setAttribute("class","ring-target");
  svg.setAttribute("aria-hidden","true");
  const circle = document.createElementNS(svg.namespaceURI,"circle");
  circle.setAttribute("class","ring-hit");
  circle.setAttribute("cx","60");
  circle.setAttribute("cy","60");
  circle.setAttribute("r","49");
  svg.append(circle);
  ring.append(svg);
  ring.addEventListener("click", () => showDetail(group,ring,group.color));
  cluster.append(ring);
  const art = element("img","cluster-bubble-art");
  art.src = "cluster-bubbles-"+group.members.length+".svg";
  art.alt = "";
  cluster.style.setProperty("--bubble-hue",bubbleHues[groupIndex]+"deg");
  cluster.append(art);
  group.members.forEach((member,index) => {
    const [x,y,radius] = bubbleGeometry[index];
    const bead = element("a","bead");
    bead.href = districtUrl(group,member);
    bead.setAttribute("aria-label",member.name);
    bead.style.setProperty("--x",((x-42.5)/487*100)+"%");
    bead.style.setProperty("--y",((y-42.5)/487*100)+"%");
    bead.style.setProperty("--bead",(radius*2/487*100)+"%");
    const surface = element("span","bead-surface");
    const texture = element("img","bead-texture");
    texture.src = art.src;
    texture.alt = "";
    surface.style.setProperty("--bead-art-size",572/(radius*2)*100+"%");
    surface.style.setProperty("--bead-art-x",(radius-x)/(radius*2)*100+"%");
    surface.style.setProperty("--bead-art-y",(radius-y)/(radius*2)*100+"%");
    surface.append(texture);
    bead.append(surface);
    const showName = () => {
      const rect = bead.getBoundingClientRect();
      tooltipAt(member.name,rect.left + rect.width / 2,rect.top);
    };
    bead.addEventListener("focus",showName);
    bead.addEventListener("blur",() => tooltip.hidden = true);
    bead.addEventListener("pointerenter",showName);
    bead.addEventListener("pointerleave",() => tooltip.hidden = true);
    cluster.append(bead);
  });
  byId("constellations").append(cluster);
}

// Hand-traced, stylized west-to-east Han River bends.
const river = [[-.095,.063],[.045,.16],[.14,.30],[.26,.385],[.37,.411],[.49,.465],[.59,.441],[.69,.387],[.79,.374],[.87,.344],[.93,.357],[1.095,.215]];
const mapRiver = [[-.095,.29],[.045,.355],[.115,.45],[.17,.53],[.26,.585],[.35,.617],[.47,.674],[.55,.663],[.64,.597],[.73,.58],[.82,.601],[.88,.543],[.95,.567],[1.095,.515]];
let seed = 773;
function random() {
  seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function positionOnRiver(t, path) {
  const step = t * (path.length - 1);
  const i = Math.floor(step);
  const f = step - i;
  const a = path[Math.max(0,i-1)];
  const b = path[i];
  const c = path[i+1];
  const d = path[Math.min(path.length-1,i+2)];
  return b.map((value,axis) => .5 * ((2*value) + (-a[axis]+c[axis])*f +
    (2*a[axis]-5*value+4*c[axis]-d[axis])*f*f + (-a[axis]+3*value-3*c[axis]+d[axis])*f*f*f));
}
const particles = Array.from({length:990}, () => {
  const t = random();
  const spreadFactor = random()+random()+random()-1.5;
  const jitter = (random()-.5)*.014;
  return {t,spreadFactor,jitter,r:.8+random()**1.85*3.15,phase:random()*6.28,light:.26+random()*.70};
});
const field = records.filter(record => !selectedIds.has(record.id)).map(record => ({
  record,x:.055+random()*.89,y:.22+random()*.68,phase:random()*6.28, shade:random(),hourlyRates:hourlyRates(record.hours)
}));
const brightStars = [[237,299,12],[285,404,8],[161,564,8],[494,697,19],[687,283,6],[772,362,12],[824,307,6],[1226,195,17],[1208,737,17],[1265,718,6]];
brightStars.forEach(([x,y,radius], index) => Object.assign(field[index], {x:x/1440,y:y/1024,radius}));
const twinkles = Array.from({length:50}, (_, index) => ({
  starIndex:brightStars.length + index*29,
  interval:3.8 + random()*5.2,
  offset:random()*10,
  size:2 + random()*3.5
}));
const backgroundSatellites = Array.from({length:420},()=>({
  x:.025+random()*.95,y:.19+random()*.77,
  radius:.45+random()*1.15,phase:random()*6.28,alpha:.07+random()*.13
}));
let backgroundSatellitePositions = [];
const goldSatellites = Array.from({length:14},(_,index)=>({
  x:.035+random()*.93,y:.21+random()*.72,
  radius:index%5===0 ? 5+random()*2.5 : 2.8+random()*2.3,
  phase:random()*6.28,alpha:.76+random()*.2
}));
let goldSatellitePositions = [];

function resize() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  mobile = width <= 700;
  const ratio = Math.min(devicePixelRatio,2);
  canvas.width = Math.round(width*ratio);
  canvas.height = Math.round(height*ratio);
  context.setTransform(ratio,0,0,ratio,0,0);
  const unit = Math.min(width*.36,height*.187);
  const wireScale = Math.min(width/1440,height/1024);
  for (const [index, group] of groups.entries()) {
    const [x,y] = mobile ? group.mobile : group.desktop;
    group.x = width*x/100;
    const compactInset = mobile ? Math.max(0,Math.min(36,660-height)) : 0;
    group.y = height*y/100-compactInset*Math.max(0,(y-25)/52);
    group.size = mobile ? unit * (.56 + .44 * Math.sqrt(group.total/peak)) : groupDiameters[index] * wireScale;
    group.node.style.left = group.x+"px";
    group.node.style.top = group.y+"px";
    group.node.style.setProperty("--size",group.size+"px");
    group.node.style.setProperty("--stroke",Math.max(.75,Number(group.node.style.getPropertyValue("--stroke-weight"))*(mobile?1:wireScale))+"px");
  }
  starPositions = field.map(star => {
    let x = star.x*width;
    let y = star.y*height;
    for (const group of groups) {
      const distance = Math.hypot(x-group.x,y-group.y);
      const spacing = group.size*.61;
      if (distance < spacing) {
        const angle = Math.atan2(y-group.y,x-group.x);
        x = group.x + spacing*Math.cos(angle);
        y = group.y + spacing*Math.sin(angle);
      }
    }
    return {...star,x,y};
  });
  backgroundSatellitePositions = backgroundSatellites.map(satellite=>{
    let x = satellite.x*width;
    let y = satellite.y*height;
    for (const group of groups) {
      const distance = Math.hypot(x-group.x,y-group.y);
      const spacing = group.size*.66;
      if (distance < spacing) {
        const angle = Math.atan2(y-group.y,x-group.x);
        x = group.x+spacing*Math.cos(angle);
        y = group.y+spacing*Math.sin(angle);
      }
    }
    return {...satellite,x,y};
  });
  goldSatellitePositions = goldSatellites.map(satellite=>{
    let x=satellite.x*width;
    let y=satellite.y*height;
    for (const group of groups) {
      const distance=Math.hypot(x-group.x,y-group.y);
      const spacing=group.size*.68+satellite.radius*2;
      if (distance<spacing) {
        const angle=Math.atan2(y-group.y,x-group.x);
        x=group.x+spacing*Math.cos(angle);
        y=group.y+spacing*Math.sin(angle);
      }
    }
    x=Math.max(satellite.radius*4,Math.min(width-satellite.radius*4,x));
    y=Math.max(satellite.radius*4,Math.min(height-satellite.radius*4,y));
    return {...satellite,x,y};
  });
}

const clamp = value => Math.max(0,Math.min(1,value));
function mapStop() {
  return document.querySelector(".journey").offsetHeight - height;
}

function updateScroll() {
  const range = mapStop();
  progress = clamp(scrollY / Math.max(1,range));
  reveal = clamp((progress-.28)/.57);
  const intro = 1 - clamp(progress/.40);
  const compact = clamp((progress-.2)/.77);
  stage.style.setProperty("--p",progress);
  stage.style.setProperty("--intro",intro);
  stage.style.setProperty("--reveal",reveal);
  stage.style.setProperty("--compact",compact*compact);
  cue.inert = intro < .2;
  document.querySelector(".masthead").inert = intro < .2;
  mapActive = reveal > .79;
  map.inert = !mapActive;
  if (!mapActive) {
    hideDetail();
    hoveredStar = undefined;
    tooltip.hidden = true;
  }
}

function draw(milliseconds) {
  const time = reducedMotion.matches ? 0 : milliseconds*.001;
  const elapsed = previousMapFrame === undefined ? 0 : milliseconds-previousMapFrame;
  previousMapFrame = milliseconds;
  if (reveal>0) weekProgress=(weekProgress+elapsed/millisecondsPerDay)%weekDays.length;
  const dayFraction=weekProgress%1;
  for (const group of groups) {
    const rate=trafficRateAt(group,dayFraction);
    // Scale the whole cluster with the same traffic rate that drives its orbits.
    const weekScale = timeSlot ? 1 : Math.max(.88,Math.min(1.11,1+(Math.sqrt(rate)-1)*.52));
    group.node.style.setProperty("--week-scale",weekScale.toFixed(4));
    const baseActivity=clamp((rate-.55)/.9);
    const groupPhase=weekProgress*group.motion.speed+group.motion.phase;
    const groupWave=.5+.5*Math.sin(groupPhase*Math.PI*2+.16*Math.sin(groupPhase*Math.PI*.72));
    const activity=clamp(baseActivity*(.84+.16*groupWave)+(groupWave-.5)*.12);
    const activeCount=1+activity*(group.orbits.length-1);
    group.orbits.forEach((orbit,index)=>{
      const wave=Math.sin(weekProgress*orbit.motionSpeed*Math.PI*2+orbit.motionPhase);
      const pulse=.5+.5*wave;
      const fade=Math.pow(.84,index);
      const attenuatedWave=wave*fade;
      const orbitActivity=clamp(activity*.82+pulse*.18);
      const presence=clamp(activeCount-index+wave*.025);
      const visible=presence*fade*(.82+.18*pulse);
      const breathing=1+attenuatedWave*.023*group.motion.spread;
      orbit.style.setProperty("--orbit-presence",visible.toFixed(3));
      orbit.style.setProperty("--orbit-alpha",(Number(orbit.style.getPropertyValue("--orbit-base-alpha"))*(.58+.42*orbitActivity)).toFixed(3));
      orbit.style.setProperty("--orbit-stroke",((.48+orbitActivity*.92)*orbit.strokeFactor*Math.pow(.92,index)).toFixed(2)+"px");
      orbit.style.setProperty("--orbit-scale",((.97+activity*.04)*breathing*orbit.spreadFactor*(.94+.06*presence)).toFixed(3));
      orbit.style.setProperty("--orbit-glow",((1.5+orbitActivity*6.5+Math.max(0,attenuatedWave)*2)*fade).toFixed(2)+"px");
    });
  }
  const visibleWeekProgress=Math.min(weekProgress,weekDays.length-1);
  weekPlanet.style.left=(visibleWeekProgress/(weekDays.length-1)*100)+"%";
  const weekDayIndex=Math.min(weekDays.length-1,Math.floor(weekProgress));
  if (weekDayIndex!==announcedWeekDay) {
    weekStatus.textContent=weekDays[weekDayIndex];
    announcedWeekDay=weekDayIndex;
  }
  const blend = reducedMotion.matches ? 1 : 1-Math.exp(-elapsed/225);
  for (let index=0; index<timeWeights.length; index++) {
    timeWeights[index] += ((index === timeSlot ? 1 : 0)-timeWeights[index])*blend;
  }
  context.clearRect(0,0,width,height);
  for (const [index, particle] of particles.entries()) {
    const flowT=(particle.t+time*.0015)%1;
    const [riverX,riverY]=positionOnRiver(flowT,river);
    const [mapX,mapY]=positionOnRiver(flowT,mapRiver);
    const spread=particle.spreadFactor*(.036+.033*Math.sin(flowT*14)**2);
    const pulse=.5+.5*Math.sin(time*.24+particle.phase);
    const alpha=particle.light*(.54+progress*.12)*(.90+.10*pulse);
    const x=(riverX+particle.jitter+(mapX-riverX)*progress)*width;
    const y=(riverY+spread+(mapY-riverY)*progress)*height;
    const radius=particle.r*(mobile?.66:1)*(.94+.12*pulse);
    context.fillStyle = "rgba(221,214,255,"+alpha+")";
    if (particle.light>.82 && index%5===0) {
      context.shadowColor="rgba(190,181,255,"+(alpha*.48)+")";
      context.shadowBlur=.6+1.2*pulse;
    }
    context.beginPath();
    context.arc(x,y,radius,0,Math.PI*2);
    context.fill();
    context.shadowBlur=0;
    if (reveal > 0 && index % 2 === 0) {
      const shimmer = Math.sin(particle.phase+time*.05)*height*.055;
      context.fillStyle = "rgba(208,195,247,"+alpha*reveal*.28+")";
      context.beginPath();
      context.arc(x,y+shimmer,radius*.46,0,Math.PI*2);
      context.fill();
    }
  }
  if (reveal > 0) {
    const mapTime = milliseconds*.001;
    for (const satellite of backgroundSatellitePositions) {
      const shimmer = .82+.18*Math.sin(mapTime*.42+satellite.phase);
      context.fillStyle = "rgba(220,211,240,"+reveal*satellite.alpha*shimmer+")";
      context.beginPath();
      context.arc(satellite.x,satellite.y,satellite.radius*(mobile?.8:1),0,Math.PI*2);
      context.fill();
    }
    for (const satellite of goldSatellitePositions) {
      const shimmer=.82+.18*Math.sin(mapTime*.56+satellite.phase);
      const radius=satellite.radius*(mobile?.82:1)*(.94+.12*shimmer);
      const alpha=reveal*satellite.alpha*shimmer;
      context.fillStyle="rgba(255,231,174,"+alpha+")";
      context.shadowColor="rgba(255,211,121,"+(alpha*.78)+")";
      context.shadowBlur=radius*(1.15+shimmer*1.45);
      context.beginPath();
      context.arc(satellite.x,satellite.y,radius,0,Math.PI*2);
      context.fill();
      context.shadowBlur=0;
    }
    for (const star of starPositions) {
      const shine = star.radius ? .79 + .19*Math.sin(mapTime*1.35+star.phase) : .87 + .13*Math.sin(mapTime+star.phase);
      const rate = star.hourlyRates.reduce((sum,value,index)=>sum+value*timeWeights[index],0);
      const brightness = Math.max(.3,Math.min(1.42,Math.sqrt(rate)));
      const alpha = clamp(reveal * (star.radius ? .96 : .045 + .15*star.shade) * shine * brightness);
      const active = star === hoveredStar;
      const radius = star.radius ? star.radius*Math.min(width/1440,height/1024) : .45+star.shade**7*1.65;
      context.fillStyle = active ? "#fff2cb" : star.radius ? "rgba(255,245,218,"+alpha+")" : "rgba(232,218,248,"+alpha+")";
      if (star.radius) {
        context.shadowColor = "#ffdba9";
        context.shadowBlur = radius*(.65+shine*1.25);
      }
      context.beginPath();
      context.arc(star.x,star.y,active?Math.max(3.5,radius):radius,0,Math.PI*2);
      context.fill();
      if (star.radius) context.shadowBlur = 0;
    }
    for (const twinkle of twinkles) {
      const phase = (mapTime + twinkle.offset) % twinkle.interval;
      if (phase >= 1.4) continue;
      const strength = Math.sin(Math.PI*phase/1.4)**2 * reveal;
      const {x,y} = starPositions[twinkle.starIndex];
      const radius = twinkle.size*(.6 + strength*.4);
      context.strokeStyle = "rgba(238,228,255,"+strength*.94+")";
      context.lineWidth = 1;
      context.shadowColor = "#c8adff";
      context.shadowBlur = 9*strength;
      context.beginPath();
      context.moveTo(x-radius*.65,y);
      context.lineTo(x+radius*.65,y);
      context.moveTo(x,y-radius);
      context.lineTo(x,y+radius);
      context.stroke();
    }
    context.shadowBlur = 0;
  }
  requestAnimationFrame(draw);
}

function nearestStar(event) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  let nearest;
  const hitPadding = event.pointerType === "touch" ? 15 : 6;
  let distance = hitPadding;
  for (const star of starPositions) {
    const radius = (star.radius ?? 0)*Math.min(width/1440,height/1024);
    const delta = Math.hypot(x-star.x,y-star.y) - radius;
    if (delta < distance) {
      nearest = star;
      distance = delta;
    }
  }
  return nearest;
}
canvas.addEventListener("pointermove",event => {
  if (!mapActive || !detail.hidden) return;
  hoveredStar = nearestStar(event);
  if (hoveredStar) tooltipAt(hoveredStar.record.name,hoveredStar.x,hoveredStar.y);
  else tooltip.hidden = true;
});
canvas.addEventListener("pointerleave",() => {
  hoveredStar = undefined;
  tooltip.hidden = true;
});
canvas.addEventListener("pointerup",event => {
  if (event.pointerType === "touch" && mapActive && detail.hidden) {
    hoveredStar = nearestStar(event);
    if (hoveredStar) tooltipAt(hoveredStar.record.name,hoveredStar.x,hoveredStar.y);
  }
});
stage.addEventListener("click",event => {
  if (!detail.contains(event.target) && !event.target.closest(".ring")) hideDetail();
});
detail.querySelector(".close").addEventListener("click",() => hideDetail(true));
document.addEventListener("keydown",event => {
  if (event.key === "Escape" && !detail.hidden && !marketIndex.open) hideDetail(true);
});
cue.addEventListener("click",() => scrollTo({
  top:mapStop(),
  behavior:reducedMotion.matches ? "instant" : "smooth"
}));

function renderIndex() {
  const query = search.value.trim().toLowerCase();
  const matches = records.filter(record => record.name.toLowerCase().includes(query));
  const fragment = document.createDocumentFragment();
  for (const record of matches) {
    const button = element("button","");
    button.type = "button";
    button.append(element("span","",record.name),element("span","",format.format(record.total)));
    button.addEventListener("click",() => {
      marketIndex.close();
      showDetail(record,document.querySelector(".index-button"),"#c1adf9");
    });
    fragment.append(button);
  }
  results.replaceChildren(matches.length ? fragment : element("p","source","일치하는 상권이 없어요."));
  results.scrollTop = 0;
}
document.querySelector(".index-button").addEventListener("click",() => {
  renderIndex();
  marketIndex.showModal();
  search.focus();
});
search.addEventListener("input",renderIndex);
addEventListener("resize",() => { resize(); updateScroll(); });
addEventListener("scroll",updateScroll,{passive:true});
resize();
timeInput.addEventListener("input",updateMapTime);
updateMapTime();
updateScroll();
if (location.hash === "#map") {
  scrollTo(0, mapStop());
  updateScroll();
}
requestAnimationFrame(draw);
