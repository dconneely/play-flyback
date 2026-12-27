/**
 * The television. A world is drawn at the machine's resolution, reduced to its palette, held by
 * the phosphor, and shown on a curved tube with scan lines and glow.
 */

import * as THREE from "three";
import { rgb } from "./material.ts";

const PALETTE_SIZE = 16;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const reduceShader = /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D before;
  uniform vec2 pixels;
  uniform vec3 palette[${PALETTE_SIZE}];
  uniform int colours;
  uniform float levels;
  uniform float dither;
  uniform float persistence;
  uniform float blank;
  uniform float grain;
  uniform float time;
  varying vec2 vUv;

  float bayer(vec2 p) {
    int x = int(mod(p.x, 4.0));
    int y = int(mod(p.y, 4.0));
    int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    return (float(m[y * 4 + x]) + 0.5) / 16.0 - 0.5;
  }
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453);
  }

  void main() {
    vec2 at = floor(vUv * pixels / grain);
    vec3 c = clamp(texture2D(picture, vUv).rgb, 0.0, 1.0);
    if (blank > 0.5) c = vec3(0.42 + 0.12 * hash(vec2(0.0, floor(at.y / 3.0))));
    vec3 d = c + bayer(at) * dither;
    if (colours > 0) {
      float least = 1e9;
      for (int i = 0; i < ${PALETTE_SIZE}; i++) {
        if (i >= colours) break;
        vec3 e = (palette[i] - d) * vec3(0.6, 0.77, 0.45);
        float distance = dot(e, e);
        if (distance < least) { least = distance; c = palette[i]; }
      }
    } else if (levels > 0.0) {
      c = floor(clamp(c + bayer(at) * dither / levels, 0.0, 1.0) * (levels - 1.0) + 0.5) / (levels - 1.0);
    }
    vec3 held = texture2D(before, vUv).rgb * persistence;
    gl_FragColor = vec4(max(c, held - 0.01), 1.0);
  }
`;

const blurShader = /* glsl */ `
  uniform sampler2D picture;
  uniform vec2 along;
  varying vec2 vUv;
  void main() {
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int i = -5; i <= 5; i++) {
      float w = exp(-float(i * i) / 10.0);
      sum += texture2D(picture, vUv + along * float(i)).rgb * w;
      total += w;
    }
    gl_FragColor = vec4(sum / total, 1.0);
  }
`;

const tubeShader = /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D halo;
  uniform vec2 pixels;
  uniform float collapse;
  uniform float noise;
  uniform float lines;
  uniform float strength;
  uniform float curve;
  uniform float time;
  uniform float flash;
  varying vec2 vUv;
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 7.0) * 43758.5453);
  }
  void main() {
    vec2 c = vUv * 2.0 - 1.0;
    c *= 1.0 + curve * dot(c.yx, c.yx) * vec2(0.7, 1.0);
    // Switching off: the frame collapses to a line, and the line to a dot.
    float sy = mix(1.0, 0.006, smoothstep(0.0, 0.5, collapse));
    float sx = mix(1.0, 0.005, smoothstep(0.42, 1.0, collapse));
    vec2 at = c / vec2(sx, sy);
    vec2 uv = at * 0.5 + 0.5;
    vec2 inside = smoothstep(vec2(1.012), vec2(0.995), abs(at));
    float mask = inside.x * inside.y;
    vec3 colour = texture2D(picture, uv).rgb;
    float scan = 0.5 + 0.5 * cos(uv.y * lines * 6.28318);
    colour *= 1.0 - 0.3 * strength * scan;
    colour += texture2D(halo, uv).rgb * 0.28;
    colour = mix(colour, vec3(hash(floor(uv * pixels))), noise);
    colour = mix(colour, vec3(1.0), smoothstep(0.1, 0.8, collapse));
    colour *= mask * (1.0 - 0.22 * dot(vUv * 2.0 - 1.0, vUv * 2.0 - 1.0) * curve * 14.0);
    colour += flash;
    gl_FragColor = vec4(colour, 1.0);
  }
`;

export interface Signal {
  lines: number;
  pixelWidth: number;
  palette: number[];
  levels: number;
  dither: number;
  persistence: number;
  /** The picture is this many times finer than its dither, for edges that move smoothly. */
  grain: number;
  /** Whether to smooth the edges of shapes. */
  smooth: boolean;
}

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
}

