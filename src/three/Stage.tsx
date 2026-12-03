"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { WORDMARK, WORDMARK_BOX } from "@/lib/brand";
import { JOINTS, Robot } from "./Robot";
import { clamp01, emptyShot, shotAt, story } from "./story";

const lerp = THREE.MathUtils.lerp, damp = THREE.MathUtils.damp, rad = THREE.MathUtils.degToRad;

/** Camera, lights and backdrop, all driven by the scroll story. */
function Director() {
  const { camera, scene, size } = useThree() as unknown as { camera: THREE.PerspectiveCamera; scene: THREE.Scene; size: { width: number; height: number } };
  const key = useRef<THREE.DirectionalLight>(null), rimA = useRef<THREE.SpotLight>(null), rimB = useRef<THREE.SpotLight>(null);
  const want = useMemo(emptyShot, []), cur = useRef(emptyShot()), first = useRef(true);
  const bg = useMemo(() => new THREE.ShaderMaterial({
    depthWrite: false, toneMapped: false, // drawn last, only where nothing else was
    uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Vector2(0.5, 0.55) }, asp: { value: 1 } },
    vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, .99999, 1.); }",
    fragmentShader: `varying vec2 u; uniform vec3 a, b; uniform vec2 c; uniform float asp;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){ vec2 d = (u - c) * vec2(asp, 1.); float k = smoothstep(0., 1.05, length(d));
        vec3 col = mix(a, b, k) + (h(gl_FragCoord.xy) - .5) / 255.; gl_FragColor = vec4(max(col, 0.), 1.); }`,
  }), []);
  const lit = useMemo(() => ({ a: new THREE.Color("#f7f8f8").multiplyScalar(1.12), b: new THREE.Color("#c6cacd"), da: new THREE.Color("#0c0f12"), db: new THREE.Color("#000000") }), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), c = cur.current, portrait = size.width < size.height;
    shotAt(story.beat, want, portrait);
    for (const k in c) { const q = k as keyof typeof c; c[q] = first.current ? want[q] : damp(c[q], want[q], 4.6, dt); }
    first.current = false;
    // match cut: start square on the face, release into the hero frame
    const r = story.intro, e = 1 - Math.pow(1 - r, 4), hold = story.beat < 0.5 ? 1 - e : 0;
    const par = story.calm ? 0 : 1 - hold;
    const az = rad(lerp(c.az, 0, hold) + story.pointer.x * 2.2 * par), el = rad(lerp(c.el, 10, hold) - story.pointer.y * 1.2 * par), dist = lerp(c.dist, portrait ? 0.62 : 0.44, hold);
    const tx = lerp(c.x, 0, hold), ty = lerp(c.y, 0.5437, hold), tz = lerp(c.z, 0.07, hold);
    camera.position.set(tx + dist * Math.sin(az) * Math.cos(el), ty + dist * Math.sin(el), tz + dist * Math.cos(az) * Math.cos(el));
    camera.lookAt(tx, ty, tz);
    camera.fov = c.fov;
    camera.setViewOffset(size.width, size.height, -lerp(c.ox, 0, hold) * size.width, lerp(c.oy, 0, hold) * size.height, size.width, size.height);
    camera.updateProjectionMatrix();

    const L = c.light * (1 - hold);
    scene.environmentIntensity = lerp(0.07, 1.75, L);
    scene.environmentRotation.set(0, rad(c.env), 0);
    if (key.current) { key.current.intensity = lerp(0, 2.6, L); key.current.shadow.autoUpdate = L > 0.06; } // toggling castShadow would recompile every material
    const dark = 1 - clamp01(L * 1.15);
    for (const r of [rimA.current, rimB.current]) if (r) r.shadow.autoUpdate = dark > 0.2;
    if (rimA.current) rimA.current.intensity = lerp(6, 64, dark) * (1 - hold * 0.92);
    if (rimB.current) rimB.current.intensity = lerp(4, 46, dark) * (1 - hold * 0.92);
    const u = bg.uniforms;
    const B = Math.pow(L, 2.4);
    (u.a.value as THREE.Color).lerpColors(lit.da, lit.a, B); (u.b.value as THREE.Color).lerpColors(lit.db, lit.b, B);
    u.asp.value = size.width / size.height;
    (u.c.value as THREE.Vector2).set(0.5 + c.ox * 0.8, 0.52 + c.oy * 0.5);
    story.word = c.word;
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={5} material={bg}><planeGeometry args={[2, 2]} /></mesh>
      <directionalLight ref={key} position={[1.6, 2.6, 2.2]} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.004} shadow-radius={3}>
        <orthographicCamera attach="shadow-camera" args={[-1.1, 1.1, 1.1, -1.1, 0.5, 7]} />
      </directionalLight>
      <spotLight ref={rimA} position={[-1.5, 1.5, -1.5]} angle={0.6} penumbra={1} color="#dfeeff" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.003} shadow-camera-near={0.5} shadow-camera-far={5} target-position={[0, 0.35, 0]} />
      <spotLight ref={rimB} position={[1.7, 0.9, -1.2]} angle={0.6} penumbra={1} color="#fff1e2" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.003} shadow-camera-near={0.5} shadow-camera-far={5} target-position={[0, 0.35, 0]} />
    </>
  );
}

