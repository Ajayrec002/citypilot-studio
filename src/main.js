import { parseTelemetry, relativeRoll, tiltInput, freshSample } from "./telemetry.js";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
const $ = (id) => document.getElementById(id),
  stage = $("stage"),
  clamp = T.MathUtils.clamp,
  smooth = (a, b, k, dt) => T.MathUtils.lerp(a, b, 1 - Math.exp(-k * dt));
let seed = 7342;
function rnd() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function texture(fn, n = 256, srgb = false) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  fn(c.getContext("2d"), n);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const noise = texture((c, n) => {
  let im = c.createImageData(n, n);
  for (let i = 0; i < im.data.length; i += 4) {
    let v = 110 + Math.floor(rnd() * 110);
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
    im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0);
}, 128);
const asphalt = texture(
  (c, n) => {
    c.fillStyle = "#444950";
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 45000; i++) {
      const v = 55 + Math.floor(rnd() * 35);
      c.fillStyle = "rgb(" + v + "," + (v + 4) + "," + (v + 7) + ")";
      c.fillRect(rnd() * n, rnd() * n, 1, 1);
    }
  },
  256,
  true,
);
asphalt.repeat.set(40, 40);
const grass = texture(
  (c, n) => {
    c.fillStyle = "#4a6841";
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 20000; i++) {
      let v = 50 + rnd() * 55;
      c.fillStyle =
        "rgb(" + Math.floor(v * 0.7) + "," + Math.floor(v) + "," + Math.floor(v * 0.52) + ")";
      c.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  },
  256,
  true,
);
grass.repeat.set(10, 10);
const architecture = [
  {
    name: "Azure curtain wall",
    body: "#627e91",
    glass: "#28637e",
    light: "#bedfef",
    rows: 18,
    cols: 7,
    wx: 0.92,
    wy: 0.84,
    metal: 0.62,
  },
  {
    name: "Jade cylindrical tower",
    body: "#678f88",
    glass: "#306461",
    light: "#b7d5ca",
    rows: 15,
    cols: 10,
    wx: 0.9,
    wy: 0.84,
    metal: 0.55,
  },
  {
    name: "Sandstone office",
    body: "#d2b793",
    glass: "#42606f",
    light: "#d4e1dd",
    rows: 11,
    cols: 5,
    wx: 0.62,
    wy: 0.68,
    metal: 0.18,
  },
  {
    name: "Terracotta heritage",
    body: "#a45d41",
    glass: "#405b69",
    light: "#a7bcc1",
    rows: 5,
    cols: 5,
    wx: 0.48,
    wy: 0.68,
    metal: 0.04,
  },
  {
    name: "Ivory apartment",
    body: "#d9d6bd",
    glass: "#587f91",
    light: "#e0eeef",
    rows: 8,
    cols: 5,
    wx: 0.62,
    wy: 0.59,
    metal: 0.07,
  },
  {
    name: "Charcoal industry",
    body: "#4c555a",
    glass: "#52717e",
    light: "#cedade",
    rows: 3,
    cols: 5,
    wx: 0.78,
    wy: 0.5,
    metal: 0.24,
  },
  {
    name: "Painted residential",
    body: "#b8c4b0",
    glass: "#405c6b",
    light: "#afccd7",
    rows: 3,
    cols: 4,
    wx: 0.48,
    wy: 0.6,
    metal: 0.04,
  },
  {
    name: "Copper modern",
    body: "#a67a57",
    glass: "#455a68",
    light: "#c2d2d1",
    rows: 13,
    cols: 6,
    wx: 0.7,
    wy: 0.78,
    metal: 0.38,
  },
];
function facade(style) {
  const a = architecture[style],
    windows = [];
  for (let y = 0; y < a.rows; y++)
    for (let x = 0; x < a.cols; x++) windows.push({ x, y, lit: rnd() > 0.81, c: rnd() });
  const draw = (ctx, n, kind) => {
    const isColor = kind === "color",
      isRough = kind === "rough",
      isHeight = kind === "height";
    ctx.fillStyle = isColor ? a.body : isRough ? "#cecece" : isHeight ? "#d3d3d3" : "#000000";
    ctx.fillRect(0, 0, n, n);
    const cw = n / a.cols,
      ch = n / a.rows;
    if (isColor) {
      for (let i = 0; i < 2500; i++) {
        const v = rnd() > 0.5 ? 255 : 0;
        ctx.fillStyle = "rgba(" + v + "," + v + "," + v + ",.035)";
        ctx.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      if (style === 3) {
        ctx.strokeStyle = "rgba(67,35,23,.28)";
        ctx.lineWidth = 1.2;
        for (let j = 0; j < n; j += 11) {
          ctx.beginPath();
          ctx.moveTo(0, j);
          ctx.lineTo(n, j);
          ctx.stroke();
          for (let k = j % 22 ? 0 : 14; k < n; k += 28) {
            ctx.beginPath();
            ctx.moveTo(k, j);
            ctx.lineTo(k, j + 11);
            ctx.stroke();
          }
        }
      }
    }
    for (const w of windows) {
      const xx = w.x * cw,
        yy = w.y * ch,
        mx = ((1 - a.wx) * cw) / 2,
        my = ((1 - a.wy) * ch) / 2;
      if (isColor) {
        ctx.fillStyle = "rgba(15,31,36,.65)";
        ctx.fillRect(xx + mx - 1, yy + my - 1, cw * a.wx + 2, ch * a.wy + 2);
        const g = ctx.createLinearGradient(xx, yy, xx + cw * 0.75, yy + ch);
        g.addColorStop(0, w.lit ? "#e3cba0" : a.light);
        g.addColorStop(0.22, w.lit ? "#c0935f" : a.glass);
        g.addColorStop(1, w.lit ? "#8b694d" : "#243e4c");
        ctx.fillStyle = g;
      } else if (isRough) ctx.fillStyle = "#323232";
      else if (isHeight) ctx.fillStyle = "#535353";
      else ctx.fillStyle = w.lit ? "#c07f3d" : "#000000";
      ctx.fillRect(xx + mx, yy + my, cw * a.wx, ch * a.wy);
      if (isColor) {
        ctx.fillStyle = "rgba(205,224,229,.52)";
        ctx.fillRect(xx + cw * 0.5, yy + my, cw * 0.026, ch * a.wy);
        ctx.fillStyle = "rgba(10,22,28,.32)";
        ctx.fillRect(xx, yy + ch * 0.93, cw, ch * 0.035);
        if (style === 4) {
          ctx.fillStyle = "#efeadc";
          ctx.fillRect(xx + mx - cw * 0.04, yy + ch * 0.78, cw * (a.wx + 0.08), ch * 0.1);
        }
      }
    }
  };
  return {
    map: texture((c, n) => draw(c, n, "color"), 512, true),
    roughnessMap: texture((c, n) => draw(c, n, "rough"), 512),
    bumpMap: texture((c, n) => draw(c, n, "height"), 512),
    emissiveMap: texture((c, n) => draw(c, n, "emit"), 512, true),
  };
}
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(59, 1, 0.3, 1100),
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.domElement.className = "webgl";
stage.prepend(renderer.domElement);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.fog = new T.FogExp2(0xb3adb1, 0.0028);
const sky = new T.Mesh(
  new T.SphereGeometry(700, 32, 16),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new T.Color("#3e7598") },
      horizon: { value: new T.Color("#e3ae7b") },
      sunDir: { value: new T.Vector3(-0.58, 0.39, -0.74).normalize() },
    },
    vertexShader:
      "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec3 p;uniform vec3 top,horizon,sunDir;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){vec3 d=normalize(p);float t=pow(max(d.y,0.),.43);float a=max(0.,dot(d,sunDir));vec3 c=mix(horizon,top,t)+vec3(1.,.63,.25)*pow(a,16.)*.28;vec2 u=d.xz/max(.08,d.y+.24)*2.8;float f=.53*n(u)+.25*n(u*2.1)+.125*n(u*4.2)+.065*n(u*8.4);float cloud=smoothstep(.55,.77,f)*smoothstep(.02,.20,d.y);c=mix(c,mix(vec3(.46,.54,.64),vec3(1.15,.88,.65),pow(a,4.)),cloud*.65);c+=vec3(4.,2.8,1.4)*smoothstep(.9992,.9998,a);gl_FragColor=vec4(c,1.);}",
  }),
);
scene.add(sky);
const hemi = new T.HemisphereLight(0xb9daef, 0x626047, 2.3);
scene.add(hemi);
const sun = new T.DirectionalLight(0xffd7ac, 3.4);
sun.position.set(-150, 100, -150);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -170,
  right: 170,
  top: 170,
  bottom: -170,
  near: 1,
  far: 420,
});
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.3;
scene.add(sun, sun.target);
const pmrem = new T.PMREMGenerator(renderer);
const envScene = new T.Scene();
envScene.add(new T.Mesh(new T.SphereGeometry(50, 16, 8), sky.material.clone()));
const env = pmrem.fromScene(envScene, 0.05);
scene.environment = env.texture;
scene.environmentIntensity = 0.78;
const mat = (color, opt = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...opt });
const roadMat = mat(0x434b52, { roughness: 0.97, metalness: 0 }),
  grassMat = mat(0xffffff, { map: grass, roughness: 0.98 }),
  concrete = mat(0xb2ada1, { roughness: 0.96 }),
  lineMat = mat(0xd9dad1),
  yellow = mat(0xffd498),
  trunk = mat(0x66513e),
  leaf = mat(0xffffff, { roughness: 0.86 }),
  black = mat(0x162332, { metalness: 0.25, roughness: 0.48 }),
  white = mat(0xdce3e3, { metalness: 0.25, roughness: 0.34 }),
  cyan = mat(0x4fd7c7, { emissive: 0x398d81, emissiveIntensity: 1.7 }),
  amber = mat(0xffbe6e, { emissive: 0xff9e42, emissiveIntensity: 2.2 });
