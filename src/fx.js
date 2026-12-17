import * as THREE from 'three';
import { skills } from './skills.js';

// One dynamic batch for camera-facing sparks, one for curved ribbons in world space.
// The same shader data is shared by every actor, including summoned creatures.
const vertexHead = `
  attribute vec4 origin; // xyz and shape
  attribute vec4 tint;
  attribute vec4 dims;
  attribute vec3 axis;
  varying vec4 vTint;
  varying vec2 vUv;
  varying float vShape;
  void main(){
    vShape = origin.w;
    vTint = tint;
`;
const particleVertex = vertexHead + `
    vUv = vec2(position.x * 2. - 1., position.y);
    vec4 center = modelViewMatrix * vec4(origin.xyz, 1.);
    vec2 dir = (mat3(modelViewMatrix) * axis).xy;
    dir = dot(dir, dir) > .00001 ? normalize(dir) : vec2(0., 1.);
    center.xy += vec2(dir.y, -dir.x) * vUv.x * dims.x + dir * vUv.y * dims.y;
    gl_Position = projectionMatrix * center;
  }
`;
const ribbonVertex = vertexHead + `
    vUv = position.xy;
    float taper = .02 + sin(position.x * 3.14159);
    vec3 local;
    if (vShape > 2.5) {
      vec2 forward = vec2(sin(dims.z), cos(dims.z));
      vec2 offset = forward * dims.x * position.x
        + vec2(forward.y, -forward.x) * dims.y * taper * position.y;
      local = vec3(offset.x, 0., offset.y);
    } else {
      float angle = dims.z + dims.w * position.x;
      float radius = dims.x + dims.y * (vShape < .5 ? taper : 1.) * position.y;
      local = vec3(radius * sin(angle), axis.x * position.x, radius * cos(angle));
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(origin.xyz + local, 1.);
  }
`;

const fragmentHead = `
  varying vec4 vTint;
  varying vec2 vUv;
  varying float vShape;
  void main(){
    vec3 light = vTint.rgb;
    float a = 0.;
    float cover = .62;
`;
// Mix translucent color with additive light to keep the hue visible on sunlit ground.
const fragmentEnd = `
    gl_FragColor = vec4(light, 1.);
    #include <colorspace_fragment>
    gl_FragColor *= clamp(a * vTint.a, 0., 1.);
    gl_FragColor.a *= cover;
  }
`;

const particleFragment = fragmentHead + `
    vec2 p = abs(vUv);
    float r2 = dot(p,p);
    if (vShape < .5) { // soft light
      a = pow(max(0., 1. - r2), 3.);
      cover = .14;
    } else if (vShape < 1.5) { // flying sliver
      float d = p.x + p.y * .8;
      a = 1. - smoothstep(.16, .95, d);
      light += vec3(.7) * (1. - smoothstep(0., .27, d));
    } else if (vShape < 2.5) { // four pointed glint
      float d = sqrt(p.x) + sqrt(p.y);
      a = 1. - smoothstep(.52, 1., d);
      light += vec3(.9) * (1. - smoothstep(.05, .48, d));
    } else if (vShape < 3.5) { // dust
      a = 1. - smoothstep(.08, .98, r2);
      cover = 1.;
    } else { // solid five-pointed star, readable against both sky and terrain
      float angle = atan(max(p.x, .00001), vUv.y);
      float sector = abs(mod(angle + .628319, 1.256637) - .628319);
      float d = sqrt(r2) * cos(1.256637 - sector);
      a = 1. - smoothstep(.27, .32, d);
      light = mix(light + vec3(.24, .12, .01), vec3(.19, .046, .004), smoothstep(.15, .22, d));
      cover = 1.;
    }
` + fragmentEnd;