/** MECHRON on the studio wall, from the logo's own outlines. */
function Wall() {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const shapes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${WORDMARK}"/></svg>`).paths.flatMap((p) => p.toShapes());
    const g = new THREE.ShapeGeometry(shapes, 10);
    g.translate(-WORDMARK_BOX.w / 2, -WORDMARK_BOX.h / 2, 0); g.scale(1, -1, 1);
    return g;
  }, []);
  useFrame(({ size, camera }) => {
    const m = ref.current; if (!m) return;
    const w = story.word ?? 0, portrait = size.width < size.height;
    m.visible = w > 0.01;
    (m.material as THREE.MeshBasicMaterial).opacity = w * w;
    m.scale.setScalar(portrait ? 0.00158 : 0.0047);
    // the wall turns with the camera, a little late: keeps the word whole and the parallax alive
    const az = Math.atan2(camera.position.x, camera.position.z) * 0.8, d = 0.75 + (1 - w) * 0.5;
    m.position.set(-Math.sin(az) * d, portrait ? 0.56 : 0.42, -Math.cos(az) * d);
    m.rotation.y = az;
  });
  return <mesh ref={ref} geometry={geo}><meshBasicMaterial color="#b9bec2" transparent side={THREE.DoubleSide} toneMapped={false} /></mesh>;
}

function Softboxes() {
  return (
    <Environment resolution={256} frames={1} background={false}>
      <color attach="background" args={["#2b2d30"]} />
      <Lightformer form="rect" intensity={3.4} position={[0, 4.2, 0.6]} rotation-x={Math.PI / 2} scale={[5, 3.2, 1]} />
      <Lightformer form="rect" intensity={4.6} position={[-4, 1, -1.4]} rotation-y={Math.PI / 2} scale={[4.5, 1.1, 1]} />
      <Lightformer form="rect" intensity={3.6} position={[4, 1.2, 1]} rotation-y={-Math.PI / 2} scale={[4, 1.6, 1]} />
      <Lightformer form="rect" intensity={1.1} position={[0, 0.6, 5]} rotation-y={Math.PI} scale={[6, 1.4, 1]} />
      <Lightformer form="rect" intensity={0.95} position={[0, -3, 0.8]} scale={[7, 5, 1]} />
      <Lightformer form="rect" intensity={2.4} position={[0.5, 1.4, -4.6]} scale={[3, 0.6, 1]} />
    </Environment>
  );
}

export default function Stage() {
  const [run, setRun] = useState(true), [dpr, setDpr] = useState(1.25);
  const labels = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cover = document.querySelector("[data-beat=film]");
    if (!cover) return;
    const io = new IntersectionObserver(([e]) => setRun(!(e.isIntersecting && e.intersectionRect.height >= window.innerHeight - 2)), { threshold: [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1] });
    io.observe(cover);
    return () => io.disconnect();
  }, []);
  return (
    <div className="stage" aria-hidden>
      <Canvas frameloop={run ? "always" : "never"} dpr={dpr} shadows={{ type: THREE.PCFShadowMap }} gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping }} camera={{ near: 0.05, far: 20, fov: 26 }}>
        <PerformanceMonitor flipflops={3} onChange={({ factor }) => setDpr(Math.min(window.devicePixelRatio, 1 + Math.round(factor * 3) / 4))} onFallback={() => setDpr(1)} />
        <Director />
        <Suspense fallback={null}>
          <Softboxes />
          <Wall />
          <Robot labels={labels} />
        </Suspense>
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1.05} luminanceSmoothing={0.2} radius={0.72} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette eskil={false} offset={0.3} darkness={0.28} />
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.03} />
        </EffectComposer>
      </Canvas>
      <div ref={labels} className="labels">{JOINTS.map((j) => <span key={j}>{j}</span>)}</div>
    </div>
  );
}
