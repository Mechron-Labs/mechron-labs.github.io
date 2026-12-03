"use client";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createFace } from "./face";
import { createMaterials } from "./materials";
import poses from "./poses.json";
import { BEATS, clamp01, emptyShot, shotAt, story } from "./story";

export const MODEL = "/models/t799.glb";
type PoseName = keyof typeof poses;
type Side = "R" | "L";
const SIDES: Side[] = ["R", "L"];
export const JOINTS = ["Pitch", "Roll", "Yaw", "Elbow", "Wrist", "Gripper"] as const;
const SCREEN = { w: 0.154, h: 0.0866 };
const damp = THREE.MathUtils.damp, lerp = THREE.MathUtils.lerp;

// Poses each arm moves through inside a beat, sampled by that beat's local progress.
const TRACK: Record<(typeof BEATS)[number], { R: PoseName[]; L: PoseName[] }> = {
  hero: { R: ["rest"], L: ["rest"] },
  reveal: { R: ["rest", "ready"], L: ["rest"] },
  face: { R: ["ready"], L: ["rest"] },
  arm: { R: ["ready", "present", "present", "hover"], L: ["rest"] },
  apart: { R: ["side"], L: ["rest"] },
  task: { R: ["ready", "hover", "grasp", "grasp", "lift", "place", "place", "ready"], L: ["rest"] },
  teach: { R: ["ready", "hover", "present", "lift", "ready"], L: ["rest"] },
  control: { R: ["ready", "present"], L: ["rest"] },
  film: { R: ["rest"], L: ["rest"] },
  end: { R: ["rest"], L: ["rest"] },
};
const JAW_OPEN = 0.016, JAW_HOLD = 0.004, HOLD_FROM = 2.4 / 7, HOLD_TO = 5.4 / 7; // along task progress
const BOTTLE_R = 0.0235, BOTTLE_H = 0.165, GRAB = 0.085;

function track(names: PoseName[], side: Side, p: number, out: number[]) {
  const x = p * (names.length - 1), i = Math.min(names.length - 1, Math.floor(x)), j = Math.min(names.length - 1, i + 1);
  let f = x - i; f = f * f * (3 - 2 * f);
  const a = poses[names[i]][side], b = poses[names[j]][side];
  for (let k = 0; k < 5; k++) out[k] = a[k] + (b[k] - a[k]) * f;
  return out;
}
function armTarget(side: Side, out: number[]) {
  const i = Math.floor(story.beat), j = Math.min(BEATS.length - 1, i + 1), f = story.beat - i;
  const a = track(TRACK[BEATS[i]][side], side, story.local[i], [0, 0, 0, 0, 0]);
  if (!f) { a.forEach((v, k) => (out[k] = v)); return; }
  const b = track(TRACK[BEATS[j]][side], side, story.local[j], [0, 0, 0, 0, 0]);
  a.forEach((v, k) => (out[k] = lerp(v, b[k], f)));
}

