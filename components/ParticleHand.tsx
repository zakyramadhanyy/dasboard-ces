"use client";
import { tr } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { FINGERS } from "@/lib/model";
import { useApp } from "@/lib/store";
import { KNUCKLES, TIPS, handCloud } from "@/lib/hand-shape";
import { PressureMap } from "./Bits";

/*
 * Tangan dari partikel, diadaptasi dari komponen ParticleAgent: permukaan gelap mengilap dengan cahaya di tepi.
 * Semua gerak dihitung di GPU; CPU hanya mengirim gaya tiap jari, jadi laju rekam tidak terganggu.
 */
const VERT = `
attribute vec3 aPos;
attribute vec3 aNor;
attribute vec3 aSeed;
attribute vec4 aInfo;    // jari, jenis, jarak ke bantalan, bobot di bantalan
uniform vec2 uCenter;
uniform vec2 uScale;
uniform float uSize;
uniform float uTime;
uniform float uArrive;
uniform float uOn;
uniform float uMirror;
uniform float uDensity;
uniform vec2 uTurn;
uniform vec4 uForce;     // 0..1 untuk ibu jari, telunjuk, tengah, manis
uniform vec4 uSeen;
uniform vec3 uColor[4];
uniform vec3 uInk;       // putih di tema gelap, tinta gelap di tema terang
varying float vAlpha;
varying vec3 vColor;

vec3 turn(vec3 v, vec2 by) {
  float cy = cos(by.x), sy = sin(by.x), cp = cos(by.y), sp = sin(by.y);
  vec3 a = vec3(cy * v.x + sy * v.z, v.y, -sy * v.x + cy * v.z);
  return vec3(a.x, cp * a.y - sp * a.z, sp * a.y + cp * a.z);
}

void main() {
  vec4 mine = vec4(equal(vec4(floor(aInfo.x + 0.5)), vec4(0.0, 1.0, 2.0, 3.0)));
  float sensed = dot(mine, vec4(1.0));
  float press = dot(uForce, mine);
  float seen = dot(uSeen, mine);
  float taxel = aInfo.y;
  float reach = aInfo.z;
  vec3 tint = uColor[0] * mine.x + uColor[1] * mine.y + uColor[2] * mine.z + uColor[3] * mine.w;

  // Tekanan menyala di bantalan, lalu merambat turun ke telapak sebagai gelombang.
  float pool = exp(-reach * reach * 70.0) * press;
  float wave = pow(0.5 + 0.5 * sin(reach * 26.0 - uTime * 8.0), 5.0) * exp(-reach * 1.9) * press * (1.0 - taxel);
  float glow = pool * 0.9 + wave * 0.75;

  vec3 drift = vec3(sin(uTime * (0.5 + aSeed.x) + aSeed.y * 6.283), cos(uTime * (0.4 + aSeed.y) + aSeed.z * 6.283), sin(uTime * (0.45 + aSeed.z) + aSeed.x * 6.283));
  vec3 p = aPos + (drift * 0.0035 + aNor * wave * 0.022) * (1.0 - taxel);
  // Tangan terbentuk dari debu saat pertama tampil.
  float here = clamp(uArrive * 1.7 - aSeed.x * 0.7, 0.0, 1.0);
  here = 1.0 - pow(1.0 - here, 3.0);
  p = mix((aSeed - 0.5) * vec3(4.0, 3.0, 2.0), p, here);

  vec3 n = aNor;
  p.x *= uMirror;
  n.x *= uMirror;
  p = turn(p, uTurn);
  n = turn(n, uTurn);
  float persp = 6.0 / (6.0 - p.z);
  gl_Position = vec4(uCenter + p.xy * persp * uScale, 0.0, 1.0);

  float facing = dot(n, normalize(vec3(-p.xy, 6.0 - p.z)));
  float rim = pow(1.0 - clamp(abs(facing), 0.0, 1.0), 2.4);
  float key = max(dot(n, normalize(vec3(-0.5, 0.8, 0.55))), 0.0);
  float light = 0.08 + 0.35 * key * key + 1.15 * rim;
  light *= mix(0.35, 1.0, sensed) * mix(0.5, 1.0, uOn);
  light += glow;
  light = mix(light, (mix(0.2, 0.42, uOn) + 0.2 * seen) + press * aInfo.w * 1.2, taxel);
  light *= mix(0.08, 1.0, smoothstep(-0.2, 0.15, facing));
  light *= smoothstep(-1.2, -0.62, aPos.y);
  light *= 0.86 + 0.14 * sin(uTime * 1.3 + aSeed.x * 40.0);
  light *= mix(0.35, 1.0, here) * mix(uDensity, 1.0, taxel * 0.6);

  vColor = mix(uInk, tint, clamp(glow * 1.6 + taxel * 0.75, 0.0, 1.0) * sensed);
  vAlpha = clamp(light, 0.0, 1.0);
  gl_PointSize = max(1.0, uSize * (0.8 + 0.6 * min(light, 1.2)) * persp * (0.75 + 0.5 * aSeed.y));
}`;

