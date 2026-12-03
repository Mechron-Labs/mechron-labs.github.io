import * as THREE from "three";

// CAD has no UVs, so surface detail is procedural: sintered-nylon grain in object space,
// and baked vertex AO (tools/build_model.py) applied to diffuse *and* specular.
function detail(mat: THREE.MeshStandardMaterial, grain: number) {
  mat.vertexColors = true;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrain = { value: grain };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position * length(modelMatrix[0].xyz);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vObj; uniform float uGrain;
        float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace("#include <color_fragment>", "")
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (n3(vObj * 38.) - .5) * .025, .04, 1.);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 gp = vObj * 2200.; float fade = 1. - smoothstep(.25, 1.1, length(fwidth(gp)));
          if (fade > .001 && uGrain > 0.) {
            float hh = n3(gp) * uGrain * fade; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
            vec3 gr = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2);
            normal = normalize(abs(det) * normal - gr * .00013); } }`)
      // sub-pixel rim highlights would otherwise outshine their neighbours after the MSAA resolve
      .replace("#include <opaque_fragment>", "outgoingLight = min(outgoingLight, vec3(0.8));\n#include <opaque_fragment>")
      .replace("#include <aomap_fragment>", `
        float ao = vColor.r; ao = mix(ao, ao * ao, .45);
        reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1., ao, .6);
        float nv = saturate(dot(geometryNormal, geometryViewDir));
        float so = saturate(pow(nv + ao, exp2(-16. * material.roughness - 1.)) - 1. + ao);
        reflectedLight.indirectSpecular *= so; reflectedLight.directSpecular *= mix(1., ao, .7);
        float edge = smoothstep(.02, .3, nv); reflectedLight.directSpecular *= edge; reflectedLight.directDiffuse *= edge;`);
  };
  mat.customProgramCacheKey = () => "detail" + (grain > 0);
  return mat;
}

const std = (p: THREE.MeshPhysicalMaterialParameters, grain = 0) => detail(new THREE.MeshPhysicalMaterial(p), grain);

export const createMaterials = () => ({
  shell: std({ color: "#1a1b1e", roughness: 0.5, metalness: 0, ior: 1.75 }, 1),
  panel: std({ color: "#131416", roughness: 0.3, metalness: 0, ior: 1.75, clearcoat: 0.3, clearcoatRoughness: 0.35 }, 0.35),
  motor: std({ color: "#4a4d52", roughness: 0.38, metalness: 0.9 }, 0.15),
  metal: std({ color: "#b4b8bc", roughness: 0.28, metalness: 1 }),
  rubber: std({ color: "#101012", roughness: 0.85, metalness: 0 }, 1),
  glass: std({ color: "#020203", roughness: 0.2, metalness: 0, specularIntensity: 0.4 }),
  lens: std({ color: "#07080a", roughness: 0.42, metalness: 0.1 }),
});
export type Materials = ReturnType<typeof createMaterials>;