const ribbonFragment = fragmentHead + `
    float u = vUv.x;
    float y = vUv.y;
    if (vShape > 2.5) {
      float line = abs(y);
      a = (1. - smoothstep(.08, 1., line)) * (.56 + .44 * u);
      light += vec3(.67) * (1. - smoothstep(.01, .18, line));
    } else if (vShape < .5) {
      float edge = abs(y - .48);
      float trail = smoothstep(-1., .48, y) * (1. - smoothstep(.48, 1., y));
      float thread = 1. - smoothstep(.01, .055, abs(y + .42));
      a = (trail + thread * .5) * smoothstep(0., .5, u);
      light += vec3(1.4) * (1. - smoothstep(.01, .135, edge));
      cover = .78;
    } else {
      float d = abs(y);
      float rim = 1. - smoothstep(.015, .115, d);
      a = rim + .38 * (1. - smoothstep(0., 1., d));
      if (vShape > 1.5) {
        float sector = abs(fract(u * 24.) * 2. - 1.);
        float gem = abs(sector + abs(y - .44) * 1.1 - .32);
        a += .8 * (1. - smoothstep(.015, .095, gem));
        a += .65 * (1. - smoothstep(.01, .06, abs(y - .87)));
      }
      light += vec3(.5) * rim;
    }
` + fragmentEnd;

function batch(scene, curved, max) {
  const geo = new THREE.InstancedBufferGeometry();
  const count = curved ? 96 : 1;
  const pos = [], indices = [];
  for (let i = 0; i <= count; i++) {
    pos.push(i / count, -1, 0, i / count, 1, 0);
    const k = 2 * i;
    if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
  }
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const [key, n] of [['origin', 4], ['tint', 4], ['dims', 4], ['axis', 3]]) {
    const data = new THREE.InstancedBufferAttribute(new Float32Array(n * max), n);
    geo.setAttribute(key, data.setUsage(THREE.DynamicDrawUsage));
  }
  const { origin, tint, dims, axis } = geo.attributes;
  const material = new THREE.ShaderMaterial({
    vertexShader: curved ? ribbonVertex : particleVertex,
    fragmentShader: curved ? ribbonFragment : particleFragment,
    transparent: true, depthWrite: false, toneMapped: false,
    side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = curved ? 'Ribbons' : 'Sparks';
  mesh.frustumCulled = false;
  mesh.renderOrder = curved ? 5 : 6;
  mesh.visible = false;
  scene.add(mesh);

  let n = 0;
  return {
    add(x, y, z, mode, color, alpha, w, h, angle = 0, span = 0, dx = 0, dy = 0, dz = 0) {
      if (n >= max || alpha <= 0 || w <= 0 || h <= 0) return;
      origin.setXYZW(n, x, y, z, mode);
      tint.setXYZW(n, color.r, color.g, color.b, alpha);
      dims.setXYZW(n, w, h, angle, span);
      axis.setXYZ(n, dx, dy, dz);
      n++;
    },
    flush() {
      geo.instanceCount = n;
      mesh.visible = n > 0;
      if (n) {
        for (const a of [origin, tint, dims, axis]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, n * a.itemSize);
          a.needsUpdate = true;
        }
      }
      n = 0;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      material.dispose();
    }
  };
}

const [amber, gold, ice, mint, ruby, flame, violet, dust, pearl, turquoise] = [
  0xff982d, 0xffd268, 0x52dfff, 0x36f5aa, 0xfe2644, 0xff521b, 0xc588ff, 0xb8a785, 0xfff9dc, 0x22e7da
].map(hex => new THREE.Color(hex));
const TAU = Math.PI * 2;
const random = (low, high) => low + Math.random() * (high - low);
const easeOut = t => 1 - (1 - t) ** 3;

export class Effects {
  constructor(scene) {
    this.particles = batch(scene, false, 1024);
    this.ribbons = batch(scene, true, 64);
    this.timeline = [];
    this.audio = new Sound();
  }

  unlock() { this.audio.unlock(); }
  setMuted(value) { this.audio.setMuted(value); }
  setMix(values) { this.audio.setMix(values); }