const FRAG = `
precision mediump float;
varying float vAlpha;
varying vec3 vColor;
void main() {
  float a = smoothstep(0.5, 0.22, length(gl_PointCoord - 0.5)) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}`;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const COLORS = [0, 1].map((t) => FINGERS.flatMap((f) => rgb(f.rgb[t])));
/** Tengah gambar dan ukuran tangan dalam satuan bentuk. */
const MID = { x: 0.13, y: 0.1 };
const SPAN = { w: 1.6, h: 2.4 };

type Live = { force: number[]; seen: boolean[]; on: boolean; mirror: number; dark: boolean };

function start(canvas: HTMLCanvasElement, box: HTMLElement, live: { current: Live }) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const cloud = handCloud();
  const buffers = ([["aPos", cloud.pos, 3], ["aNor", cloud.nor, 3], ["aSeed", cloud.seed, 3], ["aInfo", cloud.info, 4]] as const).map(([name, data, size]) => {
    const buffer = gl.createBuffer();
    const at = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
    return buffer;
  });
  const u = (name: string) => gl.getUniformLocation(program, name);
  const at = { center: u("uCenter"), scale: u("uScale"), size: u("uSize"), time: u("uTime"), arrive: u("uArrive"), on: u("uOn"), mirror: u("uMirror"), density: u("uDensity"), turn: u("uTurn"), force: u("uForce"), seen: u("uSeen"), color: u("uColor"), ink: u("uInk") };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const force = [0, 0, 0, 0];
  const seen = [0, 0, 0, 0];
  let on = live.current.on ? 1 : 0, time = 0, arrive = reduced ? 1 : 0, raf = 0, last = 0, visible = false;
  let look = 0, aim = 0;

  const measure = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const unit = Math.min(h / SPAN.h, w / SPAN.w);
    const cx = w / 2 - MID.x * unit * live.current.mirror, cy = h / 2 + MID.y * unit;
    box.style.setProperty("--u", `${unit}px`);
    box.style.setProperty("--cx", `${cx}px`);
    box.style.setProperty("--cy", `${cy}px`);
    gl.uniform2f(at.center, (cx / w) * 2 - 1, 1 - (cy / h) * 2);
    gl.uniform2f(at.scale, (unit * 2) / w, (unit * 2) / h);
    gl.uniform1f(at.size, Math.max(1.1, unit * 0.0078) * dpr);
    gl.uniform1f(at.density, Math.min(1, Math.max(0.28, (unit / 210) ** 0.9)));
    draw();
  };
  const draw = () => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(at.color, live.current.dark ? COLORS[0] : COLORS[1]);
    gl.uniform3fv(at.ink, live.current.dark ? [1, 1, 1] : [0.05, 0.12, 0.09]);
    gl.uniform1f(at.time, time);
    gl.uniform1f(at.arrive, arrive);
    gl.uniform1f(at.on, on);
    gl.uniform1f(at.mirror, live.current.mirror);
    gl.uniform2f(at.turn, reduced ? 0 : Math.sin(time * 0.5) * 0.1 + look, reduced ? 0 : Math.sin(time * 0.37) * 0.03);
    gl.uniform4fv(at.force, force);
    gl.uniform4fv(at.seen, seen);
    gl.drawArrays(gl.POINTS, 0, cloud.count);
  };
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduced) time += dt;
    arrive = Math.min(1, arrive + dt / 1.3);
    const quick = Math.min(1, dt * 16), slow = Math.min(1, dt * 3);
    for (let i = 0; i < 4; i++) {
      force[i] += (Math.min(1.1, live.current.force[i] / 2.6) - force[i]) * quick;
      seen[i] += ((live.current.seen[i] ? 1 : 0) - seen[i]) * slow;
    }
    on += ((live.current.on ? 1 : 0) - on) * slow;
    look += (aim - look) * slow;
    draw();
    raf = requestAnimationFrame(tick);
  };
  const move = (e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    aim = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width)) * 0.22;
  };
  const leave = () => { aim = 0; };
  const size = new ResizeObserver(measure);
  const watch = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible) { last = performance.now(); raf = requestAnimationFrame(tick); }
  });
  size.observe(box);
  watch.observe(canvas);
  box.addEventListener("pointermove", move);
  box.addEventListener("pointerleave", leave);
  measure();
  return {
    measure,
    stop() {
      cancelAnimationFrame(raf);
      size.disconnect();
      watch.disconnect();
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerleave", leave);
      buffers.forEach((b) => gl.deleteBuffer(b));
      gl.deleteProgram(program);
    },
  };
}

