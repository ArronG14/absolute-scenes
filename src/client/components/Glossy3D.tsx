/**
 * Glossy 3D show objects (Phase 2 §1: "occasional glossy 3D objects"):
 * trophies, the crown, the immunity shield, emergency sirens, shot glasses,
 * the news globe and the eight award trophies. One small three.js scene per
 * object, studio-lit with a room environment for real reflections, on a
 * transparent canvas. Disposed on unmount; falls back to nothing if WebGL is
 * unavailable (the composition never depends on it).
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type GlossyKind =
  | 'trophy' | 'crown' | 'shield' | 'siren' | 'shotglass' | 'globe' | 'bell'
  | 'target' | 'brain' | 'dice' | 'piggy' | 'spoon' | 'star' | 'gavel' | 'wanted' | 'handcuffs';

const GOLD = new THREE.MeshPhysicalMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
const mat = (color: number, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.1, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, ...o });

function lathe(points: [number, number][], material: THREE.Material, segments = 96) {
  return new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments), material);
}

function plinth(group: THREE.Group, y = -1.25, w = 1.3) {
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.32, w), mat(0x16130f, { roughness: 0.35 }));
  base.position.y = y;
  const band = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 0.07, w * 1.02), GOLD);
  band.position.y = y + 0.05;
  group.add(base, band);
}

function build(kind: GlossyKind): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case 'trophy': {
      const cup = lathe([[0, 0.1], [0.75, 0.25], [0.9, 0.7], [0.95, 1.15], [0.85, 1.15], [0.78, 0.72], [0.62, 0.35], [0.12, 0.12], [0.1, -0.35], [0.42, -0.6], [0.5, -0.75], [0, -0.75]], GOLD);
      const handleGeo = new THREE.TorusGeometry(0.32, 0.07, 20, 48, Math.PI * 1.25);
      const h1 = new THREE.Mesh(handleGeo, GOLD);
      h1.position.set(0.95, 0.7, 0);
      h1.rotation.z = -Math.PI * 0.6;
      const h2 = h1.clone();
      h2.position.x = -0.95;
      h2.rotation.z = Math.PI * 1.6;
      h2.rotation.y = Math.PI;
      g.add(cup, h1, h2);
      plinth(g, -0.95, 1.15);
      break;
    }
    case 'star': {
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.42 : 0.95;
        const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
        if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4 }), GOLD);
      star.position.set(0, 0.45, -0.12);
      const stem = lathe([[0.08, -0.55], [0.08, 0], [0, 0]], GOLD);
      g.add(star, stem);
      plinth(g, -0.75, 1);
      break;
    }
    case 'crown': {
      const purple = mat(0x5b1fa6);
      const band = lathe([[0.95, -0.35], [1.0, 0.15], [0.92, 0.15], [0.88, -0.35]], GOLD);
      g.add(band);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.75, 24), GOLD);
        spike.position.set(Math.cos(a) * 0.95, 0.5, Math.sin(a) * 0.95);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), GOLD);
        ball.position.set(Math.cos(a) * 0.95, 0.92, Math.sin(a) * 0.95);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), mat(i % 2 ? 0xd7263d : 0x2f4fd8, { transmission: 0.3, roughness: 0.05 }));
        gem.position.set(Math.cos(a + 0.39) * 1.0, -0.1, Math.sin(a + 0.39) * 1.0);
        g.add(spike, ball, gem);
      }
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.88, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), purple);
      cap.position.y = -0.1;
      g.add(cap);
      g.rotation.x = 0.25;
      break;
    }
    case 'shield': {
      const shape = new THREE.Shape();
      shape.moveTo(0, 1.1);
      shape.lineTo(0.95, 0.8);
      shape.quadraticCurveTo(0.95, -0.55, 0, -1.15);
      shape.quadraticCurveTo(-0.95, -0.55, -0.95, 0.8);
      shape.lineTo(0, 1.1);
      const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 8 }), GOLD);
      const inner = new THREE.Shape();
      inner.moveTo(0, 0.85);
      inner.lineTo(0.7, 0.62);
      inner.quadraticCurveTo(0.7, -0.4, 0, -0.85);
      inner.quadraticCurveTo(-0.7, -0.4, -0.7, 0.62);
      inner.lineTo(0, 0.85);
      const face = new THREE.Mesh(new THREE.ExtrudeGeometry(inner, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 4 }), mat(0x152a6b, { roughness: 0.15 }));
      face.position.z = 0.24;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), GOLD);
      star.scale.set(1, 1.3, 0.4);
      star.position.z = 0.42;
      g.add(body, face, star);
      g.position.z = -0.15;
      break;
    }
    case 'siren': {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xff1f2d, { transmission: 0.35, thickness: 0.6, roughness: 0.08, emissive: 0x7a0008, emissiveIntensity: 0.6 }));
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 48, 1, true), mat(0xff1f2d, { transmission: 0.35, thickness: 0.6, emissive: 0x7a0008, emissiveIntensity: 0.6 }));
      cyl.position.y = -0.25;
      dome.position.y = 0;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.05, 0.35, 48), mat(0x1a1714, { metalness: 0.6, roughness: 0.3 }));
      base.position.y = -0.68;
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.08), mat(0xffffff, { emissive: 0xffd2d2, emissiveIntensity: 2 }));
      lamp.name = 'spin';
      lamp.position.y = -0.1;
      g.add(dome, cyl, base, lamp);
      break;
    }
    case 'shotglass': {
      const glass = lathe([[0, -0.9], [0.5, -0.9], [0.62, 0.8], [0.55, 0.8], [0.45, -0.75], [0, -0.75]], new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.95, thickness: 0.3, roughness: 0.02, ior: 1.5, clearcoat: 1 }));
      const liquid = lathe([[0, -0.74], [0.45, -0.74], [0.54, 0.35], [0, 0.35]], mat(0xff4f8b, { transmission: 0.4, roughness: 0.1 }));
      g.add(glass, liquid);
      break;
    }
    case 'globe': {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), mat(0x1e3a8a, { roughness: 0.3 }));
      const wire = new THREE.Mesh(new THREE.SphereGeometry(1.01, 24, 16), new THREE.MeshBasicMaterial({ color: 0x8fb4ff, wireframe: true, transparent: true, opacity: 0.55 }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.04, 16, 96), GOLD);
      ring.rotation.x = Math.PI / 2.4;
      g.add(s, wire, ring);
      break;
    }
    case 'bell': {
      const body = lathe([[0, 0.95], [0.25, 0.92], [0.42, 0.6], [0.5, 0], [0.75, -0.55], [0.85, -0.7], [0.8, -0.72], [0.68, -0.6], [0, -0.6]], GOLD);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 24), mat(0x6b3b1d, { roughness: 0.5, clearcoat: 0.3 }));
      handle.position.y = 1.3;
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 24), GOLD);
      clapper.position.y = -0.72;
      g.add(body, handle, clapper);
      break;
    }
    case 'target': {
      [1, 0.78, 0.56, 0.34, 0.14].forEach((r, i) => {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14 + i * 0.03, 64), i % 2 ? mat(0xf5ecd7) : mat(0xd7263d));
        disc.rotation.x = Math.PI / 2;
        disc.position.z = i * 0.015;
        g.add(disc);
      });
      const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 16), GOLD);
      arrow.rotation.x = Math.PI / 2.6;
      arrow.position.set(0.05, 0.25, 0.6);
      g.add(arrow);
      plinth(g, -1.3, 1);
      break;
    }
    case 'brain': {
      const geo = new THREE.SphereGeometry(0.95, 96, 64);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i);
        const n = Math.sin(v.x * 11) * Math.sin(v.y * 13) * Math.sin(v.z * 9) * 0.06 + (Math.abs(v.x) < 0.06 ? -0.08 : 0);
        v.multiplyScalar(1 + n);
        v.y *= 0.82;
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, GOLD));
      plinth(g, -1.15, 1.1);
      break;
    }
    case 'dice': {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3, 8, 8, 8), mat(0xfaf6ee, { roughness: 0.12 }));
      g.add(cube);
      const pip = (x: number, y: number, z: number) => {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), GOLD);
        p.position.set(x, y, z);
        g.add(p);
      };
      [[0, 0], [-0.35, -0.35], [0.35, 0.35], [-0.35, 0.35], [0.35, -0.35]].forEach(([x, y]) => pip(x, y, 0.65));
      [[-0.3, -0.3], [0.3, 0.3]].forEach(([x, z]) => pip(x, 0.65, z));
      [[0, 0], [-0.35, -0.35], [0.35, 0.35]].forEach(([y, z]) => pip(0.65, y, z));
      g.rotation.set(0.5, 0.6, 0.1);
      break;
    }
    case 'piggy': {
      const pink = mat(0xf78fb3, { roughness: 0.18 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 48, 32), pink);
      body.scale.set(1.15, 0.95, 0.95);
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.25, 32), pink);
      snout.rotation.z = Math.PI / 2;
      snout.position.set(1.08, 0.05, 0);
      g.add(body, snout);
      for (const [x, z] of [[0.5, 0.45], [0.5, -0.45], [-0.5, 0.45], [-0.5, -0.45]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 16), pink);
        leg.position.set(x, -0.85, z);
        g.add(leg);
      }
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 40), GOLD);
      coin.position.set(-0.1, 1.05, 0);
      coin.rotation.x = Math.PI / 2;
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.06), mat(0x1a1714));
      crack.position.set(-0.1, 0.83, 0);
      g.add(coin, crack);
      break;
    }
    case 'spoon': {
      const wood = mat(0xb07a45, { roughness: 0.4, clearcoat: 0.6 });
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.45, 40, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), wood);
      bowl.scale.set(1, 0.5, 1.4);
      bowl.position.y = 0.9;
      bowl.rotation.x = -0.25;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2, 20), wood);
      handle.position.y = -0.2;
      g.add(bowl, handle);
      plinth(g, -1.3, 0.9);
      break;
    }
    case 'wanted': {
      // Most Wanted: a golden sheriff's star badge on a plinth.
      const shape = new THREE.Shape();
      for (let i = 0; i < 12; i++) {
        const r = i % 2 ? 0.5 : 0.98;
        const a = (i / 12) * Math.PI * 2 + Math.PI / 2;
        if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 4 }), GOLD);
      star.position.set(0, 0.35, -0.09);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 20, 64), mat(0x16130f, { metalness: 0.6, roughness: 0.3 }));
      ring.position.set(0, 0.35, 0.16);
      const balls = Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 2;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), GOLD);
        b.position.set(Math.cos(a) * 1.0, 0.35 + Math.sin(a) * 1.0, 0);
        return b;
      });
      const stem = lathe([[0.1, -0.95], [0.1, -0.3], [0, -0.3]], GOLD);
      g.add(star, ring, stem, ...balls);
      plinth(g, -1.1, 1.1);
      break;
    }
    case 'handcuffs': {
      // Bonnie & Clyde: two golden cuffs, linked — going down together.
      const cuff = (x: number, tilt: number) => {
        const c = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.11, 24, 72), GOLD);
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.26), GOLD);
        lock.position.set(0, -0.58, 0);
        c.add(ring, lock);
        c.position.set(x, 0.35, 0);
        c.rotation.set(0.25, tilt, tilt * 0.6);
        return c;
      };
      const links = [-0.22, 0, 0.22].map((x, i) => {
        const l = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 16, 32), GOLD);
        l.position.set(x, -0.25, 0);
        l.rotation.y = i % 2 ? Math.PI / 2 : 0;
        return l;
      });
      g.add(cuff(-0.62, 0.35), cuff(0.62, -0.35), ...links);
      plinth(g, -1.15, 1.3);
      break;
    }
    case 'gavel': {
      const wood = mat(0x6b3b1d, { roughness: 0.35 });
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.1, 40), wood);
      head.rotation.z = Math.PI / 2;
      head.position.y = 0.5;
      const bands = [-0.38, 0.38].map((x) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 40), GOLD);
        b.rotation.z = Math.PI / 2;
        b.position.set(x, 0.5, 0);
        return b;
      });
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.6, 20), wood);
      handle.position.y = -0.3;
      g.add(head, handle, ...bands);
      g.rotation.z = -0.5;
      break;
    }
  }
  return g;
}

export function Glossy3D({
  kind,
  size = 400,
  spin = 0.6,
  wobble = 0.15,
  tilt = 0.12,
  intro = true,
  style,
  testid,
}: {
  kind: GlossyKind;
  size?: number;
  /** Radians per second around Y. */
  spin?: number;
  wobble?: number;
  tilt?: number;
  /** Scale-in on mount. */
  intro?: boolean;
  style?: CSSProperties;
  testid?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      return; // no WebGL: the composition carries on without the object
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(size, size, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.35, 5.2);
    camera.lookAt(0, 0, 0);
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 4, 5);
    const rim = new THREE.DirectionalLight(0xffe2a8, 1.6);
    rim.position.set(-4, 2, -3);
    scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.35));
    const obj = build(kind);
    const holder = new THREE.Group();
    holder.add(obj);
    holder.rotation.x = tilt;
    scene.add(holder);
    const spinner = obj.getObjectByName('spin');
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let raf = 0;
    const frame = () => {
      const t = (performance.now() - t0) / 1000;
      const s = intro && !reduce ? Math.min(1, 1 - Math.pow(1 - Math.min(1, t / 0.7), 3) * Math.cos(t * 9) ) : 1;
      holder.scale.setScalar(Math.max(0.01, s));
      if (!reduce) {
        obj.rotation.y = t * spin + (kind === 'dice' ? 0.6 : 0);
        holder.rotation.z = Math.sin(t * 1.3) * wobble * 0.3;
        holder.position.y = Math.sin(t * 1.7) * wobble * 0.4;
        if (spinner) spinner.rotation.y = t * 9;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    frame();
    return () => {
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [kind, size, spin, wobble, tilt, intro]);
  return <canvas ref={ref} data-testid={testid} aria-hidden width={size} height={size} style={{ width: size, height: size, ...style }} />;
}