  emit(type, x = 0, z = 0, yaw = 0, magnitude = 1) {
    // Link strength changes ornamentation, never the visible reach of a skill.
    const combo = type.startsWith('combo-');
    const finisher = combo && magnitude > 1;
    const scale = combo || type === 'stun' ? 1 : magnitude;
    this.audio.play(combo ? (finisher ? 'combo-finish' : 'combo-link') : type);
    if (type === 'select' || type === 'cue') return;
    const later = (life, draw, delay = 0) => {
      if (this.timeline.length < 1400) this.timeline.push({ life, draw, age: -delay });
    };
    const sprite = (mode, color, opacity, px, y, pz, w, h, dx = 0, dy = 0, dz = 0) => {
      this.particles.add(x + px * scale, y * scale, z + pz * scale, mode, color, opacity,
        w * scale, h * scale, 0, 0, dx, dy, dz);
    };
    const line = (color, opacity, px, y, pz, angle, length, width) => {
      this.ribbons.add(x + px * scale, y * scale, z + pz * scale, 3, color, opacity,
        length * scale, width * scale, angle);
    };
    const ring = (color, start, end, duration, height = .09, delay = 0, glyphs = false) => {
      later(duration, t => {
        const r = start + (end - start) * easeOut(t);
        this.ribbons.add(x, height * scale, z, glyphs ? 2 : 1, color, 1 - t ** 1.6,
          r * scale, Math.min(r * .58, glyphs ? .4 : .23) * scale, yaw + t * .5, TAU);
      }, delay);
    };
    const flare = (color, y, size, duration = .23, offset = 0, delay = 0) => {
      const dx = Math.sin(yaw) * offset, dz = Math.cos(yaw) * offset;
      later(duration, t => {
        const s = size * (1 - t);
        sprite(0, color, .73 * (1 - t), dx, y, dz, s, s);
        sprite(2, pearl, 1 - t * t, dx, y, dz, s * 1.36, s * .72);
      }, delay);
    };
    const sweep = (color, direction, radius, span, duration, slope, width, delay = 0) => {
      later(duration, t => {
        const start = Math.max(0, t * 1.4 - .4) ** 2;
        const end = easeOut(Math.min(1, (t + .025) * 1.25));
        const y = 1.08 + (start - .5) * slope;
        const angle = yaw + (start - .5) * direction * span;
        this.ribbons.add(x, y * scale, z, 0, color, 1 - t ** 2,
          radius * scale, width * scale, angle, direction * span * (end - start),
          (end - start) * slope * scale);
        const a = yaw + (end - .5) * direction * span;
        sprite(0, color, .7 * (1 - t), Math.sin(a) * radius, 1.08 + slope * (end - .5),
          Math.cos(a) * radius, width, width);
      }, delay);
    };

    // Ballistic embers use their velocity for alignment. Floating motes turn into stars.
    const spray = (color, count, { y = 1, speed = 4, up = 1.6, gravity = 7, life = .57,
        width = .07, mode = 1, radius = 0, delay = .045, spread = TAU, angle = yaw } = {}) => {
      for (let i = 0; i < count; i++) {
        const a = angle + random(-.5, .5) * spread;
        const dx = Math.sin(a), dz = Math.cos(a);
        const initial = radius * random(.3, 1);
        const v = speed * random(.18, 1.12);
        const vertical = up * random(.4, 1.5) + random(-.5, .5);
        const size = width * random(.6, 1.3);
        const height = y + random(-.15, .18);
        later(life * random(.63, 1.3), (t, seconds) => {
          const distance = initial + v * seconds * (1 - .4 * t);
          const py = height + seconds * (vertical - gravity * seconds * .5);
          if (py < 0) return;
          const vy = vertical - gravity * seconds;
          const fade = 1 - t * t;
          const s = size * (mode === 3 ? .45 + t : fade);
          if (mode === 3) {
            sprite(3, color, .36 * fade, dx * distance, py, dz * distance, s, s);
          } else if (mode === 2) {
            sprite(2, color, fade, dx * distance, py, dz * distance, s, s * 1.6);
          } else {
            sprite(1, color, fade, dx * distance, py, dz * distance, s,
              s * (1 + v * .77), dx * v, vy, dz * v);
          }
        }, Math.random() * delay);
      }
    };
    const float = (color, count, height = 1.7) => spray(color, count, {
      mode: 2, speed: .45, radius: .73, y: .2, up: height, gravity: .6,
      life: 1.1, width: .11, delay: .3
    });
    const smoke = (color, count, spread = TAU) => spray(color, count, {
      mode: 3, y: .14, speed: 2.4, radius: .3, up: .55, gravity: .4,
      life: .54, width: .4, delay: .14, spread, angle: yaw + Math.PI
    });

    switch (type) {
      case 'stun': {
        const height = magnitude + .24;
        const radius = Math.min(.78, .36 + magnitude * .09);
        later(.75, t => {
          const fade = Math.min(1, (1 - t) * 7);
          for (let i = 0; i < 3; i++) {
            const a = yaw + TAU * (i / 3 + t * 1.2);
            const px = Math.sin(a) * radius, pz = Math.cos(a) * radius;
            const y = height + .055 * Math.sin(2 * a);
            this.ribbons.add(x, y, z, 0, amber, fade, radius, .074, a - 1.92, 1.92);
            sprite(0, amber, .6 * fade, px, y, pz, .33, .33);
            sprite(4, gold, fade, px, y, pz, .21, .21, .42 * Math.sin(a), 1, 0);
          }
        });
        break;
      }
      case 'combo-crescent': {
        // Counter-sweep across the initial cut, leaving stars along its edge.
        const r = skills.crescent.range;
        sweep(turquoise, -1, r * .86, Math.PI, .42, 1.24, .31, .045);
        if (finisher) sweep(pearl, 1, r * .83, Math.PI, .48, 1.28, .21, .12);
        const count = finisher ? 17 : 9;
        for (let i = 0; i < count; i++) {
          const u = i / (count - 1);
          const a = yaw + (.5 - u) * Math.PI;
          const dx = Math.sin(a), dz = Math.cos(a);
          later(.41, t => {
            const d = r * (.86 + .14 * easeOut(t));
            const y = 1.08 + (u - .5) * 1.24 + t * .64;
            const s = (i % 2 ? .19 : .32) * (1 - t * t);
            sprite(2, gold, 1 - t, dx * d, y, dz * d, s, s * 1.8);
            if (finisher) sprite(1, amber, 1 - t, dx * d, y, dz * d, .08, s * 2, dx, .4, dz);
          }, .045 + .34 * (1 - Math.cbrt(1 - u)));
        }
        break;
      }
      case 'combo-dash': {
        // Two filaments unwind along the path, leaving a clear core for the player.
        const dx = Math.sin(yaw), dz = Math.cos(yaw);
        const distance = skills.dash.range, travel = skills.dash.duration * .45;
        for (let i = 0; i <= 24; i++) {
          const u = i / 24, d = distance * u;
          later(.32, t => {
            const a = TAU * u + t * 1.2;
            for (const side of [-1, 1]) {
              const lateral = Math.cos(a) * side * (.72 + .4 * t);
              const y = .86 + Math.sin(a) * side * .66;
              sprite(1, side > 0 ? gold : ice, 1 - t, dx * d + dz * lateral, y,
                dz * d - dx * lateral, .088 * (1 - t), .28, dx, 0, dz);
            }
          }, u * travel);
        }
        if (finisher) {
          flare(gold, .87, .92, .32, distance + 1.13, travel);
          later(.39, t => {
            for (let i = -3; i <= 3; i++) {
              const a = yaw + i * .31;
              line(i % 2 ? gold : ice, 1 - t * t, dx * distance, .47, dz * distance,
                a, 1.8 * easeOut(t), .15 * (1 - t));
            }
          }, travel);
        }
        break;
      }
      case 'combo-quake': {
        // A crown rises as the base shockwave reaches the rim.
        const r = skills.quake.range;
        const count = finisher ? 20 : 12;
        if (finisher) ring(gold, r * .62, r * .94, .61, .17, .16, true);
        later(.55, t => {
          const rise = easeOut(Math.min(1, t * 3.5));
          const fade = 1 - t * t;
          for (let i = 0; i < count; i++) {
            const a = yaw + TAU * i / count;
            const height = (i % 2 ? .82 : 1.38) * rise * magnitude;
            const d = r * (.81 + .1 * rise);
            const dx = Math.sin(a), dz = Math.cos(a);
            const color = finisher && i % 2 === 0 ? gold : violet;
            sprite(0, color, .69 * fade, dx * d, .19, dz * d, .55, .4);
            sprite(1, color, fade, dx * d, height * .5, dz * d, .24 * fade,
              height * .55, dx * .31, 1, dz * .31);
            const tip = d + height * .155;
            sprite(2, pearl, fade, dx * tip, height, dz * tip, .21, .34);
          }
        }, .16);
        break;
      }
      case 'crescent': {
        const r = skills.crescent.range;
        // Contact is at the midpoint of the swing, after the first half of the arc.
        sweep(amber, 1, r, Math.PI, .34, .16, .44, -.048);
        sweep(gold, 1, r * .89, Math.PI, .38, .16, .085, -.036);
        sweep(amber, 1, r * .67, Math.PI, .29, .22, .19, -.04);
        flare(gold, 1.12, .58, .2, r * .95);
        spray(gold, 31, { radius: r * .9, speed: 2.3, width: .057,
          up: 1.4, gravity: 5.2, spread: Math.PI, life: .53, delay: .16 });
        break;
      }
      case 'dash': {
        const dx = Math.sin(yaw), dz = Math.cos(yaw);
        const distance = skills.dash.range, travelTime = skills.dash.duration * .45;
        later(travelTime + .25, (t, seconds) => {
          const head = distance * Math.min(1, seconds / travelTime);
          const tail = distance * Math.max(0, (seconds - travelTime) / .25) ** 2;
          const fade = 1 - t ** 3;
          line(turquoise, fade, dx * tail, .21, dz * tail, yaw, head - tail, .39 * fade);
          for (const side of [-.37, .37]) {
            line(ice, fade, dx * tail + dz * side, .59, dz * tail - dx * side, yaw, head - tail, .09);
          }
        });
        for (let i = 0; i < 21; i++) {
          const u = i / 20;
          const side = random(-.46, .46);
          const y = random(.21, .9);
          later(.29, t => {
            const d = distance * u;
            sprite(2, ice, 1 - t, dx * d + dz * side, y + t * .53, dz * d - dx * side,
              .078 * (1 - t), .12 * (1 - t));
          }, u * travelTime);
        }
        flare(turquoise, .9, .78, .18, distance, travelTime);
        break;
      }
      case 'quake':
        ring(violet, .35, skills.quake.range, .55, .13);
        ring(violet, .6, skills.quake.range - .44, .71, .09, .055, true);
        flare(violet, .3, .98, .28);
        // Short ground fissures open outwards behind the shock wave.
        for (let i = 0; i < 11; i++) {
          const a = yaw + TAU * i / 11 + random(-.15, .15);
          const length = random(1.38, 2.11);
          const bend = a + random(-.52, .52);
          const outer = random(.84, 1.77);
          later(.57, (t, seconds) => {
            const strength = 1 - t * t;
            line(violet, strength, 0, .084, 0, a, length * Math.min(1, seconds / .095), .12);
            const reach = Math.max(0, Math.min(1, (seconds - .095) / .09));
            line(violet, strength, Math.sin(a) * length, .084, Math.cos(a) * length,
              bend, outer * reach, .089);
          });
        }
        spray(violet, 33, { y: .27, radius: 2.52, speed: 4, up: 3.02, gravity: 9.6, delay: .17 });
        smoke(dust, 8);
        break;
      case 'levelup':
        ring(gold, .47, 1.32, 1.16, .11, 0, true);
        float(gold, 21, 2.12);
        later(1.08, t => {
          for (let i = 0; i < 8; i++) {
            const a = yaw + TAU * i / 8 + t * 1.92;
            const r = .89 * (1 - t * t);
            const y = .16 + 2.33 * t;
            sprite(1, gold, Math.sin(Math.PI * t), Math.sin(a) * r, y, Math.cos(a) * r, .07, .49);
          }
        });
        flare(gold, 2.36, .65, .44, 0, .94);
        break;
      case 'swing':
      case 'backhand':
      case 'enemy': {
        const enemy = type === 'enemy';
        const side = type === 'backhand' ? 1 : -1;
        const color = enemy ? ruby : amber;
        const r = enemy ? 1.97 : 1.8;
        sweep(color, side, r, 2.86, .27, side * .86, .39);
        sweep(enemy ? flame : gold, side, r - .36, 2.45, .25, side * .68, .05, .025);
        spray(color, 9, { radius: 1.4, speed: 2.7, up: .75, life: .34, spread: 2.5, width: .045 });
        break;
      }
      case 'thrust': {
        const dx = Math.sin(yaw), dz = Math.cos(yaw);
        for (const offset of [-.17, 0, .17]) {
          later(.21, t => {
            const d = .85 + 1.46 * easeOut(t);
            const w = offset === 0 ? .14 : .045;
            sprite(1, gold, 1 - t * t, dx * d + dz * offset, 1.07 + offset, dz * d - dx * offset,
              w * (1 - t), 1.28 * (1 - t ** 2), dx, .04, dz);
          });
        }
        flare(amber, 1.1, .5, .19, 2, .045);
        spray(gold, 8, { radius: 1.6, speed: 4, width: .043, up: .55, spread: .4, life: .31 });
        break;
      }
      case 'impact':
        ring(flame, .45, 3.28, .52);
        ring(amber, .28, 2.35, .37, .13, .06);
        flare(flame, .38, 1.23);
        spray(amber, 31, { y: .26, speed: 6.1, up: 3.4, gravity: 10 });
        smoke(dust, 14);
        break;
      case 'roll':
        smoke(dust, 11, 2.68);
        break;
      case 'guard':
        sweep(ice, -1, .92, 1.74, .18, .78, .085);
        flare(ice, 1.22, .27, .13, .72);
        break;
      case 'good':
        flare(ice, 1.18, .96, .25, .52);
        ring(ice, .36, 1.55, .34, .95);
        spray(ice, 19, { speed: 6.2, spread: 3.55, up: 1.85, life: .45 });
        break;
      case 'perfect':
        flare(gold, 1.09, 2.3, .34, .38);
        flare(ice, 1.09, 1.02, .33, .38, .1);
        ring(pearl, .33, 3.4, .5, .92);
        ring(amber, .44, 4.3, .72, .12, .055);
        ring(gold, .2, 1.28, 1.52, .08, 0, true);
        spray(gold, 48, { speed: 7.3, up: 2.4, gravity: 9.2, width: .093, life: .74 });
        spray(ice, 19, { speed: 5, up: 3.3, gravity: 8, width: .061, life: .94 });
        float(gold, 24);
        break;
      case 'release':
        ring(gold, 2.6, .1, .23, .2);
        ring(amber, .3, 3.35, .42, .15, .12);
        flare(amber, 1, 1.85, .3, 0, .075);
        spray(flame, 24, { speed: 7.3, up: 2.3 });
        spray(gold, 15, { speed: 5.5, up: 1.5 });
        break;
      case 'hit':
      case 'hurt': {
        const color = type === 'hit' ? amber : ruby;
        flare(color, 1, .64, .14);
        spray(color, 13, { width: .065, life: .34, up: 1.3, speed: 5.2 });
        break;
      }
      case 'death':
        smoke(violet, 11);
        float(amber, 18, 1.46);
        ring(violet, 1, .1, .7);
        break;
      case 'loot':
        flare(gold, .8, .41, .38);
        float(gold, 8);
        break;
      case 'craft':
        flare(amber, 1.18, .99, .23);
        spray(amber, 21, { y: .65, up: 3.25, speed: 2.1 });
        ring(gold, .45, 1.12, .81, .1, 0, true);
        break;
      case 'heal':
      case 'travel':
      case 'summon':
      case 'rage': {
        const color = { heal: mint, travel: ice, summon: violet, rage: ruby }[type];
        ring(color, .35, type === 'heal' ? .98 : 1.65, 1.12, .09, 0, true);
        float(color, 22, 2.35);
        if (type === 'rage') spray(flame, 33, { y: .3, up: 4.6, gravity: 5, speed: 2.45 });
        else ring(color, 1.08, .16, .73, 1.39, .18);
        break;
      }
      case 'victory':
        flare(gold, 1.48, 1.45, .5);
        ring(gold, .48, 3.5, 1.63, .12, 0, true);
        spray(gold, 61, { y: .2, up: 5.7, speed: 3.95, life: 1.73, gravity: 6, delay: .56 });
        float(ice, 22, 2.6);
        break;
    }
  }