/** Jari yang paling dekat dengan titik layar, atau null bila di luar jari. */
function fingerAt(box: HTMLElement, x: number, y: number, mirror: number) {
  const r = box.getBoundingClientRect();
  const v = (name: string) => parseFloat(box.style.getPropertyValue(name));
  const px = ((x - r.left - v("--cx")) / v("--u")) * mirror, py = -(y - r.top - v("--cy")) / v("--u");
  const dist = TIPS.map((t, i) => {
    const k = KNUCKLES[i], dx = t[0] - k[0], dy = t[1] - k[1];
    const s = Math.min(1, Math.max(0, ((px - k[0]) * dx + (py - k[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - k[0] - dx * s, py - k[1] - dy * s);
  });
  const best = dist.indexOf(Math.min(...dist));
  return dist[best] < 0.15 ? best : null;
}

export function ParticleHand({ force, seen = [true, true, true, true], on = true, hand, labels = false, onPress, className = "" }: {
  /** Gaya tiap jari dalam newton: ibu jari, telunjuk, tengah, manis. */
  force: number[]; seen?: boolean[]; on?: boolean; hand: "kanan" | "kiri"; labels?: boolean; onPress?: (finger: number) => void; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { dark } = useApp();
  const mirror = hand === "kanan" ? 1 : -1;
  const live = useRef<Live>({ force, seen, on, mirror, dark });
  const [failed, setFailed] = useState(false);
  useEffect(() => { live.current = { force, seen, on, mirror, dark }; });
  useEffect(() => {
    if (!canvas.current || !box.current) return;
    const engine = start(canvas.current, box.current, live);
    if (!engine) { setFailed(true); return; }
    return engine.stop;
  }, [mirror]);

  if (failed) return <div className="maps">{FINGERS.map((f, i) => <div key={f.name}><PressureMap force={force[i]} finger={i} />{labels && <b>{tr(f.name)}</b>}</div>)}</div>;
  return (
    <div ref={box} className={`hand ${className}`} role="img" aria-label={tr("Tangan dengan sensor di ujung ibu jari, telunjuk, jari tengah, dan jari manis")}
      onPointerDown={onPress && ((e) => { const f = box.current && fingerAt(box.current, e.clientX, e.clientY, mirror); if (f !== null) onPress(f); })}>
      <canvas ref={canvas} aria-hidden />
      {labels && FINGERS.map((f, i) => (
        <span key={f.name} aria-hidden style={{ left: `calc(var(--cx) + ${TIPS[i][0] * mirror} * var(--u))`, top: `calc(var(--cy) - ${TIPS[i][1] + 0.13} * var(--u))`, color: force[i] > 0.1 ? f.color : undefined }}>{tr(f.short)}</span>
      ))}
    </div>
  );
}
