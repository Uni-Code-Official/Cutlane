import effects from "./preset-effects.json";
import cuts from "./preset-cuts.json";
import type { ProgramAudio } from "./timeline-signal";
export type { ProgramAudio } from "./timeline-signal";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Program = "vhs" | "camcorder" | "burn" | "counter" | "stream" | "rain" | "hud"
  | "telemetry" | "radar" | "glitch" | "terminal" | "code" | "biometric" | "map" | "status" | "graffiti"
  | "spectrum" | "waveform" | "frequency-ring" | "scope"
  | "bass" | "kick" | "snare" | "hat" | "beat-glow" | "transient";

const effectRecords = effects as Record<string, { program?: Program }>;
const cutRecords = cuts as Record<string, { program?: Program }>;
export const effectProgram = (id: string) => Object.hasOwn(effectRecords, id) ? effectRecords[id].program : undefined;
export const cutProgram = (id?: string) => id && Object.hasOwn(cutRecords, id) ? cutRecords[id].program : undefined;

const signalPrograms = new Set<Program>([
  "waveform","scope","spectrum","frequency-ring","bass","kick","snare","hat","beat-glow","transient",
]);
export const programUsesAudio = (id?: Program) => id !== undefined && signalPrograms.has(id);
const cyan = "#71f3df";
const lime = "#c6ffa1";
const paper = "#e9fafa";
const red = "#ff5f73";
const code = [
  "import { timeline } from './edit';",
  "const frame = timeline.current();",
  "const count = Math.ceil(duration * fps);",
  "for (let i = 0; i < count; i += 1) {",
  "  const phase = i / count;",
  "  layer.opacity = ease(phase);",
  "  frame.composite(layer);",
  "  output.write(frame);",
  "}",
  "await output.finish();",
  "export default output;",
];
const seed = (value: number) => {
  const flux = Math.sin(value * 127.1 + 3.71) * 43758.5453;
  return flux - Math.floor(flux);
};

function timecode(time: number, fps: number, decimal = false) {
  const frames = Math.max(0, Math.floor(time * fps + 1e-7));
  const seconds = Math.floor(frames / fps);
  const values = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return values.map((value) => String(value).padStart(2, "0")).join(":") +
    (decimal ? "." : ":") + String(decimal ? Math.floor((frames % fps) * 100 / fps) : frames % fps).padStart(2, "0");
}