export function Robot({ labels }: { labels: React.RefObject<HTMLDivElement | null> }) {
  const gltf = useGLTF(MODEL, false, true);
  const bottles = useRef<THREE.Group>(null), furniture = useRef<THREE.Group>(null), glow = useRef<THREE.PointLight>(null);
  const face = useMemo(createFace, []);

  const rig = useMemo(() => {
    // clone: the cached scene must keep its CAD pose, every offset below is measured from it
    const scene = gltf.scene.clone(true), nodes: Record<string, THREE.Object3D> = {};
    scene.traverse((o) => { nodes[o.name] = o; });
    const mats = createMaterials();
    const hot: THREE.MeshPhysicalMaterial[][] = JOINTS.map(() => []);
    // which joint does each motor mesh belong to, for the control-plane highlight
    const owner: Record<string, number> = { torso_motorR: 0, R2_m: 1, R3_m: 3, R4_m: 4, R5_grip: 5 };
    const pieces: { o: THREE.Object3D; base: THREE.Vector3; dir: THREE.Vector3 }[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const [link, sub, mat] = m.name.split("_");
      let material = mats[mat as keyof typeof mats] as THREE.MeshPhysicalMaterial;
      const j = owner[`${link}_${sub}`];
      if (j !== undefined) {
        material = material.clone();
        material.onBeforeCompile = mats[mat as keyof typeof mats].onBeforeCompile;
        material.customProgramCacheKey = mats[mat as keyof typeof mats].customProgramCacheKey;
        material.emissive = new THREE.Color("#8fd0ff"); material.emissiveIntensity = 0;
        hot[j].push(material);
      }
      m.material = material;
      // shells first: early-z then rejects the motors hidden inside them
      m.renderOrder = mat === "shell" || mat === "panel" ? 0 : 1;
      m.castShadow = mat === "shell"; m.receiveShadow = true;
    });
    const links = {} as Record<string, { o: THREE.Object3D; base: THREE.Vector3; axis: THREE.Vector3; out: THREE.Vector3 }>;
    for (const s of SIDES) for (const k of ["1", "2", "3", "4", "5", "fa", "fb"]) {
      const o = nodes[s + k], base = o.position.clone();
      links[s + k] = { o, base, axis: new THREE.Vector3(...(o.userData.axis as [number, number, number])), out: base.clone().normalize() };
    }
    // shells of a limb part sideways, motor stays on the axis
    for (let i = 1; i <= 4; i++) {
      const get = (sub: string) => nodes["R" + i].children.find((c) => c.name.startsWith(`R${i}_${sub}_`));
      const a = get("a"), b = get("b");
      if (!a || !b) continue;
      const ca = new THREE.Box3().setFromObject(a).getCenter(new THREE.Vector3()), cb = new THREE.Box3().setFromObject(b).getCenter(new THREE.Vector3());
      const d = ca.sub(cb).normalize();
      pieces.push({ o: a, base: a.position.clone(), dir: d.clone() }, { o: b, base: b.position.clone(), dir: d.clone().negate() });
    }
    const tip = new THREE.Object3D();
    tip.position.copy(nodes.Rfa.position); nodes.R5.add(tip);
    const wristR = nodes.R5, anchors = [nodes.R1, nodes.R2, nodes.R3, nodes.R4, nodes.R5, tip];

    const t = nodes.torso.userData as { screen: number[]; screenNormal: number[] };
    const n = new THREE.Vector3(...(t.screenNormal as [number, number, number]));
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
      new THREE.MeshPhysicalMaterial({ color: "#000", emissive: "#fff", emissiveMap: face.texture, emissiveIntensity: 2, roughness: 0.2, specularIntensity: 0.35 }),
    );
    screen.position.set(...(t.screen as [number, number, number])).addScaledVector(n, 0.0006);
    screen.lookAt(screen.position.clone().add(n));
    nodes.torso.add(screen);

    // hidden faces were culled from the CAD; these dark cores stop the backdrop showing through panel gaps
    const core = new THREE.MeshBasicMaterial({ color: "#030304" });
    for (const [w, h, d, x, y, z] of [[0.13, 0.36, 0.11, 0, 0.2, 0], [0.16, 0.085, 0.085, 0, 0.345, 0], [0.07, 0.07, 0.07, 0, 0.42, 0.0], [0.13, 0.11, 0.06, 0, 0.53, 0.01]] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), core);
      m.position.set(x, y, z); nodes.torso.add(m);
    }

    const q = { R: [...poses.rest.R], L: [...poses.rest.L] };
    const setArm = (s: Side, v: number[], explode = 0) => {
      for (let i = 1; i <= 5; i++) {
        const l = links[s + i];
        l.o.quaternion.setFromAxisAngle(l.axis, v[i - 1]);
        l.o.position.copy(l.base).addScaledVector(l.out, s === "R" && i > 1 ? explode * 0.085 : s === "R" ? explode * 0.07 : 0);
      }
    };
    // where the bottle stands and where it lands, measured from the solved poses themselves
    const at = (p: PoseName) => { setArm("R", poses[p].R); scene.updateMatrixWorld(true); return tip.getWorldPosition(new THREE.Vector3()); };
    const stand = at("grasp"), land = at("place");
    setArm("R", q.R);
    return { scene, hot, pieces, links, tip, wristR, anchors, screen, q, setArm, stand, land };
  }, [gltf, face]);

  useEffect(() => { story.ready = true; window.dispatchEvent(new Event("mechron:ready")); }, []);

  const shot = useMemo(emptyShot, []);
  const s = useRef({ explode: 0, table: 0, eyes: 0, lx: 0, ly: 0, lid: 0, jaw: 0, blink: 2, carry: 0, pos: rig.stand.clone(), tmp: new THREE.Vector3() }).current;

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), time = state.clock.elapsedTime, portrait = state.size.width < state.size.height;
    shotAt(story.beat, shot, portrait);
    s.explode = damp(s.explode, shot.explode, 5, dt);
    s.table = damp(s.table, shot.table, 5, dt);

    // arms
    for (const side of SIDES) {
      const tgt: number[] = []; armTarget(side, tgt);
      const sway = story.calm ? 0 : 1 - s.explode;
      for (let k = 0; k < 5; k++) rig.q[side][k] = damp(rig.q[side][k], tgt[k] + sway * 0.008 * Math.sin(time * 0.9 + k * 1.7 + (side === "L" ? 2 : 0)), 6, dt);
      rig.setArm(side, rig.q[side], s.explode);
    }
    for (const p of rig.pieces) p.o.position.copy(p.base).addScaledVector(p.dir, s.explode * 0.06);

    // task: jaws and bottle
    const iTask = BEATS.indexOf("task"), near = clamp01(1 - Math.abs(story.beat - iTask)), p = story.local[iTask];
    const holding = near > 0.5 && p > HOLD_FROM && p < HOLD_TO;
    s.jaw = damp(s.jaw, holding ? JAW_HOLD : near > 0.2 ? JAW_OPEN : 0, 9, dt);
    for (const side of SIDES) for (const k of ["fa", "fb"]) {
      const l = rig.links[side + k];
      l.o.position.copy(l.base).addScaledVector(l.axis, side === "R" ? s.jaw : 0);
    }
    if (bottles.current && furniture.current) {
      rig.scene.updateMatrixWorld(true);
      rig.tip.getWorldPosition(s.tmp);
      const done = p >= HOLD_TO || story.beat > iTask + 0.5;
      const home = done ? rig.land : rig.stand;
      if (holding) s.pos.copy(s.tmp); else s.pos.lerp(home, 1 - Math.exp(-14 * dt));
      bottles.current.position.set(s.pos.x, s.pos.y - GRAB, s.pos.z);
      furniture.current.position.y = -(1 - s.table) * 1.4;
      furniture.current.visible = s.table > 0.01;
      bottles.current.visible = s.table > 0.6;
    }

    // eyes
    const intro = story.intro, look = story.gaze ?? story.pointer;
    s.eyes = damp(s.eyes, intro < 0.35 ? 0 : shot.eyes, 5.5, dt);
    let tx = look.x, ty = look.y;
    if (near > 0.5) { tx = -0.9; ty = 0.9; }                  // watches its own hand
    else if (Math.abs(story.beat - BEATS.indexOf("apart")) < 0.5) { tx = -1; ty = 0.1; }
    s.lx = damp(s.lx, tx, 7, dt); s.ly = damp(s.ly, ty, 7, dt);
    s.blink -= dt;
    if (s.blink < 0) s.blink = 2.6 + Math.random() * 3.6;
    const closed = !story.calm && s.blink < 0.16 ? 0.94 : 0;
    s.lid = damp(s.lid, closed, 34, dt);
    face.draw(s.eyes, s.lx, s.ly, s.lid);
    const L = shot.light;
    (rig.screen.material as THREE.MeshPhysicalMaterial).emissiveIntensity = lerp(2.2, 1.5, L);
    if (glow.current) glow.current.intensity = lerp(0.16, 0.0, clamp01(L * 1.4));

    // control plane highlight
    rig.hot.forEach((ms, i) => ms.forEach((m) => (m.emissiveIntensity = damp(m.emissiveIntensity, story.highlight === i ? 0.55 : 0, 10, dt))));

    // exploded-view labels
    const box = labels.current;
    if (box) {
      const on = clamp01((s.explode - 0.72) / 0.25);
      box.style.opacity = String(on);
      if (on > 0) rig.anchors.forEach((a, i) => {
        a.getWorldPosition(s.tmp).project(state.camera);
        const el = box.children[i] as HTMLElement;
        el.style.transform = `translate3d(${((s.tmp.x + 1) / 2) * state.size.width}px, ${((1 - s.tmp.y) / 2) * state.size.height}px, 0)`;
      });
    }
  });

  const top = rig.stand.y - GRAB, tray = rig.land.y - GRAB;
  return (
    <>
      <primitive object={rig.scene} />
      <pointLight ref={glow} position={[0, 0.43, 0.21]} color="#bfe4ff" distance={0.6} decay={2} />
      <Pedestal />
      <group ref={furniture}>
        <mesh position={[rig.stand.x - 0.06, top - 0.015, rig.stand.z + 0.06]} receiveShadow castShadow>
          <boxGeometry args={[0.72, 0.03, 0.36]} />
          <meshStandardMaterial color="#c9cbcc" roughness={0.55} />
        </mesh>
        <mesh position={[rig.land.x, (top + tray) / 2, rig.land.z]} receiveShadow castShadow>
          <cylinderGeometry args={[0.062, 0.062, Math.max(0.004, tray - top), 64]} />
          <meshStandardMaterial color="#1a1b1d" roughness={0.5} />
        </mesh>
        <group ref={bottles}><Bottle /></group>
        <group position={[rig.stand.x + 0.115, top, rig.stand.z + 0.045]}><Bottle /></group>
        <group position={[rig.stand.x + 0.2, top, rig.stand.z + 0.11]}><Bottle /></group>
      </group>
    </>
  );
}