// World-space asphalt grain avoids the stretched highlights of per-box UVs.
roadMat.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 roadWorld;")
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvec4 rp = vec4(transformed,1.);\n#ifdef USE_INSTANCING\nrp=instanceMatrix*rp;\n#endif\nroadWorld=(modelMatrix*rp).xyz;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 roadWorld;")
    .replace(
      "#include <color_fragment>",
      "#include <color_fragment>\nfloat rg=fract(sin(dot(floor(roadWorld.xz*26.), vec2(12.9898,78.233)))*43758.5453);\nfloat wear=sin(roadWorld.x*.29+sin(roadWorld.z*.12))*sin(roadWorld.z*.17);\ndiffuseColor.rgb*=.94+.12*rg+.055*wear;",
    );
};
roadMat.customProgramCacheKey = () => "citypilot-asphalt-world-v3";
const foliageMap = texture(
  (ctx, n) => {
    ctx.fillStyle = "#c7d0af";
    ctx.fillRect(0, 0, n, n);
    for (let k = 0; k < 1600; k++) {
      let a = 120 + Math.floor(rnd() * 110);
      ctx.fillStyle =
        "rgba(" + a + "," + Math.min(255, a + 8) + "," + Math.max(65, a - 18) + ",.38)";
      ctx.beginPath();
      ctx.ellipse(
        rnd() * n,
        rnd() * n,
        1 + rnd() * 4,
        1 + rnd() * 3,
        rnd() * Math.PI,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  },
  256,
  true,
);
leaf.map = foliageMap;
leaf.bumpMap = noise;
leaf.bumpScale = 0.08;
const box = new T.BoxGeometry(1, 1, 1),
  dummy = new T.Object3D(),
  obstacles = [],
  batches = new Map(),
  color = new T.Color();
let instCount = 0;
function instance(key, geo, m, x, y, z, sx, sy, sz, rot = 0, tint = null) {
  if (!batches.has(key)) batches.set(key, { geo, m, list: [] });
  batches.get(key).list.push({ x, y, z, sx, sy, sz, rot, tint });
}
function block(key, m, x, y, z, sx, sy, sz, rot = 0, tint = null) {
  instance(key, box, m, x, y, z, sx, sy, sz, rot, tint);
}
function mesh(geo, m, x, y, z, group = scene) {
  let o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  group.add(o);
  return o;
}
function finishInstances() {
  for (const [key, b] of batches) {
    const m = new T.InstancedMesh(b.geo, b.m, b.list.length);
    b.list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (p.tint !== null) m.setColorAt(i, color.set(p.tint));
    });
    m.castShadow = !["lane", "cross", "road", "sidewalk", "grass", "park", "waterEdge"].includes(
      key,
    );
    m.receiveShadow = true;
    m.computeBoundingSphere();
    scene.add(m);
    instCount += b.list.length;
  }
}
const plane = new T.PlaneGeometry(720, 720);
let ground = mesh(plane, grassMat, 0, -0.12, 0);
ground.rotation.x = -Math.PI / 2;
ground.castShadow = false;
const cityMin = -180,
  cityMax = 180,
  cell = 45,
  road = 10,
  canalX = -45;
const facades = architecture.map((a, i) =>
  mat(0xffffff, {
    ...facade(i),
    metalness: a.metal,
    roughness: 0.78,
    bumpScale: 0.12,
    emissive: 0xffbb76,
    emissiveIntensity: 0.35,
  }),
);
const roof = mat(0x797e77, { roughnessMap: noise });
const poleGeo = new T.CylinderGeometry(0.12, 0.18, 1, 6),
  leafGeo = new T.IcosahedronGeometry(1, 2),
  shrubs = new T.IcosahedronGeometry(1, 0);
let buildingCount = 0,
  treeCount = 0;
