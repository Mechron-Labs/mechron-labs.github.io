// robot.raw.glb -> public/models/t799.glb : normal-aware simplification + meshopt compression.
// Run from a folder with: pnpm add @gltf-transform/{core,extensions,functions} meshoptimizer
// node optimize.mjs <in.glb> <out.glb> [errorMetres]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";

const [, , src, out, err = "0.00013"] = process.argv;
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(src);
// parts you never get close to can lose more
const loose = (n) => (/_motor$|_rubber$/.test(n) ? 2.2 : /^L/.test(n) ? 1.6 : /grip/.test(n) ? 1.2 : 1);
let before = 0, after = 0;
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
  const idx = new Uint32Array(p.getIndices().getArray()), pos = p.getAttribute("POSITION").getArray(), nor = p.getAttribute("NORMAL").getArray();
  before += idx.length / 3;
  const e = Number(err) * loose(mesh.getName());
  const [res] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, nor, 3, [0.12, 0.12, 0.12], null, 0, e, ["ErrorAbsolute", "Prune", "Permissive"]);
  after += res.length / 3;
  p.getIndices().setArray(res);
}
console.log("triangles", before, "->", after);
// drop vertices the new index buffers no longer reference
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
  const idx = p.getIndices().getArray(), remap = new Map(), order = [];
  const ni = new Uint32Array(idx.length);
  idx.forEach((v, i) => { let k = remap.get(v); if (k === undefined) { k = order.length; remap.set(v, k); order.push(v); } ni[i] = k; });
  p.getIndices().setArray(ni);
  for (const s of p.listSemantics()) {
    const a = p.getAttribute(s), n = a.getElementSize(), arr = a.getArray(), b = new arr.constructor(order.length * n);
    order.forEach((v, i) => { for (let c = 0; c < n; c++) b[i * n + c] = arr[v * n + c]; });
    a.setArray(b);
  }
}
await doc.transform(dedup(), prune({ keepExtras: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: "high" }));
await io.write(out, doc);