  update(dt) {
    let active = 0;
    for (const item of this.timeline) {
      item.age += dt;
      if (item.age >= item.life) continue;
      if (item.age >= 0) item.draw(item.age / item.life, item.age);
      this.timeline[active++] = item;
    }
    this.timeline.length = active;
    this.particles.flush();
    this.ribbons.flush();
  }

  clear() {
    this.timeline.length = 0;
    this.particles.flush();
    this.ribbons.flush();
  }

  dispose() {
    this.clear();
    this.particles.dispose();
    this.ribbons.dispose();
    this.audio.ctx?.close();
  }
}

// Synthetic foley. Create audio only after a gesture and reuse a single noise sample.
const uiSounds = new Set(['select', 'craft', 'travel', 'loot', 'levelup', 'victory']);

class Sound {
  muted = false;
  last = new Map();
  mix = { master: 1, combat: 1, ui: 1 };
  channels = {};

  get masterLevel() { return this.muted ? 0 : .66 * this.mix.master; }

  unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    if (!this.ctx) {
      try {
        const ctx = this.ctx = new Context();
        this.master = ctx.createGain();
        this.master.gain.value = this.masterLevel;
        this.master.connect(ctx.destination);
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -19;
        limit.ratio.value = 6;
        limit.attack.value = .004;
        limit.release.value = .17;
        limit.connect(this.master);
        // Place each fader after both paths, so even delayed sound follows its slider.
        for (const name of ['combat', 'ui']) {
          const input = ctx.createGain();
          const fader = ctx.createGain();
          fader.gain.value = this.mix[name];
          input.connect(fader).connect(limit);
          const echo = ctx.createDelay();
          echo.delayTime.value = .115;
          const wet = ctx.createGain();
          wet.gain.value = .13;
          const lowpass = ctx.createBiquadFilter();
          lowpass.frequency.value = 2400;
          input.connect(echo).connect(lowpass).connect(wet).connect(fader);
          this.channels[name] = { input, fader };
        }
        this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const channel = this.noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = random(-1, 1);
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(value) {
    this.muted = value;
    if (this.ctx) this.fade(this.master.gain, this.masterLevel);
  }

  setMix(values) {
    for (const name of Object.keys(this.mix)) {
      if (!Number.isFinite(values?.[name])) continue;
      const value = THREE.MathUtils.clamp(values[name], 0, 1);
      if (this.mix[name] === value) continue;
      this.mix[name] = value;
      if (!this.ctx) continue;
      if (name === 'master') this.fade(this.master.gain, this.masterLevel);
      else this.fade(this.channels[name].fader.gain, value);
    }
  }

  fade(param, value) {
    const now = this.ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else {
      const current = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(current, now);
    }
    param.linearRampToValueAtTime(value, now + .012);
  }

  play(type) {
    const ctx = this.ctx;
    const channel = uiSounds.has(type) ? 'ui' : 'combat';
    if (!ctx || !this.masterLevel || !this.mix[channel] || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    if (now - (this.last.get(type) ?? -1) < .035) return;
    this.last.set(type, now);
    const voice = (shape, hz, end, duration, volume, delay, attack) => {
      const start = now + delay;
      const source = shape === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
      const level = ctx.createGain();
      let carrier = source;
      if (shape === 'noise') {
        source.buffer = this.noise;
        carrier = ctx.createBiquadFilter();
        carrier.type = 'bandpass';
        carrier.Q.value = .84;
        source.connect(carrier);
      } else source.type = shape;
      carrier.frequency.setValueAtTime(hz, start);
      carrier.frequency.exponentialRampToValueAtTime(end, start + duration);
      level.gain.setValueAtTime(.00001, start);
      level.gain.linearRampToValueAtTime(volume, start + attack);
      level.gain.exponentialRampToValueAtTime(.00001, start + duration);
      carrier.connect(level).connect(this.channels[channel].input);
      source.start(start);
      source.stop(start + duration + .015);
    };
    const tone = (hz, end, duration, volume, delay = 0, shape = 'sine') =>
      voice(shape, hz, end, duration, volume, delay, .005);
    const hiss = (hz, end, duration, volume, attack = .006, delay = 0) =>
      voice('noise', hz, end, duration, volume, delay, attack);
    const thump = (volume = .46, delay = 0) => {
      tone(159, 39, .35, volume, delay);
      hiss(790, 120, .26, volume, .005, delay);
    };
    const clang = (hz, duration, volume = .13, delay = 0) => {
      hiss(3650, 1300, .17, volume * 1.5, .004, delay);
      tone(hz, hz * .992, duration, volume, delay);
      tone(hz * 1.48, hz * 1.475, duration * .74, volume * .6, delay);
      tone(hz * 2.66, hz * 2.68, duration * .45, volume * .23, delay);
    };
    const motif = (notes, step, length = .7) => notes.forEach((hz, i) => {
      tone(hz, hz, length, .137, step * i);
      tone(hz * 2, hz * 2, length * .72, .032, step * i);
    });

    switch (type) {
      case 'combo-link':
        motif([659.25, 987.77], .061, .38);
        break;
      case 'combo-finish':
        motif([659.25, 987.77, 1318.51], .065, .62);
        break;
      case 'crescent':
        hiss(3050, 260, .45, .41, .046);
        tone(418, 86, .33, .135, .025, 'triangle');
        clang(660, .63, .097, .063);
        break;
      case 'dash':
        hiss(320, 2950, .36, .34, .14);
        tone(196, 785, .32, .109);
        hiss(2200, 425, .22, .21, .025, .237);
        tone(988, 659, .23, .084, .26);
        break;
      case 'quake':
        thump(.66);
        tone(96, 32, .88, .34, 0, 'triangle');
        hiss(632, 107, .91, .42, .054);
        thump(.28, .135);
        clang(294, .69, .068, .194);
        break;
      case 'levelup':
        motif([392, 493.88, 587.33, 783.99], .104, .88);
        clang(1174.66, .84, .063, .408);
        break;
      case 'swing':
      case 'backhand':
      case 'thrust':
      case 'enemy': {
        const pitch = ({ enemy: .61, swing: 1, backhand: .83, thrust: 1.3 })[type] * random(.92, 1.08);
        hiss(2250 * pitch, 250, .33, .35, .053);
        tone(358 * pitch, 97, .19, .084, .028, 'triangle');
        break;
      }
      case 'impact':
        thump(.66);
        hiss(1220, 145, .72, .45);
        break;
      case 'roll':
        hiss(760, 230, .41, .28, .07);
        hiss(420, 185, .18, .29, .01, .19);
        break;
      case 'guard':
        hiss(1300, 330, .23, .21, .034);
        clang(415, .18, .045);
        break;
      case 'good':
        clang(730, .55);
        thump(.24);
        break;
      case 'perfect':
        thump(.54);
        clang(880, 1.68, .17);
        clang(1320, 1.12, .085, .069);
        hiss(3100, 150, .87, .34, .055);
        tone(329, 81, .92, .13);
        break;
      case 'release':
        hiss(330, 2350, .18, .27, .104);
        thump(.65, .105);
        clang(440, .5, .092, .12);
        break;
      case 'hit':
        thump(.31);
        hiss(random(1620, 2450), 730, .13, .39);
        break;
      case 'hurt':
        thump(.48);
        tone(247, 52, .34, .24, 0, 'triangle');
        break;
      case 'death':
        tone(193, 50, .77, .27, 0, 'triangle');
        hiss(1230, 220, .78, .28, .058);
        break;
      case 'loot': motif([880, 1318.5], .068, .35); break;
      case 'craft': clang(660, .54); clang(990, .68, .12, .175); break;
      case 'heal': motif([523, 659, 784], .083); break;
      case 'summon':
      case 'rage':
        hiss(165, 960, .76, .47, .23);
        tone(53, type === 'rage' ? 132 : 220, .91, .25, 0, 'triangle');
        thump(.34, .24);
        break;
      case 'travel':
        hiss(260, 2900, .72, .31, .26);
        motif([330, 494, 660], .116, .88);
        break;
      case 'victory': motif([293.66, 440, 587.33, 739.99, 880], .138, 1.4); break;
      case 'select':
        hiss(2700, 1120, .062, .114, .003);
        tone(748, 506, .085, .083, 0, 'triangle');
        break;
      case 'cue': tone(987.8, 1046.5, .19, .102); tone(1480, 1480, .145, .041); break;
    }
  }
}