const trim = mat(0xcec8b6, { roughness: 0.62 }),
  darkTrim = mat(0x465762, { metalness: 0.3, roughness: 0.45 }),
  roofRed = mat(0x8c4638, { roughnessMap: noise }),
  roofSlate = mat(0x364d59, { roughnessMap: noise }),
  bronze = mat(0xb99b6c, { metalness: 0.55, roughness: 0.36 }),
  glassRail = mat(0x83adba, { metalness: 0.5, roughness: 0.23 }),
  planter = mat(0x827769),
  goldStripe = mat(0xe0b974),
  orangePaint = mat(0xe9a45b, { roughness: 0.72 });
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 24),
  spire = new T.CylinderGeometry(0.035, 0.13, 1, 8),
  pyramid = new T.ConeGeometry(0.71, 1, 4),
  gable = new T.BufferGeometry();
{
  const a = [-0.5, 0, -0.5],
    b = [0.5, 0, -0.5],
    c = [0.5, 0, 0.5],
    d = [-0.5, 0, 0.5],
    e = [0, 1, -0.5],
    f = [0, 1, 0.5],
    v = [a, e, b, d, c, f, a, d, f, a, f, e, b, e, f, b, f, c, a, b, c, a, c, d];
  gable.setAttribute("position", new T.Float32BufferAttribute(v.flat(), 3));
  gable.computeVertexNormals();
}
const buildingTypes = new Set();
function body(type, x, z, w, d, h, y = 0.3, tint = null, round = false) {
  if (round)
    instance("roundFacade" + type, cylinder, facades[type], x, y + h / 2, z, w, h, d, 0, tint);
  else block("facade" + type, facades[type], x, y + h / 2, z, w, h, d, 0, tint);
}
function slab(x, y, z, w, d, material = trim, th = 0.22) {
  block("slab-" + material.uuid, material, x, y, z, w, th, d);
}
function rooftop(x, z, w, d, h) {
  slab(x, h + 0.38, z, w * 0.38, d * 0.3, darkTrim, 1.2);
  block("aircon", roof, x + w * 0.28, h + 0.66, z - d * 0.26, 1.15, 0.72, 1.1);
  block("aircon", roof, x + w * 0.12, h + 0.66, z - d * 0.26, 1.1, 0.72, 1.1);
}
function building(type, x, z, w, d, h, tint = null) {
  let highest = h + 0.3,
    extentW = w,
    extentD = d;
  buildingTypes.add(architecture[type].name);
  if (type === 0) {
    // Blue glass, stepped volume and crown
    body(type, x, z, w, d, h * 0.68, 0.3, tint);
    body(type, x + 0.9, z, w * 0.72, d * 0.73, h * 0.32, 0.3 + h * 0.68, tint);
    slab(x, 0.3 + h * 0.68, z, w + 0.2, d + 0.2, darkTrim, 0.35);
    slab(x + 0.9, h + 0.42, z, w * 0.76, d * 0.77, darkTrim, 0.4);
    block("crown", darkTrim, x + 0.9, h + 1.25, z, w * 0.49, 1.5, d * 0.5);
    instance("spire", spire, bronze, x + 0.9, h + 4, z, 0.9, 5.0, 0.9);
    highest = h + 6.5;
  } else if (type === 1) {
    // Rounded sea-green landmark
    body(1, x, z, w, d, h, 0.3, tint, true);
    for (let y of [h * 0.31, h * 0.62, h])
      instance("roundBand", cylinder, trim, x, y + 0.35, z, w * 1.035, 0.24, d * 1.035);
    instance("roundRoof", cylinder, darkTrim, x, h + 0.63, z, w * 0.83, 0.7, d * 0.83);
    highest = h + 1.3;
  } else if (type === 2) {
    // Sandstone institutional building with podium and pilasters
    body(2, x, z, w, d, h, 0.3, tint);
    slab(x, 0.3 + h, z, w + 0.65, d + 0.65, trim, 0.42);
    for (let k of [-0.4, -0.13, 0.13, 0.4]) {
      block("pilaster", trim, x + w * k, h * 0.49 + 0.3, z - d * 0.506, 0.28, h * 0.98, 0.36);
      block("pilaster", trim, x + w * k, h * 0.49 + 0.3, z + d * 0.506, 0.28, h * 0.98, 0.36);
    }
    slab(x, 2.9, z, w + 0.7, d + 0.7, trim, 0.36);
    rooftop(x, z, w, d, h);
  } else if (type === 3 || type === 6) {
    // Heritage masonry and painted pitched houses
    body(type, x, z, w, d, h, 0.3, tint);
    slab(x, h + 0.38, z, w + 0.6, d + 0.65, trim, 0.24);
    instance(
      type === 3 ? "gableRed" : "gableSlate",
      gable,
      type === 3 ? roofRed : roofSlate,
      x,
      h + 0.47,
      z,
      w + 0.7,
      2.3 + rnd() * 0.8,
      d + 0.7,
      type === 6 ? Math.PI / 2 : 0,
    );
    block("chimney", trim, x + w * 0.24, h + 2.05, z - d * 0.25, 0.7, 2, 0.7);
    highest = h + 3.5;
    extentW = Math.max(w, d) + 0.7;
    extentD = extentW;
  } else if (type === 4) {
    // Ivory apartments with projecting balconies
    body(type, x, z, w, d, h, 0.3, tint);
    for (let y = 3.4; y < h - 0.8; y += 3.25) {
      slab(x, y, z, w + 0.75, d + 0.8, trim, 0.23);
      block("balconyRail", glassRail, x, y + 0.38, z + d * 0.5 + 0.25, w * 0.83, 0.48, 0.08);
      block("balconyRail", glassRail, x, y + 0.38, z - d * 0.5 - 0.25, w * 0.83, 0.48, 0.08);
    }
    slab(x, h + 0.4, z, w + 0.4, d + 0.4, trim, 0.4);
    rooftop(x, z, w, d, h);
    extentW = w + 0.8;
    extentD = d + 0.8;
  } else if (type === 5) {
    // Warehouse with alternating sawtooth ridges
    body(type, x, z, w, d, h, 0.3, tint);
    for (let k of [-0.33, 0, 0.33])
      instance("sawtooth", gable, roofSlate, x + k * w, h + 0.32, z, w * 0.35, 1.6, d + 0.25);
    block("warehouseEntry", darkTrim, x, 1.7, z + d / 2 + 0.05, w * 0.46, 3, 0.16);
    highest = h + 2.2;
  } else {
    // Copper modern asymmetric upper tier
    body(type, x, z, w, d, h * 0.77, 0.3, tint);
    body(7, x - w * 0.09, z - d * 0.06, w * 0.72, d * 0.7, h * 0.23, 0.3 + h * 0.77, tint);
    slab(x, 0.3 + h * 0.77, z, w + 0.35, d + 0.35, bronze, 0.38);
    slab(x - w * 0.09, h + 0.4, z - d * 0.06, w * 0.76, d * 0.74, bronze, 0.34);
    rooftop(x, z, w * 0.6, d * 0.6, h);
  }
  obstacles.push({ x, z, w: extentW / 2 + 0.3, d: extentD / 2 + 0.3, h: highest + 1 });
  buildingCount++;
}
function bench(x, z, angle = 0) {
  block("benchWood", bronze, x, 0.48, z, 1.8, 0.14, 0.52, angle);
  block("benchLeg", darkTrim, x - 0.57, 0.24, z, 0.14, 0.47, 0.4, angle);
  block("benchLeg", darkTrim, x + 0.57, 0.24, z, 0.14, 0.47, 0.4, angle);
}
function parkFeatures(x, z, plaza = false) {
  for (const v of [-1, 1])
    for (const u of [-1, 1]) {
      block("flowerBed", planter, x + v * 9, 0.42, z + u * 10, 5.2, 0.24, 2.1);
      for (let i = 0; i < 6; i++)
        instance(
          "flowers",
          leafGeo,
          leaf,
          x + v * 9 - 2.2 + i * 0.85,
          0.62,
          z + u * 10,
          0.35,
          0.22,
          0.38,
          rnd() * 6.28,
          ["#e4ac4d", "#bd655d", "#b9a6cb"][i % 3],
        );
      bench(x + v * 9, z + u * 6);
    }
  if (!plaza) {
    instance("fountainBase", cylinder, trim, x, 0.57, z, 7.5, 0.7, 7.5);
    instance("fountainWater", cylinder, glassRail, x, 0.93, z, 6.8, 0.08, 6.8);
    instance("fountainCenter", cylinder, trim, x, 1.1, z, 1.3, 0.6, 1.3);
  }
}
function tree(x, z, scale = 1) {
  let h = (3.5 + rnd() * 1.8) * scale;
  instance("trunk", poleGeo, trunk, x, h * 0.42, z, scale, h * 0.84, scale);
  let tint = ["#547c42", "#7d9650", "#466b3f", "#93a15b", "#627e46", "#a18449"][
    Math.floor(rnd() * 5)
  ];
  instance(
    "leaves",
    leafGeo,
    leaf,
    x,
    h * 0.86,
    z,
    2.0 * scale,
    2.4 * scale,
    1.7 * scale,
    rnd() * 6.28,
    tint,
  );
  instance(
    "leaves",
    leafGeo,
    leaf,
    x + 0.8 * scale,
    h * 1.03,
    z - 0.4 * scale,
    1.25 * scale,
    1.4 * scale,
    1.25 * scale,
    rnd() * 6.28,
    tint,
  );
  instance(
    "leaves",
    leafGeo,
    leaf,
    x - 0.7 * scale,
    h * 0.8,
    z + 0.55 * scale,
    1.1 * scale,
    1.15 * scale,
    1.1 * scale,
    rnd() * 6.28,
    tint,
  );
  treeCount++;
}
for (let k = -4; k <= 4; k++) {
  let v = k * cell;
  if (k !== -1) {
    block("road", roadMat, v, -0.025, 0, road, 0.13, 370);
    for (let z = -178; z < 179; z += 8) {
      if (Math.abs(z / cell - Math.round(z / cell)) < 0.16) continue;
      block("lane", lineMat, v, 0.05, z, 0.13, 0.025, 3.6);
    }
  }
  block("road", roadMat, 0, 0.01, v, 370, 0.13, road);
  for (let x = -176; x < 177; x += 8) {
    if (Math.abs(x / cell - Math.round(x / cell)) < 0.16) continue;
    block("lane", lineMat, x, 0.1, v, 3.6, 0.025, 0.13);
  }
}
for (let i = -4; i < 4; i++)
  for (let j = -4; j < 4; j++) {
    let x = (i + 0.5) * cell,
      z = (j + 0.5) * cell;
    let park =
      (i === 0 && j === 0) ||
      (i === -1 && j === 1) ||
      (i === 1 && j === -2) ||
      (i === 2 && j === 2) ||
      (i === -2 && j === -3) ||
      (i === -1 && j === -1);
    const waterside = i === -1 || i === -2,
      downtown = i >= 0 && i <= 2 && j >= -2 && j <= 0,
      heritage = i <= -3 || j >= 2,
      industry = i >= 2 && j <= -2;
    block("sidewalk", concrete, x, 0.15, z, cell - road, 0.3, cell - road);
    if (park) {
      block("park", grassMat, x, 0.32, z, 31, 0.1, 31);
      for (let n = 0; n < 15; n++) {
        let xx = (rnd() - 0.5) * 29,
          zz = (rnd() - 0.5) * 29;
        if (Math.abs(xx) < 6 && Math.abs(zz) < 6) continue;
        tree(x + xx, z + zz, 0.78 + rnd() * 0.45);
      }
      block("walk", concrete, x, 0.43, z, 2, 0.08, 30);
      block("walk", concrete, x, 0.43, z, 30, 0.08, 2);
      const plaza = i === 0 && j === 0;
      parkFeatures(x, z, plaza);
      if (plaza) {
        block("plaza", concrete, x, 0.46, z, 12, 0.08, 12);
        block("pad", black, x, 0.51, z, 10, 0.07, 10);
        block("stripe", lineMat, x - 2, 0.56, z, 0.32, 0.06, 4);
        block("stripe", lineMat, x + 2, 0.56, z, 0.32, 0.06, 4);
        block("stripe", lineMat, x, 0.56, z, 4, 0.06, 0.32);
        for (let u of [-1, 1])
          for (let v of [-1, 1])
            block("padLight", cyan, x + u * 4.8, 0.64, z + v * 4.8, 0.25, 0.15, 0.25);
      }
    } else if (downtown) {
      // varied skyline: single architectural landmark or two different tower profiles and podium garden
      const one = rnd() > 0.55;
      if (one) {
        const t = [0, 1, 7][Math.floor(rnd() * 3)];
        building(t, x, z, 19 + rnd() * 5, 18 + rnd() * 7, 46 + rnd() * 34);
        for (let u of [-1, 1]) {
          tree(x + u * 14, z + 12, 0.85);
          bench(x + u * 9, z + 15);
        }
      } else {
        for (let u of [-1, 1]) {
          const t = u < 0 ? (rnd() > 0.5 ? 0 : 1) : [2, 4, 7][Math.floor(rnd() * 3)];
          building(
            t,
            x + u * 8.2,
            z + (rnd() - 0.5) * 5,
            12 + rnd() * 3,
            18 + rnd() * 3,
            27 + rnd() * 33,
          );
        }
      }
    } else if (industry) {
      building(5, x, z, 28 + rnd() * 3, 21 + rnd() * 5, 6 + rnd() * 6);
      for (let t = 0; t < 5; t++) {
        block("parkingStripe", lineMat, x - 11 + t * 5, 0.34, z + 14, 0.1, 0.02, 3);
      }
    } else {
      for (let u of [-1, 1])
        for (let v of [-1, 1]) {
          let bx = x + u * 8.4 + (rnd() - 0.5) * 1.2,
            bz = z + v * 8.4 + (rnd() - 0.5) * 1.0,
            w = 10 + rnd() * 4,
            d = 10 + rnd() * 4;
          let t = heritage
            ? [3, 6, 3, 4][Math.floor(rnd() * 4)]
            : waterside
              ? [2, 4, 7, 6][Math.floor(rnd() * 4)]
              : [2, 3, 4, 6, 7][Math.floor(rnd() * 5)];
          let h =
            t === 3 || t === 6
              ? 5 + rnd() * 6
              : t === 4
                ? 13 + rnd() * 12
                : t === 7
                  ? 19 + rnd() * 18
                  : 9 + rnd() * 13;
          let tint =
            t === 6
              ? ["#f4d3ad", "#d8e1ed", "#f1c3b6", "#dce2bd", "#dee0d8"][Math.floor(rnd() * 5)]
              : t === 4
                ? ["#fff4de", "#d5e1e7", "#e5d9b8"][Math.floor(rnd() * 3)]
                : null;
          building(t, bx, bz, w, d, h, tint);
        }
    }
    for (let a of [-1, 1]) for (let b of [-1, 1]) tree(x + a * 15, z + b * 15, 0.57 + rnd() * 0.25);
    // Crossing lines and lamps at the district block corners
    for (let q = -2; q <= 2; q++) {
      block("cross", lineMat, i * cell + q * 1.25, 0.11, j * cell + 6, 0.7, 0.025, 2.8);
      if (i !== -1)
        block("cross", lineMat, i * cell + 6, 0.11, j * cell + q * 1.25, 2.8, 0.025, 0.7);
    }
    for (const a of [-1, 1]) {
      let lx = x + a * 16,
        lz = z - 16;
      instance("lampPole", poleGeo, black, lx, 2.4, lz, 0.7, 4.8, 0.7);
      block("lampHead", black, lx, 4.8, lz, 0.8, 0.16, 0.35);
      block("lampGlow", amber, lx, 4.69, lz, 0.62, 0.08, 0.25);
    }
  }
