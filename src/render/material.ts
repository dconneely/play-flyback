/** The one material that the machines' worlds are drawn with: flat light, a pattern and an edge. */

import * as THREE from "three";
import type { Pattern } from "../sim/types.ts";

const PATTERNS: Pattern[] = [
  "plain",
  "check",
  "dots",
  "grid",
  "stripes",
  "glyph",
  "bricks",
  "text",
];

const vertexShader = /* glsl */ `
  uniform vec3 size;
  varying vec3 vLocal;
  varying vec3 vSize;
  varying vec3 vNormal2;
  varying vec3 vWorld;
  varying vec3 vTint;
  void main() {
    mat4 m = modelMatrix;
    vTint = vec3(1.0);
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #endif
    #endif
    vSize = size;
    vLocal = position * vSize;
    vNormal2 = normal;
    vec4 world = m * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 color;
  uniform vec3 fogColor;
  uniform float fogDensity;
  uniform float glow;
  uniform float ghost;
  uniform float time;
  uniform vec3 focus;
  uniform float cutaway;
  uniform int pattern;
  uniform int glyph[8];
  varying vec3 vLocal;
  varying vec3 vSize;
  varying vec3 vNormal2;
  varying vec3 vWorld;
  varying vec3 vTint;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    // Cut away what stands between the camera and the player, leaving its foot.
    vec3 ahead = normalize(focus - cameraPosition);
    float nearer = dot(focus - vWorld, ahead);
    if (cutaway > 0.5 && vWorld.y > focus.y + 0.4 && nearer > 1.8) {
      if (nearer > 2.8 || mod(gl_FragCoord.x + gl_FragCoord.y, 2.0) < 1.0) discard;
    }
    vec3 n = abs(vNormal2);
    // Position on the face, and the face's size.
    vec2 at = n.y > 0.5 ? vLocal.xz : (n.x > 0.5 ? vec2(vLocal.z, -vLocal.y) : vec2(vLocal.x, -vLocal.y));
    vec2 face = n.y > 0.5 ? vSize.xz : (n.x > 0.5 ? vSize.zy : vSize.xy);
    vec2 world = n.y > 0.5 ? vWorld.xz : (n.x > 0.5 ? vWorld.zy : vWorld.xy);

    vec2 toEdge = face * 0.5 - abs(at);
    float edge = 1.0 - smoothstep(0.05, 0.09, min(toEdge.x, toEdge.y));

    if (ghost > 0.5) {
      if (edge < 0.5 && pattern != 5) discard;
      if (edge < 0.5) {
        vec2 cell = (at / min(face.x, face.y) + 0.5) * 8.0;
        ivec2 c = ivec2(floor(cell));
        if (c.x < 0 || c.x > 7 || c.y < 0 || c.y > 7) discard;
        if (((glyph[c.y] >> (7 - c.x)) & 1) == 0) discard;
      }
      gl_FragColor = vec4(color * 0.9, 1.0);
      return;
    }

    float shade = 1.0;
    if (pattern == 1) {
      vec2 c = floor(world / 2.0);
      shade = mod(c.x + c.y, 2.0) < 0.5 ? 1.0 : 0.8;
    } else if (pattern == 2) {
      shade = mod(floor(world.y * 3.0), 2.0) < 0.5 ? 1.0 : 0.55;
    } else if (pattern == 3) {
      vec2 g = abs(fract(at / 0.725 + 0.5) - 0.5);
      shade = min(g.x, g.y) < 0.06 ? 0.7 : 1.0;
    } else if (pattern == 4) {
      shade = fract((world.x + world.y) * 0.8) < 0.5 ? 1.0 : 0.4;
    } else if (pattern == 5) {
      float unit = min(face.x, face.y);
      vec2 cell = fract(at / unit + 0.5) * 8.0;
      ivec2 c = ivec2(floor(cell));
      bool on = ((glyph[clamp(c.y, 0, 7)] >> (7 - clamp(c.x, 0, 7))) & 1) == 1;
      shade = on ? 1.0 : 0.35;
      // A spring: bands run through it.
      if (glow > 0.5) shade *= fract(length(at) * 0.9 - time * 1.4) < 0.5 ? 1.0 : 0.55;
    } else if (pattern == 6) {
      float row = floor(world.y / 0.65);
      vec2 b = vec2(fract(world.x / 1.5 + mod(row, 2.0) * 0.5), fract(world.y / 0.65));
      shade = n.y < 0.5 && (b.x < 0.06 || b.y < 0.12) ? 0.6 : 1.0;
    } else if (pattern == 7) {
      // Lines of words, as a page would have.
      vec2 cell = vec2(floor(world.x * 3.0), floor(world.y * 1.25));
      float word = step(0.24, hash(floor(cell / vec2(3.0, 1.0))));
      float ink = step(0.35, hash(floor(world * vec2(12.0, 10.0))));
      float line = step(0.35, fract(world.y * 1.25)) * word * ink;
      shade = 1.0 - 0.8 * line;
    }

    vec3 light = normalize(vec3(0.35, 0.85, 0.45));
    float lit = 0.5 + 0.5 * max(0.0, dot(normalize(vNormal2), light));
    if (vNormal2.y > 0.5) lit = 1.0;
    vec3 c = color * vTint * shade * mix(lit, 1.0, glow);
    c = mix(c, c * 0.35, edge * (1.0 - glow));
    if (glow > 0.5) c *= 1.15 + 0.25 * sin(time * 7.0);
    float away = length(vWorld - cameraPosition);
    c = mix(fogColor, c, exp(-pow(away * fogDensity, 2.0)));
    gl_FragColor = vec4(c, 1.0);
  }
`;

/** Colours are kept as the machines' own values, without conversion to linear light. */
export function rgb(hex: number): THREE.Color {
  return new THREE.Color().setRGB(
    ((hex >> 16) & 255) / 255,
    ((hex >> 8) & 255) / 255,
    (hex & 255) / 255,
    THREE.LinearSRGBColorSpace,
  );
}

export interface WorldUniforms {
  fogColor: { value: THREE.Color };
  fogDensity: { value: number };
  time: { value: number };
  /** The player, and whether what hides them is cut away. */
  focus: { value: THREE.Vector3 };
  cutaway: { value: number };
}

export function boxMaterial(
  shared: WorldUniforms,
  pattern: Pattern,
  glyph?: readonly number[],
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      ...shared,
      color: { value: new THREE.Color(1, 1, 1) },
      size: { value: new THREE.Vector3(1, 1, 1) },
      glow: { value: 0 },
      ghost: { value: 0 },
      pattern: { value: PATTERNS.indexOf(pattern) },
      glyph: { value: [...(glyph ?? [0, 0, 0, 0, 0, 0, 0, 0])] },
    },
  });
}