function Bottle() {
  const geo = useMemo(() => {
    const r = BOTTLE_R, h = BOTTLE_H, pts: [number, number][] = [[0, 0], [r - 0.004, 0], [r - 0.001, 0.001], [r, 0.004], [r, h * 0.62], [r * 0.97, h * 0.68], [r * 0.8, h * 0.755], [r * 0.52, h * 0.815], [r * 0.44, h * 0.85], [r * 0.44, h * 0.9], [r * 0.52, h * 0.905], [r * 0.52, h * 0.99], [r * 0.46, h], [0, h]];
    return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 64);
  }, []);
  return <mesh geometry={geo} castShadow receiveShadow><meshPhysicalMaterial color="#d9dbdc" roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.25} /></mesh>;
}

function Pedestal() {
  const geo = useMemo(() => {
    const pts: [number, number][] = [[0, -0.004], [0.098, -0.004], [0.101, -0.007], [0.101, -0.022], [0.099, -0.024], [0.044, -0.026], [0.041, -0.029], [0.041, -2.4]];
    return new THREE.LatheGeometry(pts.reverse().map(([x, y]) => new THREE.Vector2(x, y)), 96);
  }, []);
  return <mesh geometry={geo} receiveShadow castShadow><meshPhysicalMaterial color="#9a9ea2" roughness={0.32} metalness={1} /></mesh>;
}

useGLTF.preload(MODEL, false, true);