const water = new Reflector(new T.PlaneGeometry(16, 370), {
  clipBias: 0.003,
  textureWidth: 512,
  textureHeight: 1024,
  color: 0x587f8f,
});
water.rotation.x = -Math.PI / 2;
water.position.set(canalX, 0.065, 0);
scene.add(water);
for (let sign of [-1, 1]) {
  block("waterEdge", concrete, canalX + sign * 8.1, 0.3, 0, 0.7, 0.6, 370);
  block("rail", darkTrim, canalX + sign * 8.4, 1.0, 0, 0.11, 0.12, 365);
  for (let z = -176; z < 178; z += 6)
    block("rail", black, canalX + sign * 8.4, 0.65, z, 0.1, 0.6, 0.1);
}
// Bridges sit above water; canal is cut by road spans, with sidewalks and guard rails.
for (let k = -4; k <= 4; k++) {
  let z = k * cell;
  block("bridge", roadMat, canalX, 0.4, z, 18, 0.5, 10);
  for (let side of [-1, 1]) block("rail", concrete, canalX, 0.85, z + side * 4.9, 18, 0.55, 0.32);
}
// Park furniture, road vehicles (decorative static assets)
const carColors = [
  mat(0x2e6090, { metalness: 0.3, roughness: 0.39 }),
  mat(0xc34937, { metalness: 0.25, roughness: 0.39 }),
  mat(0xd0d4cb, { metalness: 0.25, roughness: 0.36 }),
  mat(0x3f515c, { metalness: 0.25, roughness: 0.4 }),
];
for (let i = 0; i < 75; i++) {
  let k = Math.floor(rnd() * 9) - 4;
  if (k === -1) continue;
  let x = k * cell + 2.6,
    z = (rnd() - 0.5) * 345;
  if (Math.abs(z / cell - Math.round(z / cell)) < 0.16) continue;
  let m = carColors[i % 4];
  block("car" + (i % 4), m, x, 0.55, z, 1.8, 0.8, 3.9);
  block("carGlass", black, x, 0.99, z - 0.2, 1.65, 0.5, 1.9);
  for (let s of [-1, 1])
    for (let t of [-1, 1]) block("tyre", black, x + s * 0.95, 0.28, z + t * 1.12, 0.25, 0.55, 0.55);
}
finishInstances();
$("sceneStats").textContent =
  buildingCount +
  " buildings · " +
  buildingTypes.size +
  " architectural styles · " +
  treeCount +
  " trees · " +
  instCount.toLocaleString() +
  " instances";