export class Screen {
  readonly renderer: THREE.WebGLRenderer;
  /** 0 is a full picture and 1 is a dot. */
  collapse = 0;
  noise = 0;
  flash = 0;
  /** The picture is off but the set is on. */
  blank = false;
  /** Pixels for each of the machine's own, down the screen. */
  detail = 2;
  curve = 0.035;
  private signal: Signal = {
    lines: 240,
    pixelWidth: 1,
    palette: [],
    levels: 0,
    dither: 0,
    persistence: 0,
    grain: 1,
    smooth: false,
  };
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private picture = this.target(THREE.NearestFilter, true);
  private held = [this.target(THREE.NearestFilter), this.target(THREE.NearestFilter)];
  private halo = [this.target(THREE.LinearFilter), this.target(THREE.LinearFilter)];
  private readonly reduce = pass(reduceShader, {
    picture: { value: null },
    before: { value: null },
    pixels: { value: new THREE.Vector2() },
    palette: { value: Array.from({ length: PALETTE_SIZE }, () => new THREE.Color()) },
    colours: { value: 0 },
    levels: { value: 0 },
    dither: { value: 0 },
    persistence: { value: 0 },
    blank: { value: 0 },
    grain: { value: 1 },
    time: { value: 0 },
  });
  private readonly blur = pass(blurShader, {
    picture: { value: null },
    along: { value: new THREE.Vector2() },
  });
  private readonly tube = pass(tubeShader, {
    picture: { value: null },
    halo: { value: null },
    pixels: { value: new THREE.Vector2() },
    collapse: { value: 0 },
    noise: { value: 0 },
    lines: { value: 1 },
    strength: { value: 0 },
    curve: { value: 0 },
    time: { value: 0 },
    flash: { value: 0 },
  });

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.quad.frustumCulled = false;
  }

  tune(signal: Signal): void {
    if (signal.smooth !== this.signal.smooth) {
      this.picture.dispose();
      this.picture.samples = signal.smooth ? 4 : 0;
    }
    this.signal = signal;
    this.resize();
  }

  resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const { lines, grain } = this.signal;
    const down = Math.min(lines * this.detail * grain, Math.round(height * ratio));
    const across = Math.max(16, Math.round((down * width) / height / this.signal.pixelWidth));
    this.picture.setSize(across, down);
    for (const t of this.held) t.setSize(across, down);
    for (const t of this.halo) t.setSize(Math.ceil(across / 4), Math.ceil(down / 4));
    const { palette, levels, dither, persistence } = this.signal;
    const u = this.reduce.uniforms;
    u.pixels.value.set(across, down);
    u.colours.value = Math.min(palette.length, PALETTE_SIZE);
    palette.slice(0, PALETTE_SIZE).forEach((hex, i) => u.palette.value[i].copy(rgb(hex)));
    u.levels.value = levels;
    u.dither.value = dither;
    u.persistence.value = persistence;
    u.grain.value = grain;
    this.tube.uniforms.pixels.value.set(across, down);
    // Scan lines need a few of the display's pixels each, or they turn into bands.
    const pitch = (height * ratio) / this.signal.lines;
    this.tube.uniforms.lines.value = this.signal.lines;
    this.tube.uniforms.strength.value = Math.min(1, Math.max(0, (pitch - 2.2) / 1.2));
  }

  /** Prepares a scene that is not showing yet, so that it does not stall when it first does. */
  warm(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.renderer.setRenderTarget(this.picture);
    this.renderer.render(scene, camera);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number): void {
    const { renderer } = this;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setRenderTarget(this.picture);
    renderer.render(scene, camera);

    const [now, before] = this.held;
    const r = this.reduce.uniforms;
    r.picture.value = this.picture.texture;
    r.before.value = before.texture;
    r.blank.value = this.blank ? 1 : 0;
    r.time.value = time % 10;
    this.draw(this.reduce, now);

    const b = this.blur.uniforms;
    b.picture.value = now.texture;
    b.along.value.set(1.4 / this.halo[0].width, 0);
    this.draw(this.blur, this.halo[0]);
    b.picture.value = this.halo[0].texture;
    b.along.value.set(0, 1.4 / this.halo[0].height);
    this.draw(this.blur, this.halo[1]);

    const t = this.tube.uniforms;
    t.picture.value = now.texture;
    t.halo.value = this.halo[1].texture;
    t.collapse.value = this.collapse;
    t.noise.value = this.noise;
    t.flash.value = this.flash;
    t.curve.value = this.curve;
    t.time.value = time % 10;
    this.draw(this.tube, null);
    this.held.reverse();
  }

  private draw(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.flat);
  }

  private target(filter: THREE.MagnificationTextureFilter, depth = false) {
    return new THREE.WebGLRenderTarget(16, 16, {
      minFilter: filter,
      magFilter: filter,
      depthBuffer: depth,
      colorSpace: THREE.NoColorSpace,
    });
  }
}
