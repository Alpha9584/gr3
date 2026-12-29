/* Trees with less detail far away. Close by, a crown is hundreds of leaf cards. Further off, one flat picture of the same tree, seen from the nearest of eight sides and lit as if it were round. */
const WOOD = { sets: {}, at: null }, treeKind = /^(oak|ball)/;
const IMP = { n: 8, w: 11.5, h: 12.2 }; // pictures round the tree, and the size in metres of one picture
function impostorAtlas(kinds) {
  const px = TOUCH ? 128 : 256, rt = new THREE.WebGLRenderTarget(px * IMP.n, px * kinds.length, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), sc = new THREE.Scene(), oc = new THREE.OrthographicCamera(-IMP.w / 2, IMP.w / 2, IMP.h, 0, 0, 60), old = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  rt.texture.anisotropy = 4; renderer.setRenderTarget(rt); renderer.setClearColor('#4c5f27', 0); renderer.clear(); const auto = renderer.autoClear; renderer.autoClear = false; rt.scissorTest = true;
  kinds.forEach((k, j) => { const g = new THREE.Group(); for (const p of KIND[k].parts) g.add(new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ map: p.mat.map, alphaTest: p.mat.alphaTest ? .3 : 0, side: 2 }))); sc.add(g); for (let i = 0; i < IMP.n; i++) { const a = i / IMP.n * 6.28319; oc.position.set(Math.sin(a) * 30, 0, Math.cos(a) * 30); oc.lookAt(0, 0, 0); rt.viewport.set(i * px, j * px, px, px); rt.scissor.set(i * px, j * px, px, px); renderer.setRenderTarget(rt); renderer.render(sc, oc); } sc.remove(g); });
  renderer.autoClear = auto; rt.scissorTest = false; renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); return rt.texture;
}
function buildTrees() {
  const kinds = ['oakA', 'oakB'], atlas = impostorAtlas(kinds), all = {}; for (const e of INST.values()) if (treeKind.test(e.name)) (all[e.name] ||= []).push(...e.a);
  const vert = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aT; varying vec3 vTn;').replace('#include <uv_vertex>', `#include <uv_vertex>
      vec3 tTo = cameraPosition - instanceMatrix[3].xyz; vec2 tD = normalize(tTo.xz + vec2(1e-4)); vec3 tR = vec3(tD.y, 0., -tD.x); { float k = floor(mod((atan(tD.x, tD.y) - aT.x) / 6.28319 * ${IMP.n.toFixed(1)} + .5, ${IMP.n.toFixed(1)})); vMapUv = vec2((k + mix(.004, .996, uv.x)) / ${IMP.n.toFixed(1)}, (aT.y + mix(.004, .996, uv.y)) / ${kinds.length.toFixed(1)}); }`).replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = tR * position.x + vec3(0., position.y, 0.); vTn = tR * (uv.x - .5) * 2.4 + vec3(0., (uv.y - .45) * 1.9 + .15, 0.) + vec3(tD.x, 0., tD.y) * .65;'); };
  const m = airMat({ map: atlas, alphaTest: .4, alphaToCoverage: true, side: 2, emissive: '#1a2408', emissiveIntensity: .9 }, 'impostor');
  m.onBeforeCompile = q => { airLight(q); vert(q); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTn;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(normalize(vTn), 0.)).xyz);').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.rgb *= mix(.5, .72, smoothstep(-.4, .9, vTn.y));'); };
  const dm = new THREE.MeshDepthMaterial({ map: atlas, alphaTest: .4, depthPacking: THREE.RGBADepthPacking, side: 2 }); dm.onBeforeCompile = vert; dm.customProgramCacheKey = () => 'impdepth';
  const mesh = (geo, mt, n) => { const im = new THREE.InstancedMesh(geo, mt, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; statics.add(im); return im; };
  for (const [k, a] of Object.entries(all)) {
    const s = WOOD.sets[k] = { a, near: KIND[k].parts.map(p => mesh(p.geo, p.mat, a.length)), far: [] }, j = kinds.indexOf(k);
    if (j >= 0) { const g = new THREE.PlaneGeometry(IMP.w, IMP.h).translate(0, IMP.h / 2, 0); s.t = new THREE.InstancedBufferAttribute(new Float32Array(a.length * 2), 2); g.setAttribute('aT', s.t); const im = mesh(g, m, a.length); im.customDepthMaterial = dm; im.receiveShadow = false; s.far = [im]; s.j = j; } else s.far = KIND[k].lite.map(p => mesh(p.geo, p.mat, a.length));
  }
}
function treeStep() { // sorted again only after a few steps
  const p = cam.position, key = Math.round(p.x / 3) + ',' + Math.round(p.z / 3) + G.quality; if (WOOD.at === key) return; WOOD.at = key; const o = _o;
  for (const [k, s] of Object.entries(WOOD.sets)) { let n = 0, f = 0; const R = QL[G.quality].tree * (s.j === undefined ? .3 : 1); for (const [x, y, z, ry, sc] of s.a) { if (Math.abs(x - p.x) > 900) continue; const near = Math.hypot(x - p.x, z - p.z, (y + 6 - p.y) * .5) < R; o.position.set(x, y, z); o.scale.setScalar(sc); o.rotation.set(0, near || s.j === undefined ? ry : 0, 0); o.updateMatrix(); if (near) { for (const m of s.near) m.setMatrixAt(n, o.matrix); n++; } else { for (const m of s.far) m.setMatrixAt(f, o.matrix); if (s.t) s.t.setXY(f, ry, s.j); f++; } }
    for (const [L, c] of [[s.near, n], [s.far, f]]) for (const m of L) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; } if (s.t) s.t.needsUpdate = true; } _o.scale.setScalar(1);
}