// Stylised volumetric light shafts: translucent tapered light volumes from street lamps, not full raymarching.
const shaftMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
  uniforms: { strength: { value: 0.034 } },
  vertexShader:
    "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    "varying vec2 v;uniform float strength;void main(){float a=sin(v.x*3.14159)*pow(max(v.y,0.),2.1)*strength;gl_FragColor=vec4(1.,.72,.40,a);}",
});
for (let i = -3; i < 4; i++)
  for (let j = -2; j < 3; j++) {
    if (i === -1) continue;
    let o = new T.Mesh(new T.CylinderGeometry(0.15, 2.0, 4.6, 12, 1, true), shaftMat);
    o.position.set(i * 45 + 6.5, 2.25, j * 45 + 6.5);
    scene.add(o);
  }
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new T.Vector2(600, 400), 0.33, 0.62, 1.0);
composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, warm: { value: 0.13 } },
  vertexShader:
    "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    "uniform sampler2D tDiffuse;uniform float warm;varying vec2 v;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.07);c*=mix(vec3(.94,1.01,1.07),vec3(1.08,1.01,.91),clamp(l,0.,1.)*warm*3.);float vgn=1.-.22*pow(length((v-.5)*1.38),1.7);gl_FragColor=vec4(max(c*vgn,0.),1.);}",
});
composer.addPass(grade);
composer.addPass(new OutputPass());
// Detailed fictional quad model. The model is a display object, never an actuator controller.
const safetyOrange = mat(0xff7421, { metalness: 0.18, roughness: 0.43 }),
  carbon = mat(0x121b20, { metalness: 0.38, roughness: 0.32 }),
  paintWhite = mat(0xe7eee9, { metalness: 0.18, roughness: 0.38 }),
  navRed = mat(0xff5035, { emissive: 0xff3d19, emissiveIntensity: 3 }),
  navBlue = mat(0x5de2fb, { emissive: 0x18d7dd, emissiveIntensity: 3.4 });
