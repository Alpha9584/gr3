/* The windows of the village: behind every pane is a small room, worked out in the shader from the direction you look in (interior mapping). No geometry, no textures. */
const IW = { list: [], day: { value: 0 }, lit: { value: 0 } };
function buildWindows() {
  const p = [], n = [], u = [], w = [], ix = []; for (const [x, y, z, yaw, e, W, H, seed0, lit] of IW.list) { const c = Math.cos(yaw), s = Math.sin(yaw), nx = s * e, nz = c * e, tx = nz, tz = -nx, k = p.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x + tx * a * W / 2, y + b * H / 2, z + tz * a * W / 2); n.push(nx, 0, nz); u.push(a * W / 2, b * H / 2); w.push(W, H, seed0, lit); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix);
  const m = mat('iwin', 'x', { color: '#000', roughness: .06, metalness: 0 }); m.onBeforeCompile = q => {
    Object.assign(q.uniforms, { iDay: IW.day, iLit: IW.lit }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW; flat varying vec4 vW; varying vec2 vL; flat varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = aW; vL = uv; vNw = normal;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec4 vW; varying vec2 vL; flat varying vec3 vNw; uniform float iDay, iLit;').replace('#include <emissivemap_fragment>', `
      { vec3 T = vec3(vNw.z, 0., -vNw.x), V = normalize(vGiP - cameraPosition), d = vec3(dot(V, T), V.y, max(.02, -dot(V, vNw))); d.xy += vec2(1e-5); float s1 = vW.z, s2 = fract(s1 * 7.31), s3 = fract(s1 * 13.7), hw = vW.x * .5 + .5 + s2 * .9, lo = -vW.y * .5 - .9, hi = vW.y * .5 + .4, D = 2.8 + s3 * 1.8;
        float tx = ((d.x > 0. ? hw : -hw) - vL.x) / d.x, ty = ((d.y > 0. ? hi : lo) - vL.y) / d.y, tz = D / d.z, t = min(tx, min(ty, tz)); vec3 h = vec3(vL, 0.) + d * t;
        vec3 wall = mix(vec3(.62, .56, .46), s2 > .66 ? vec3(.42, .5, .5) : s2 > .33 ? vec3(.66, .62, .55) : vec3(.6, .42, .33), .7), c = wall;
        if (t == ty) c = d.y > 0. ? vec3(.75, .73, .69) : mix(vec3(.3, .19, .11), vec3(.2, .13, .08), step(.94, fract(h.x * 6.))); else if (t == tz) { // the far wall: a door, a picture and a cupboard or a sofa
          vec2 b = vec2(h.x - (s3 - .5) * hw, h.y - lo); if (abs(b.x + hw * .55) < .42 && b.y < 2.) c = vec3(.3, .2, .13); if (abs(b.x - .2) < .35 + s2 * .3 && abs(b.y - 1.5) < .28) c = mix(vec3(.12, .2, .3), vec3(.6, .35, .15), s1); if (b.x > -.3 && b.x < 1.5 && b.y < .5 + s1 * .45) c = mix(vec3(.17, .12, .09), vec3(.2, .27, .3), step(.5, s3)); }
        float near = exp(-h.z * .5), lamp = 1. / (.6 + dot(h - vec3(0., hi - .3, D * .5), h - vec3(0., hi - .3, D * .5)) * .35); vec3 L = c * (vec3(.75, .87, 1.) * iDay * near + vec3(1., .66, .34) * iLit * vW.w * lamp);
        float cu = vW.x * (.1 + .17 * s2); if (s3 > .3 && abs(vL.x) > vW.x * .5 - cu) L = mix(vec3(.72, .68, .6), vec3(.5, .34, .3), step(.6, s1)) * (.75 + .25 * sin(vL.x * 70.)) * (vec3(.8, .9, 1.) * iDay * .8 + vec3(1., .62, .3) * iLit * vW.w * .6); // curtains
        totalEmissiveRadiance += L * (1. - .9 * pow(max(0., 1. - d.z), 4.)); }
      #include <emissivemap_fragment>`);
  };
  const me = new THREE.Mesh(g, m); me.receiveShadow = true; statics.add(me); IW.list = null;
}
/* ---------- light through the water of the pool: bright lines that wander over the tiles, along the direction of the sun ---------- */
const CAUS = { sun: { value: V3(0, 1, 0) }, k: { value: 1 } };
function caustics(m) {
  m.onBeforeCompile = q => { Object.assign(q.uniforms, { cSun: CAUS.sun, cK: CAUS.k }); q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
    uniform vec3 cSun; uniform float cK;
    float caus(vec2 u, float t) { vec2 p = mod(u * 6.28319, 6.28319) - 250., i = p; float c = 1.; for (int n = 0; n < 4; n++) { float s = t * (1. - 3.5 / float(n + 1)); i = p + vec2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x)); c += 1. / length(vec2(p.x / (sin(i.x + s) / .005), p.y / (cos(i.y + s) / .005))); } c = 1.17 - pow(c / 4., 1.4); return pow(abs(c), 8.); }`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    if (vGiP.y < -.1 && abs(vGiP.x - 6.) < 14.) { float dep = -.1 - vGiP.y; vec2 cp = vGiP.xz + cSun.xz / max(.3, cSun.y) * dep; float c = caus(cp * .42, wT * .55) * .8 + caus(cp * .27 + .37, wT * .4) * .5; vec3 deep = exp(-dep * vec3(.55, .1, .07)); reflectedLight.directDiffuse *= (.72 + min(c, 2.5) * 1.7 * smoothstep(0., .25, dep) * cK) * deep; reflectedLight.indirectDiffuse *= (1. + min(c, 2.) * .3 * cK) * deep; }`); };
}