export function paintProgram(ctx: Context, program: Program, time: number, fps: number, weight = 1, audio?: ProgramAudio) {
  if (weight <= 0) return;
  const { width, height } = ctx.canvas;
  const w = 960, h = 540;
  ctx.save();
  ctx.scale(width / w, height / h);
  ctx.globalAlpha *= weight;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 2;
  const rect = (x: number, y: number, span: number, tall: number, color: string) => {
    ctx.fillStyle = color; ctx.fillRect(x, y, span, tall);
  };
  const label = (text: string, x: number, y: number, size = 18, color = paper) => {
    ctx.font = `600 ${size}px Consolas, monospace`;
    ctx.textBaseline = "top";
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, 900 - Math.max(0, x - 28));
  };
  const line = (points: number[][], color = cyan, stroke = 2) => {
    ctx.strokeStyle = color; ctx.lineWidth = stroke; ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  };
  const arc = (x: number, y: number, r: number, color: string, start = 0, end = Math.PI * 2, stroke = 2) => {
    ctx.strokeStyle = color; ctx.lineWidth = stroke;
    ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), start, end); ctx.stroke();
  };
  const dot = (x: number, y: number, radius: number, color: string) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI); ctx.fill();
  };
  const corners = (x: number, y: number, span: number, tall: number, size: number, color = cyan) => {
    for (const dx of [0, 1]) for (const dy of [0, 1]) {
      const left = x + dx * span, top = y + dy * tall;
      line([[left + size * (1 - 2 * dx), top], [left, top], [left, top + size * (1 - 2 * dy)]], color, 2.5);
    }
  };
  const battery = (x: number, y: number, level = 3) => {
    ctx.strokeStyle = paper;
    ctx.strokeRect(x, y, 52, 20);
    rect(x + 54, y + 5, 4, 10, paper);
    for (let index = 0; index < level; index++) rect(x + 4 + index * 15, y + 4, 12, 12, paper);
  };
  const timeline = (x: number, y: number, span: number) => {
    for (let i = 0; i <= 30; i++) rect(x + i * span / 30, y, 2, i % 5 === 0 ? 17 : 7, cyan);
    rect(x + (time * 29 % span), y - 3, 3, 26, paper);
  };
  const graph = (x: number, y: number, span: number, tall: number, wave: number[]) => {
    if (!wave.length) return;
    const hop = Math.max(1, Math.floor(wave.length / 180));
    const points = [];
    for (let index = 0; index < wave.length; index += hop)
      points.push([x + span * index / Math.max(1, wave.length - 1), y - tall * wave[index]]);
    line(points, cyan, 2.2);
  };
  switch (program) {
    case "vhs":
    case "camcorder": {
      if (program === "camcorder") {
        corners(58, 66, 844, 408, 27, paper);
        line([[454,270],[506,270]],paper);
        line([[480,244],[480,296]],paper);
        battery(837, 82);
        label("REC", 106, 82, 21);
        label(timecode(time, fps), 74, 435, 21);
        label("F 2.8  ·  1/48", 717, 435, 18);
        if (Math.floor(time * 2) % 2 === 0) dot(84, 93, 7, red);
      } else {
        rect(31, 30, 164, 68, "#1d132948");
        label("SP   REC ▶", 49, 43, 26, paper);
        label(timecode(time, fps).slice(0, 8), 47, 457, 23, paper);
        rect(32, 508 - (time * 26 % 67), 888, 1.5, "#f4f0ee76");
        rect(35, 513 - (time * 26 % 67), 880, 1, "#ca9fee44");
      }
      break;
    }
    case "burn":
    case "counter": {
      const x = program === "burn" ? 353 : 695;
      const y = program === "burn" ? 435 : 31;
      rect(x - 12, y - 9, 272, 55, program === "burn" ? "#0b1013d9" : "#092729dc");
      rect(x - 12, y - 9, 3, 55, program === "burn" ? paper : cyan);
      label(timecode(time, fps), x, y, program === "burn" ? 34 : 24);
      if (program === "counter") label(`FRAME ${String(Math.round(time * fps)).padStart(6,"0")}`, x, y + 26, 12, cyan);
      break;
    }
    case "stream":
    case "rain": {
      const cols = program === "rain" ? 26 : 16;
      const rows = 14;
      const glyphs = program === "rain" ? "01XYZ0/+" : "010110101";
      for (let col = 0; col < cols; col++) {
        const head = (time * (3.4 + 8 * seed(col + 17)) + seed(col * 8) * rows) % rows;
        const lane = seed(col * 17 + 8);
        for (let row = 0; row < rows; row++) {
          const behind = (head - row + rows) % rows;
          if (behind > 4 + lane * 9) continue;
          const flicker = seed(col * 44 + row * 112 + Math.floor(time * 12));
          const light = Math.round(Math.max(0, 1 - behind / (5 + lane * 9)) * 245).toString(16).padStart(2, "0");
          const color = behind < 1 ? paper : (program === "rain" ? "#47e89b" : "#64e2fb") + light;
          label(glyphs[Math.floor(flicker * glyphs.length)], 23 + col * (914 / cols), 24 + row * 37, 23, color);
        }
      }
      break;
    }
    case "hud":
    case "telemetry":
    case "biometric": {
      corners(33, 31, 894, 478, 45);
      rect(42, 42, 272, 84, "#0a28338f");
      rect(644, 412, 272, 84, "#0a28338f");
      label(program === "biometric" ? "BIO SCAN  /  ACQUIRING" : program === "hud" ? "OPTICAL SYSTEM ONLINE" : "TELEMETRY  /  LIVE", 58, 53, 19, cyan);
      label(`CLOCK ${timecode(time, fps, true)}`, 58, 83, 17);
      label(program === "biometric" ? "SIGNAL WAVEFORM" : "POSITION & SIGNAL", 659, 422, 17, cyan);
      const trace = Array.from({ length: 45 }, (_, i) => program === "biometric"
        ? .25 * Math.sin(i * .48 - time * 8) + .62 * Math.exp(-Math.pow((i % 15 - 7) / 1.1, 2))
        : .43 * Math.sin(i * .34 - time * 5) + .15 * Math.sin(i * 1.52 + time * 4.1));
      graph(659, 474, 229, 25, trace);
      if (program === "hud") {
        arc(480,270,102,cyan,0,Math.PI*2,1.8);
        arc(480,270,79,paper,.11*Math.PI,1.9*Math.PI,1.2);
        corners(417,207,126,126,16,paper);
        timeline(394,462,171);
      } else if (program === "biometric") {
        const y = 93 + (time * 86 % 360);
        rect(270,y-6,420,18,"#48ffe837");
        line([[270,y],[690,y]],cyan,2);
        corners(268,91,424,358,23);
        for (let i = 0; i < 5; i++) arc(480,270,30 + 15*i,"#7affdf87",.16*Math.PI,1.85*Math.PI,1);
      } else {
        for (let i = 0; i < 12; i++) rect(56+i*20,465,14,14 + 79*seed(i + Math.floor(time*4)), "#78ffe68c");
        label(`RX  ${(19.0 + 1.9 * Math.sin(time/2)).toFixed(2)} Hz`, 62, 455, 15, paper);
      }
      break;
    }
    case "radar": {
      const phase = time * 1.82 - Math.PI / 2;
      const x = 691, y = 285, radius = 160;
      dot(x, y, radius, "#04292acc");
      [40,80,120,160].forEach((r) => arc(x,y,r,"#a6fbc460",0,2*Math.PI,1));
      line([[x-radius,y],[x+radius,y]],"#abffce56",1);
      line([[x,y-radius],[x,y+radius]],"#abffce56",1);
      const sweep = ctx.createConicGradient(phase,x,y);
      sweep.addColorStop(0,"#20ffae00"); sweep.addColorStop(.82,"#20ffae00");
      sweep.addColorStop(1,"#23ffd277");
      ctx.fillStyle=sweep; ctx.beginPath(); ctx.arc(x,y,radius,0,2*Math.PI); ctx.fill();
      line([[x,y],[x + radius*Math.cos(phase), y + radius*Math.sin(phase)]],lime,2.6);
      for (let i=0; i<9; i++) {
        const angle = seed(i * 7) * 2*Math.PI;
        const distance = radius * (.18+.74*seed(i * 3+45));
        const difference = ((phase-angle) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI);
        if (difference < 3.5) dot(x+distance*Math.cos(angle),y+distance*Math.sin(angle),4+(3.5-difference)/2,lime);
      }
      label("SCAN  /  BEARING",523,91,20,lime);
      label(`${String(Math.floor((phase+1000*2*Math.PI)*180/Math.PI)%360).padStart(3,"0")}°`,527,462,24,lime);
      break;
    }
    case "glitch": {
      const tick = Math.floor(time * 12);
      for (let i=0; i<7; i++) {
        const noise = seed(801*i+tick);
        const x = 50 + seed(i * 2 + tick * 3) * 650;
        const y = 65 + noise * 376;
        rect(x,y,96+seed(i+45)*177,9+noise*49,i%3===0?"#ff416b71":"#56f2e56b");
        line([[x,y-4],[x+61,y-4],[x+71,y+5],[x+150,y+5]],i%2?cyan:red);
        if (noise>.22) label(i%2?"CRC // OFFLINE":"0x7F  RESTART",x+13,y+4,16,i%2?cyan:red);
      }
      break;
    }
    case "terminal":
    case "code": {
      const x=program === "terminal" ? 82 : 494;
      const y=program === "terminal" ? 100 : 58;
      const span=program === "terminal" ? 736 : 409;
      rect(x,y,span,389,"#0a1319e0");
      rect(x,y,span,38,"#20343bfa");
      [red,"#f3c97a",cyan].forEach((color,i)=>dot(x+20+18*i,y+18,4,color));
      label(program === "terminal"?"Cutlane / Terminal":"render.ts",x+79,y+11,16,cyan);
      const messages=["$ cutlane render --active","Reading timeline…","Media streams ready.","Building composition…","Frames available.","> Ready"];
      const count=program === "terminal"? Math.min(messages.length,1+Math.floor(time*3.0)) : 12;
      ctx.save(); ctx.beginPath();ctx.rect(x+4,y+40,span-8,343);ctx.clip();
      for (let i=0; i<count; i++) {
        const scroll = program === "code" ? Math.floor(time * 2.7) : 0;
        const message = program === "terminal" ? messages[i] : code[(i + scroll) % code.length];
        const yy=y+57+i*26-(program==="code" ? (time*2.7-scroll)*26 : 0);
        if (program === "code") label(String(i+1+scroll).padStart(2,"0"),x+16,yy,15,"#679692");
        label(message,x+(program==="terminal"?20:55),yy,program==="terminal"?24:17,i%3===0?cyan:paper);
      }
      if (program === "terminal" && Math.floor(time*2)%2===0) rect(x+24,y+58+count*26,13,23,cyan);
      ctx.restore();
      break;
    }
    case "map": {
      const x=505, y=56;
      rect(x,y,402,404,"#082d34d9");
      for (let i=0;i<11;i++) {
        line([[x+19+i*35,y+31],[x+19+i*35,y+377]],"#70b0a62e",1);
        line([[x+19,y+31+i*34],[x+370,y+31+i*34]],"#70b0a62e",1);
      }
      for (let i=0;i<7;i++) {
        const trace = Array.from({length:9},(_,j)=>[x+29+j*43,y+51+i*44+31*seed(i*20+j)]);
        line(trace,i%2?"#699ba484":"#92bfb161",i%2?1.6:2.3);
      }
      const track = [[566,386],[603,315],[662,329],[694,219],[749,181],[811,216],[858,143]];
      line(track,cyan,4);
      for (const [xx,yy] of track) dot(xx,yy,4,paper);
      const speed = time * .96 % (track.length-1);
      const k = Math.floor(speed), p = speed-k;
      const [xx,yy] = track[k], [nx,ny] = track[k+1];
      dot(xx+(nx-xx)*p,yy+(ny-yy)*p,9,"#f8b989");
      corners(x,y,402,404,25);
      label("ROUTE / LOCAL GRID",522,68,18,cyan);
      label("N ▲",852,421,21);
      break;
    }
    case "status": {
      rect(52,40,856,60,"#111a27ab");
      label("CAM   A",74,57,24);
      battery(820,60,2+Number(time%12<6));
      for (let i=0;i<5;i++) rect(707+i*14,78-i*5,9,5+i*5,i>2?"#f0f5f37d":paper);
      label("SD", 612,58,20);
      rect(550,58,25,25,"#4bceaa");
      label("4K", 552,62,14,"#132023");
      break;
    }
    case "graffiti": {
      ctx.save();
      ctx.translate(172,382); ctx.rotate(-.16);
      const written = Math.min(7, Math.floor(time * 14));
      const text = "CUTLANE".slice(0,written);
      ctx.font = "italic 900 116px sans-serif";
      ctx.lineWidth=22; ctx.strokeStyle="#201b3699"; ctx.strokeText(text,0,0,800);
      ctx.lineWidth=8; ctx.strokeStyle="#fffff0"; ctx.strokeText(text,0,0,800);
      ctx.fillStyle="#ec61aa"; ctx.fillText(text,0,0,800);
      for (let i=0;i<written*8;i++) {
        const x=seed(i*91+8)*(written*68), y=15+seed(i*16+9)*139;
        dot(x,y,1+seed(i*31)*6,i%3===0?cyan:"#ec61aa");
      }
      ctx.restore();
      break;
    }
    case "kick":
    case "transient":
    case "snare": {
      const impulse = program === "kick" ? audio?.kick : program === "snare" ? audio?.snare : audio?.transient;
      if (!impulse) break;
      ctx.globalAlpha *= Math.min(1,impulse * (program === "snare" ? .75 : .92));
      rect(0,0,w,h,program === "snare" && Math.floor(time * fps) % 2 === 0 ? "#102234" : paper);
      if (program === "snare") {
        ctx.globalAlpha *= .64;
        for (let y=0;y<h;y+=13) rect(0,y,w,1.8,cyan);
      }
      break;
    }
    case "hat": {
      const intensity = audio?.hat ?? 0;
      if (intensity < .04) break;
      for (let i=0;i<24;i++) {
        const x=48+865*seed(i*18+Math.floor(time*10));
        const y=65+411*seed(i*70+Math.floor(time*10));
        const radius=3+16*intensity*seed(i*41);
        if (seed(i*55) > intensity) continue;
        line([[x-radius,y],[x+radius,y]],cyan,1.8);
        line([[x,y-radius],[x,y+radius]],paper,1.8);
        dot(x,y,2.8,paper);
      }
      break;
    }
    case "bass":
    case "beat-glow": {
      const amplitude = program === "bass" ? Math.max(audio?.bands[0] ?? 0,audio?.bands[1] ?? 0,.87*(audio?.kick ?? 0))
        : Math.max(audio?.transient ?? 0,.49*(audio?.energy ?? 0));
      if (!amplitude) break;
      ctx.globalAlpha *= amplitude;
      const outer = ctx.createRadialGradient(480,270,205,480,270,523);
      outer.addColorStop(0, "#40b5d300");
      outer.addColorStop(.67, program === "bass" ? "#9f77f25a" : "#87ffe068");
      outer.addColorStop(1, program === "bass" ? "#c987ffca" : "#fffff3b5");
      ctx.fillStyle = outer;
      ctx.fillRect(0,0,w,h);
      break;
    }
    case "waveform":
    case "scope": {
      if (program === "scope") {
        rect(70,322,820,147,"#071824bf");
        for (let i=0; i<=8; i++) line([[83+i*98,343],[83+i*98,458]],"#87e9e94d",1);
        for (let i=0; i<=4; i++) line([[83,343+i*28],[867,343+i*28]],"#87e9e94d",1);
        label("AUDIO / TIME DOMAIN",90,330,15,cyan);
      }
      line([[85,400],[875,400]],"#caffef70",1.3);
      graph(85,400,790,program==="scope"?67:104,audio?.waveform ?? []);
      break;
    }
    case "spectrum":
    case "frequency-ring": {
      const bins = audio?.bands ?? [];
      if (program === "frequency-ring") {
        arc(480,270,107,"#7cfdf27a",0,2*Math.PI,1.5);
        for (let i=0;i<48 && bins.length;i++) {
          const bin = bins[Math.floor(Math.min(i,47-i) * bins.length / 24)];
          const angle = i*2*Math.PI/48 - Math.PI/2;
          const length = 6 + 102*bin;
          line([[480+107*Math.cos(angle),270+107*Math.sin(angle)],
            [480+(107+length)*Math.cos(angle),270+(107+length)*Math.sin(angle)]],i%4===0?paper:cyan,3);
        }
      } else {
        const bandWidth=790/Math.max(1,bins.length);
        bins.forEach((bin,i)=> {
          const height=4+198*bin;
          rect(85+i*bandWidth,459-height,bandWidth*.69,height,i%2?cyan:"#e1d4ff");
        });
        if (bins.length) line([[85,464],[875,464]],"#8affec81");
      }
      break;
    }
  }
  ctx.restore();
}

export const programCutWeight = (progress: number) =>
  progress > 0 && progress < 1 ? Math.sin(Math.PI * progress) ** 1.25 : 0;