const drone = new T.Group();
scene.add(drone);
drone.scale.setScalar(1.14);
const hull = mesh(new T.SphereGeometry(1, 32, 24), safetyOrange, 0, 0.16, 0, drone);
hull.scale.set(0.92, 0.35, 1.12);
mesh(new T.BoxGeometry(0.9, 0.23, 1.38), carbon, 0, -0.11, 0, drone);
const topPanel = mesh(new T.SphereGeometry(1, 20, 12), carbon, 0, 0.42, 0.1, drone);
topPanel.scale.set(0.55, 0.105, 0.68);
for (let x of [-0.64, 0.64]) {
  const stripe = mesh(new T.BoxGeometry(0.14, 0.06, 0.88), paintWhite, x, 0.32, 0.03, drone);
  stripe.rotation.z = x < 0 ? -0.2 : 0.2;
}
mesh(new T.SphereGeometry(0.29, 24, 16), carbon, 0, -0.27, -0.86, drone);
mesh(new T.SphereGeometry(0.145, 16, 12), navBlue, 0, -0.3, -1.04, drone);
const rotors = [];
for (let x of [-1, 1])
  for (let z of [-1, 1]) {
    let arm = mesh(
      new T.CylinderGeometry(0.13, 0.18, 1.54, 12),
      carbon,
      x * 0.76,
      -0.04,
      z * 0.76,
      drone,
    );
    arm.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, 0, z).normalize());
    mesh(
      new T.CylinderGeometry(0.28, 0.22, 0.34, 18),
      safetyOrange,
      x * 1.36,
      0.03,
      z * 1.36,
      drone,
    );
    mesh(new T.CylinderGeometry(0.16, 0.15, 0.19, 18), carbon, x * 1.36, 0.3, z * 1.36, drone);
    let ring = mesh(
      new T.TorusGeometry(0.74, 0.038, 8, 32),
      carbon,
      x * 1.36,
      0.4,
      z * 1.36,
      drone,
    );
    ring.rotation.x = Math.PI / 2;
    let g = new T.Group();
    g.position.set(x * 1.36, 0.4, z * 1.36);
    drone.add(g);
    let b = mesh(new T.BoxGeometry(1.39, 0.045, 0.15), paintWhite, 0, 0, 0, g);
    b.rotation.y = 0.12;
    let disk = new T.Mesh(
      new T.CircleGeometry(0.72, 32),
      new T.MeshBasicMaterial({
        color: 0x7faaa5,
        opacity: 0.15,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    disk.rotation.x = -Math.PI / 2;
    g.add(disk);
    rotors.push(g);
    mesh(
      new T.SphereGeometry(0.105, 14, 9),
      z < 0 ? navBlue : navRed,
      x * 1.34,
      -0.16,
      z * 1.36,
      drone,
    );
  }
for (let x of [-0.52, 0.52]) {
  mesh(new T.BoxGeometry(0.13, 0.13, 1.25), carbon, x, -0.43, 0, drone);
  for (let z of [-0.38, 0.38]) mesh(new T.BoxGeometry(0.1, 0.3, 0.12), carbon, x, -0.3, z, drone);
}
// Virtual scene exercise positions in open public-space geometry.
const sites = [
  { name: "Park plaza", x: 22.5, z: 22.5, done: false },
  { name: "Canal promenade", x: -45, z: 22.5, done: false },
  { name: "Green square", x: 67.5, z: -67.5, done: false },
];
const rings = sites.map((s) => {
  let m = new T.MeshBasicMaterial({
    color: 0xffca83,
    transparent: true,
    opacity: 0.85,
    side: T.DoubleSide,
  });
  let o = new T.Mesh(new T.TorusGeometry(4, 0.12, 8, 48), m);
  o.rotation.x = Math.PI / 2;
  o.position.set(s.x, 12, s.z);
  scene.add(o);
  return o;
});
const trailGeo = new T.BufferGeometry(),
  maxTrail = 1500,
  trailData = new Float32Array(maxTrail * 3);
trailGeo.setAttribute("position", new T.BufferAttribute(trailData, 3));
trailGeo.setDrawRange(0, 0);
const trail = new T.Line(
  trailGeo,
  new T.LineBasicMaterial({ color: 0x65ffda, transparent: true, opacity: 0.86 }),
);
trail.frustumCulled = false;
scene.add(trail);
let p = new T.Vector3(22.5, 16, 22.5),
  vel = new T.Vector3(),
  tiltR = 0,
  tiltP = 0,
  elapsed = 0,
  distance = 0,
  trailN = 0,
  logs = [],
  clock = 0,
  mode = "tour",
  camMode = 0,
  paused = false,
  mission = false,
  port = null,
  reader = null,
  loopID = 0,
  rawRoll = 0,
  rawPitch = 0,
  zeroR = 0,
  zeroP = 0,
  lastSample = 0,
  samples = 0,
  buf = "",
  noticeTimer = 0;
let keys = new Set(),
  quality = "high",
  tourTime = 0;
const camTarget = new T.Vector3(20, 15, 20),
  desired = new T.Vector3(),
  mapCtx = $("map").getContext("2d");
const route = [
  new T.Vector3(22.5, 16, 22.5),
  new T.Vector3(1, 32, 45),
  new T.Vector3(-45, 32, 44),
  new T.Vector3(-67, 39, -5),
  new T.Vector3(-45, 44, -71),
  new T.Vector3(24, 49, -98),
  new T.Vector3(88, 37, -68),
  new T.Vector3(91, 27, 28),
  new T.Vector3(22.5, 16, 22.5),
];
const tourCurve = new T.CatmullRomCurve3(route.slice(0, -1), true, "centripetal");
function msg(s) {
  let n = $("notice");
  n.textContent = s;
  n.style.display = "block";
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (n.style.display = "none"), 3300);
}
function modeSet(m) {
  mode = m;
  paused = false;
  $("pause").textContent = "Pause";
  for (const id of ["tour", "manual", "mission", "imuMode"])
    $(id).classList.toggle(
      "active",
      id === (m === "imu" ? "imuMode" : m === "manual" && mission ? "mission" : m),
    );
  $("source").textContent =
    m === "imu" ? "● IMU input" : m === "tour" ? "● Virtual demo" : "● Keyboard / touch";
  $("modeLabel").textContent =
    m === "tour"
      ? "CINEMATIC TOUR"
      : mission
        ? "INSPECTION EXERCISE"
        : m === "imu"
          ? "LIVE IMU VISUALIZATION"
          : "FREE FLIGHT";
}
function setTour() {
  mission = false;
  modeSet("tour");
  tourTime = 0;
  vel.set(0, 0, 0);
  p.copy(route[0]);
  trailN = 0;
  trailGeo.setDrawRange(0, 0);
}
function manual() {
  mission = false;
  vel.set(0, 0, 0);
  modeSet("manual");
}
function missionStart() {
  mission = true;
  sites.forEach((s) => (s.done = false));
  p.set(22.5, 16, 22.5);
  vel.set(0, 0, 0);
  if (port && freshSample(lastSample, performance.now())) modeSet("imu");
  else modeSet("manual");
  checklist();
  msg("Visit the three amber rings using virtual flight controls.");
}
function checklist() {
  $("checkpoints").innerHTML = sites
    .map(
      (s, i) =>
        "<li><span>" +
        String(i + 1).padStart(2, "0") +
        " · " +
        s.name +
        '</span><em class="' +
        (s.done ? "done" : "") +
        '">' +
        (s.done ? "✓ Visited" : "Pending") +
        "</em></li>",
    )
    .join("");
  $("progress").textContent = sites.filter((s) => s.done).length + "/3";
}
checklist();
function reset() {
  p.set(22.5, 16, 22.5);
  vel.set(0, 0, 0);
  tiltR = tiltP = distance = elapsed = tourTime = clock = 0;
  logs = [];
  trailN = 0;
  trailGeo.setDrawRange(0, 0);
  sites.forEach((s) => (s.done = false));
  checklist();
  paused = false;
  $("pause").textContent = "Pause";
  msg("Simulation reset");
}
function cameraSwitch() {
  camMode = (camMode + 1) % 3;
  $("viewName").textContent = ["CHASE VIEW", "CITY ORBIT", "TOP VIEW"][camMode];
}
function parseLine(line) {
  const reading = parseTelemetry(line);
  if (!reading) return false;
  rawRoll = reading.roll;
  rawPitch = reading.pitch;
  lastSample = performance.now();
  samples++;
  $("imuMode").disabled = !port;
  return true;
}
function resetSensor() {
  rawRoll = rawPitch = zeroR = zeroP = samples = lastSample = 0;
  buf = "";
}
async function disconnect() {
  loopID++;
  const rd = reader,
    q = port;
  reader = null;
  port = null;
  resetSensor();
  try {
    if (rd) await rd.cancel();
  } catch {}
  try {
    if (q) await q.close();
  } catch {}
  $("connect").disabled = false;
  $("disconnect").disabled = true;
  $("imuMode").disabled = true;
  $("serialStatus").textContent = "Disconnected. Virtual flight remains available.";
  if (mode === "imu") {
    mission = false;
    modeSet("manual");
  }
  vel.set(0, 0, 0);
}
async function connect() {
  if (!navigator.serial) {
    msg("USB input needs desktop Chrome or Edge. Run from localhost if necessary.");
    return;
  }
  try {
    const q = await navigator.serial.requestPort();
    await q.open({ baudRate: 115200 });
    port = q;
    resetSensor();
    let id = ++loopID;
    $("connect").disabled = true;
    $("disconnect").disabled = false;
    $("serialStatus").textContent = "USB connected; waiting for T,ms,roll,pitch…";
    const rd = q.readable.getReader();
    reader = rd;
    const decoder = new TextDecoder();
    try {
      while (id === loopID) {
        const { value, done } = await rd.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let chunks = buf.split(/\r?\n/);
        buf = chunks.pop();
        if (buf.length > 4096) buf = "";
        for (let line of chunks) parseLine(line);
      }
    } finally {
      rd.releaseLock();
      if (id === loopID) await disconnect();
    }
  } catch (e) {
    $("serialStatus").textContent = "Serial: " + e.message;
    if (port) await disconnect();
    msg("Could not connect to ESP32. Close Serial Monitor and retry.");
  }
}
$("connect").onclick = connect;
$("disconnect").onclick = disconnect;
$("calibrate").onclick = () => {
  if (!port || !freshSample(lastSample, performance.now())) {
    msg("Connect a sensor and wait for readings first.");
    return;
  }
  zeroR = rawRoll;
  zeroP = rawPitch;
  msg("Current sensor pose set as neutral");
};
$("imuMode").onclick = () => {
  if (!port || !freshSample(lastSample, performance.now())) {
    msg("Waiting for fresh sensor data.");
    return;
  }
  modeSet("imu");
  msg("IMU visualization enabled");
};
$("tour").onclick = setTour;
$("manual").onclick = manual;
$("mission").onclick = missionStart;
$("reset").onclick = reset;
$("camera").onclick = cameraSwitch;
$("pause").onclick = () => {
  paused = !paused;
  $("pause").textContent = paused ? "Resume" : "Pause";
};
$("clearTrail").onclick = () => {
  trailN = 0;
  trailGeo.setDrawRange(0, 0);
};
function cinematic() {
  const active = document.body.classList.toggle("cinematic");
  $("cinematic").textContent = active ? "Exit cinematic" : "Cinematic view";
  $("cinematic").setAttribute("aria-pressed", String(active));
  resize();
}
$("cinematic").onclick = cinematic;
document.addEventListener("keydown", (e) => {
  if (
    (e.key === "Escape" && document.body.classList.contains("cinematic")) ||
    (e.key.toLowerCase() === "c" && !e.repeat && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))
  )
    cinematic();
});
$("fullscreen").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else
    document.documentElement
      .requestFullscreen?.()
      .catch(() => msg("Full screen is unavailable in this browser."));
};
$("trailToggle").onchange = () => (trail.visible = $("trailToggle").checked);
$("bloomToggle").onchange = () => {
  bloom.enabled = grade.enabled = $("bloomToggle").checked;
};
$("export").onclick = () => {
  let a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob(
        ["time_s,input,x_m,y_m,z_m,roll_deg,pitch_deg\n" + logs.map((l) => l.join(",")).join("\n")],
        { type: "text/csv" },
      ),
    );
  a.href = url;
  a.download = "CityPilot-simulated-flight.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
document.addEventListener("keydown", (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  let k = e.key.toLowerCase();
  if (
    ["w", "a", "s", "d", "q", "e", " ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(
      k,
    )
  ) {
    e.preventDefault();
    if (mode === "tour") manual();
    keys.add(k);
  }
  if (!e.repeat && k === "v") cameraSwitch();
  if (!e.repeat && k === "p") $("pause").click();
});
document.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
for (const b of document.querySelectorAll("[data-key]")) {
  const key = b.dataset.key;
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (mode === "tour") manual();
    keys.add(key);
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys.delete(key);
}
const themes = {
  gold: ["#4d89bf", "#ebbf96", 0xc4e2ff, 0xffcc90, 3.8, 2.6, 0.0021, 0.18, 1.08],
  day: ["#4a91ca", "#c9e3ec", 0xe2f5ff, 0xfff6dc, 3.5, 2.7, 0.00145, 0.04, 1.05],
  blue: ["#152c56", "#8297bf", 0x97b6ec, 0x96b6ff, 0.85, 1.45, 0.0028, -0.06, 1.08],
};
function theme() {
  let a = themes[$("lighting").value];
  sky.material.uniforms.top.value.set(a[0]);
  sky.material.uniforms.horizon.value.set(a[1]);
  scene.fog.color.set(a[1]);
  scene.fog.density = a[6];
  sun.color.set(a[3]);
  sun.intensity = a[4];
  hemi.color.set(a[2]);
  hemi.intensity = a[5];
  grade.uniforms.warm.value = a[7];
  renderer.toneMappingExposure = a[8];
  facades.forEach((m) => (m.emissiveIntensity = $("lighting").value === "blue" ? 2.1 : 0.32));
  shaftMat.uniforms.strength.value = $("lighting").value === "blue" ? 0.105 : 0.005;
}
$("lighting").onchange = () => {
  theme();
  $("lighting").blur();
};
theme();
function resize() {
  const w = stage.clientWidth,
    h = stage.clientHeight,
    ratio =
      quality === "high"
        ? Math.min(devicePixelRatio, 1.5)
        : quality === "med"
          ? Math.min(devicePixelRatio, 1)
          : 0.7;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(ratio);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
$("quality").onchange = () => {
  quality = $("quality").value;
  renderer.shadowMap.enabled = quality !== "low";
  water.visible = quality !== "low";
  bloom.strength = quality === "low" ? 0.18 : 0.33;
  resize();
  $("quality").blur();
};
if (innerWidth < 900) {
  $("quality").value = "med";
  quality = "med";
}
const qs = new URLSearchParams(location.search).get("quality");
if (["low", "med", "high"].includes(qs)) {
  $("quality").value = qs;
  $("quality").onchange();
}
new ResizeObserver(resize).observe(stage);
resize();
function aboveBuildings(x, z, y) {
  for (const o of obstacles)
    if (Math.abs(x - o.x) < o.w + 2 && Math.abs(z - o.z) < o.d + 2 && y < o.h + 3) return false;
  return true;
}
function update(dt, now) {
  if (paused) return;
  elapsed += dt;
  let prev = p.clone();
  let rr = 0,
    pp = 0,
    fresh = freshSample(lastSample, now);
  if (mode === "tour") {
    tourTime = (tourTime + dt * 0.0105) % 1;
    let next = tourCurve.getPointAt(tourTime);
    vel
      .copy(next)
      .sub(p)
      .multiplyScalar(1 / Math.max(dt, 0.001));
    p.copy(next);
    rr = clamp(vel.x * 1.3, -18, 18);
    pp = clamp(-vel.z * 1.3, -18, 18);
  } else {
    let x = 0,
      z = 0,
      y = 0;
    if (mode === "imu" && fresh) {
      rr = relativeRoll(rawRoll, zeroR);
      pp = rawPitch - zeroP;
      if ($("swap").checked) [rr, pp] = [pp, rr];
      if ($("invertR").checked) rr = -rr;
      if ($("invertP").checked) pp = -pp;
      x = tiltInput(rr);
      z = tiltInput(pp);
    } else if (mode === "manual") {
      x =
        (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
        (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
      z =
        (keys.has("s") || keys.has("arrowdown") ? 1 : 0) -
        (keys.has("w") || keys.has("arrowup") ? 1 : 0);
      rr = x * 20;
      pp = z * 20;
    }
    y = (keys.has("e") ? 1 : 0) - (keys.has("q") ? 1 : 0);
    if (keys.has(" ")) {
      x = z = y = rr = pp = 0;
    }
    let len = Math.max(1, Math.hypot(x, z));
    vel.x = smooth(vel.x, (x / len) * 12, 3.4, dt);
    vel.z = smooth(vel.z, (z / len) * 12, 3.4, dt);
    vel.y = smooth(vel.y, y * 8, 4, dt);
    let nx = clamp(p.x + vel.x * dt, -175, 175),
      nz = clamp(p.z + vel.z * dt, -175, 175),
      ny = clamp(p.y + vel.y * dt, 6, 85);
    if (aboveBuildings(nx, nz, ny)) {
      p.set(nx, ny, nz);
    } else {
      if (aboveBuildings(p.x, p.z, ny)) p.y = ny;
      vel.x = vel.z = 0;
    }
  }
  tiltR = smooth(tiltR, clamp(rr, -32, 32), 7, dt);
  tiltP = smooth(tiltP, clamp(pp, -32, 32), 7, dt);
  drone.position.copy(p);
  drone.rotation.set((tiltP * Math.PI) / 180, 0, (-tiltR * Math.PI) / 180, "YXZ");
  for (let [i, g] of rotors.entries()) g.rotation.y += dt * 38 * (i % 2 ? 1 : -1);
  distance += p.distanceTo(prev);
  if (mission) {
    let changed = false;
    sites.forEach((s) => {
      if (!s.done && Math.hypot(p.x - s.x, p.z - s.z) < 5 && Math.abs(p.y - 12) < 7) {
        s.done = true;
        changed = true;
        msg(s.name + " · virtual checkpoint visited");
      }
    });
    if (changed) checklist();
  }
  clock += dt;
  if (clock > 0.17) {
    clock = 0;
    if (trailN === maxTrail) {
      trailData.copyWithin(0, 3);
      trailN--;
    }
    p.toArray(trailData, trailN * 3);
    trailN++;
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.setDrawRange(0, trailN);
    if (logs.length < 36000)
      logs.push([
        elapsed.toFixed(2),
        mode,
        p.x.toFixed(2),
        p.y.toFixed(2),
        p.z.toFixed(2),
        tiltR.toFixed(2),
        tiltP.toFixed(2),
      ]);
  }
}
function updateCamera(dt, now) {
  if (camMode === 0) {
    let heading = mode === "tour" ? tourTime * Math.PI * 2 + 0.55 : 0.72;
    desired.set(p.x + Math.cos(heading) * 10.5, p.y + 5.0, p.z + Math.sin(heading) * 10.5);
    camTarget.lerp(p.clone().add(new T.Vector3(0, 0.4, 0)), 1 - Math.exp(-4 * dt));
  } else if (camMode === 1) {
    let a = now * 0.00012;
    desired.set(Math.cos(a) * 190, 124, Math.sin(a) * 190);
    camTarget.lerp(new T.Vector3(0, 10, 0), 1 - Math.exp(-2 * dt));
  } else {
    desired.set(p.x + 0.1, 135, p.z + 1);
    camTarget.lerp(new T.Vector3(p.x, 0, p.z), 1 - Math.exp(-3 * dt));
  }
  camera.position.lerp(desired, 1 - Math.exp(-4 * dt));
  camera.lookAt(camTarget);
}
const scale = 200 / 370,
  mp = (x, z) => [100 + x * scale, 100 + z * scale];
function mapDraw() {
  const c = mapCtx;
  c.clearRect(0, 0, 200, 200);
  c.fillStyle = "#0b2029";
  c.fillRect(0, 0, 200, 200);
  c.strokeStyle = "#263f45";
  c.lineWidth = 3;
  for (let i = -4; i <= 4; i++) {
    let a = 100 + i * 45 * scale;
    c.beginPath();
    c.moveTo(a, 0);
    c.lineTo(a, 200);
    c.moveTo(0, a);
    c.lineTo(200, a);
    c.stroke();
  }
  c.fillStyle = "#43757a";
  c.fillRect(100 + canalX * scale - 4, 0, 8, 200);
  c.fillStyle = "#40545d";
  for (const o of obstacles)
    c.fillRect(
      100 + (o.x - o.w) * scale,
      100 + (o.z - o.d) * scale,
      o.w * 2 * scale,
      o.d * 2 * scale,
    );
  if ($("trailToggle").checked) {
    c.strokeStyle = "#6deacb";
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i < trailN; i++) {
      let a = mp(trailData[i * 3], trailData[i * 3 + 2]);
      i ? c.lineTo(...a) : c.moveTo(...a);
    }
    c.stroke();
  }
  sites.forEach((s, i) => {
    let a = mp(s.x, s.z);
    c.strokeStyle = s.done ? "#6deacb" : "#ffca83";
    c.beginPath();
    c.arc(...a, 4.2, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = c.strokeStyle;
    c.font = "9px Arial";
    c.fillText(i + 1, a[0] + 5, a[1] - 4);
  });
  const a = mp(p.x, p.z);
  c.fillStyle = "#f9ffff";
  c.beginPath();
  c.arc(...a, 3.7, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#bdced3";
  c.font = "10px Arial";
  c.fillText("N ↑", 8, 13);
}
let last = performance.now(),
  hud = 0,
  frame = 0;
camera.position.set(34, 23, 33);
drone.position.copy(p);
function tick(now) {
  let realDt = Math.max(0.001, (now - last) / 1000 || 0.016);
  let dt = Math.min(0.05, realDt);
  last = now;
  update(dt, now);
  updateCamera(dt, now);
  rings.forEach((r, i) => {
    r.material.color.set(sites[i].done ? 0x6deacb : 0xffca83);
    r.visible = mission;
    r.scale.setScalar(1 + Math.sin(now * 0.002 + i) * 0.08);
  });
  if (quality === "low") renderer.render(scene, camera);
  else composer.render();
  frame++;
  hud += realDt;
  if (hud > 0.24) {
    $("alt").textContent = p.y.toFixed(1);
    $("speed").textContent = vel.length().toFixed(1);
    $("distance").textContent = distance.toFixed(0);
    $("roll").textContent = (samples ? relativeRoll(rawRoll, zeroR) : tiltR).toFixed(1) + "°";
    $("pitch").textContent = (samples ? rawPitch - zeroP : tiltP).toFixed(1) + "°";
    $("samples").textContent = samples;
    $("age").textContent = samples ? Math.max(0, Math.round(now - lastSample)) + "ms" : "—";
    $("fps").textContent = Math.round(frame / hud) + " FPS";
    if (port && samples)
      $("serialStatus").textContent =
        now - lastSample < 1000
          ? "Receiving live ESP32 telemetry."
          : "No recent packet · virtual motion input stopped.";
    mapDraw();
    frame = 0;
    hud = 0;
  }
  $("loading").classList.add("loadinghide");
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
// Test hooks: parsing and observed virtual state only, no device writes.
window.CityPilot = {
  parseLine,
  getState: () => ({
    mode,
    position: p.toArray(),
    samples,
    roll: rawRoll,
    pitch: rawPitch,
    visited: sites.filter((s) => s.done).length,
    paused,
    buildings: buildingCount,
    styles: buildingTypes.size,
    trees: treeCount,
    instances: instCount,
  }),
};
