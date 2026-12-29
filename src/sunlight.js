/* Sunlight and air: three shadow maps of growing size, haze that grows with distance, and sun shafts. Loaded before any material is made, because it changes shader parts that all materials share. */

/* ---------- shared shader parts ---------- */
{
  const C = THREE.ShaderChunk, L = C.lights_fragment_begin, a = L.indexOf('DirectionalLight directionalLight;'), b = L.indexOf('#pragma unroll_loop_end', a) + 23;
  // cascaded shadows: the lights 0, 1 and 2 are one sun with a small, a middle and a large shadow map. A point uses the smallest map that covers it, and the last tenth blends into the next one. It is lit only once
  C.lights_fragment_begin = (L.slice(0, a) + `
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	if ( receiveShadow && dot( geometryNormal, directLight.direction ) > -.2 ) {
		float csLeft = 1., csSun = 1., csK; vec2 csE; DirectionalLightShadow directionalLightShadow;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			csE = abs( vDirectionalShadowCoord[ i ].xy - .5 ) * 2.; csK = csLeft * ( 1. - smoothstep( .88, .98, max( csE.x, csE.y ) ) );
			if ( csK > .002 ) { directionalLightShadow = directionalLightShadows[ i ]; csSun += csK * ( getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) - 1. ); csLeft -= csK; }
		}
		#pragma unroll_loop_end
		directLight.color *= csSun;
	}
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
` + L.slice(b)).replace('getPointLightInfo( pointLight, geometryPosition, directLight );\n', 'if ( pointLight.color.r > 0. && distance( pointLight.position, geometryPosition ) < pointLight.distance ) { // a lamp that is off or out of reach costs nothing\n\t\tgetPointLightInfo( pointLight, geometryPosition, directLight );\n').replace(/(RE_Direct\([^;]*;\n)(\s*}\s*#pragma unroll_loop_end\s*#endif\s*#if \( NUM_SPOT)/, '$1\t\t}\n$2');
  C.logdepthbuf_pars_vertex = 'invariant gl_Position;\n' + C.logdepthbuf_pars_vertex; // see depthFirst()
  // softer edge of a shadow from nine reads in place of seventeen
  { const S = C.shadowmap_pars_fragment, a = S.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), z = S.indexOf('#endif', a) + 6; if (a < 0) throw Error('shadow shader changed'); C.shadowmap_pars_fragment = S.slice(0, a) + `
			vec2 su = shadowCoord.xy * shadowMapSize, sf = fract( su ), st = 1. / shadowMapSize, sb = ( floor( su ) + .5 ) * st; float z = shadowCoord.z;
			#define SQ( x, y ) texture2DCompare( shadowMap, sb + vec2( x, y ) * st, z )
			shadow = ( ( 1. - sf.y ) * ( ( 1. - sf.x ) * SQ( - 1., - 1. ) + SQ( 0., - 1. ) + sf.x * SQ( 1., - 1. ) ) + ( 1. - sf.x ) * SQ( - 1., 0. ) + SQ( 0., 0. ) + sf.x * SQ( 1., 0. ) + sf.y * ( ( 1. - sf.x ) * SQ( - 1., 1. ) + SQ( 0., 1. ) + sf.x * SQ( 1., 1. ) ) ) * .25;
			` + S.slice(z); }
  // aerial perspective: the haze is thicker near the ground, takes the red out first, and glows towards the sun
  C.fog_fragment = `
if ( any( isnan( gl_FragColor ) ) || any( isinf( gl_FragColor ) ) ) gl_FragColor = vec4( 0., 0., 0., 1. ); // one bad pixel would grow into a black square in the glow
#ifdef USE_FOG
	if ( vFogDepth > 9. ) { vec3 hz = fogColor; float air = pow( max( 0., fogDensity * vFogDepth ), 1.5 );
	#if ( defined( STANDARD ) || defined( LAMBERT ) ) && NUM_DIR_LIGHTS > 0
		vec3 hv = normalize( - vViewPosition ); float up = ( vec4( hv, 0. ) * viewMatrix ).y * vFogDepth / 70.; air *= exp( - max( 0., cameraPosition.y ) / 70. ) * ( abs( up ) > .01 ? ( 1. - exp( - up ) ) / up : 1. );
		float mu = max( 0., dot( hv, directionalLights[ 0 ].direction ) ); hz = hz * mix( .9, 1., mu ) + directionalLights[ 0 ].color * fogColor * ( .035 * mu * mu + .09 * pow( mu + 1e-4, 24. ) );
	#endif
	vec3 thru = exp( - air * vec3( .86, 1., 1.22 ) ); gl_FragColor.rgb = gl_FragColor.rgb * thru + hz * ( 1. - thru ) * gl_FragColor.a; }
#endif
`.replace(' * gl_FragColor.a', '');
}

/* leaves and grass: thousands of small cards one behind the other. They get the sun, its shadow and the colour of the sky, and none of the costly parts: no lamps, no reflections */
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct ) && ! defined( LAMBERT )');
const AIR = { up: { value: new THREE.Color() }, down: { value: new THREE.Color() } }, AIRS = { day: ['#a9c4e6', 2.6, '#8a8f62', 1.1], dusk: ['#b79a9f', 1.5, '#7a6650', .7], night: ['#5a6c94', .16, '#3a3c3a', .07] };
function setAir(k) { const [a, b, c, d] = AIRS[k]; AIR.up.value.set(a).multiplyScalar(b); AIR.down.value.set(c).multiplyScalar(d); }
function airMat(o, name) { const m = new THREE.MeshLambertMaterial(o); m.name = name; m.userData = { space: 'x', metres: 1 }; return MAT[name] = m; }
const airLight = q => { q.uniforms.airUp = AIR.up; q.uniforms.airDn = AIR.down; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 airUp, airDn;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance += mix(airDn, airUp, inverseTransformDirection(normal, viewMatrix).y * .5 + .5);'); };

/* ---------- the three shadow maps ---------- */
const CAS = (TOUCH ? [[15, 1024], [70, 1024]] : [[13, 2048], [42, 2048], [135, 2048]]).map(([half, px]) => ({ half, px, key: '' }));
function makeSun() {
  CAS.forEach((c, i) => { const l = c.l = new THREE.DirectionalLight('#fff', i ? 0 : 4), s = l.shadow, r = c.half + 110; l.castShadow = true; s.mapSize.setScalar(c.px); s.camera.near = 1; s.camera.far = 2 * r; s.camera.left = s.camera.bottom = -c.half; s.camera.right = s.camera.top = c.half; s.camera.updateProjectionMatrix(); c.r = r; const px = 2 * c.half / c.px; s.bias = -.0001 - px * .012; s.normalBias = .02 + px * 1.6; s.radius = i ? 1.4 : 2.2; s.autoUpdate = false; scene.add(l, l.target); });
  return CAS[0].l;
}
function placeSun() { // a map is drawn again only when you have moved far enough in it, or when something in it moved (G.shadow = null)
  const p = G.mode === 'title' ? V3(0, 0, 0) : cam.position, d = sun.userData.dir, sky = G.tod + d.x; if (G.sunKey !== sky) { G.sunKey = sky; for (const c of CAS) c.key = ''; } else if (G.shadow === null) for (const c of CAS) if (c.half < 60) c.key = ''; G.shadow = 1;
  const U = V3(d.z, 0, -d.x).normalize(), W = d.clone().cross(U); let n = 0;
  for (const c of CAS) { const st = c.half * .16, key = Math.round(p.x / st) + ',' + Math.round(p.y / 6) + ',' + Math.round(p.z / st); if (key === c.key || n && c.half > 60 && c.key) continue; c.key = key; n++;
    const t = V3(Math.round(p.x / st) * st, Math.max(0, p.y - 2), Math.round(p.z / st) * st), px = 2 * c.half / c.px, u = t.dot(U), w = t.dot(W); t.addScaledVector(U, Math.round(u / px) * px - u).addScaledVector(W, Math.round(w / px) * px - w); // whole pixels, or the edges swim
    c.l.target.position.copy(t); c.l.position.copy(t).addScaledVector(d, c.r); c.l.target.updateMatrixWorld(); c.l.updateMatrixWorld(); c.l.shadow.needsUpdate = true; }
  if (n) renderer.shadowMap.needsUpdate = true;
}

/* ---------- crepuscular rays: the bright sky round the sun, smeared away from it, so that every tree and roof in front of it cuts a shaft ---------- */
const RAYS = { on: { value: 0 }, map: { value: null } };
function makeRays(out, depth) {
  const rt = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), at = { value: new THREE.Vector2() }, asp = { value: 1 };
  const M = (body, u) => new THREE.ShaderMaterial({ uniforms: { at, asp, ...u }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform vec2 at; uniform float asp; uniform sampler2D t; float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } void main(){' + body + '}' });
  const m1 = M('vec2 s = (at - u) * .75 / 20.; float j = h12(gl_FragCoord.xy), a = 0., w = 1., n = 0.; for (int i = 0; i < 20; i++) { vec2 p = u + s * (float(i) + j); vec2 q = (p - at) * vec2(asp, 1.); float in01 = step(0., p.x) * step(p.x, 1.) * step(0., p.y) * step(p.y, 1.); a += w * in01 * step(.99999, texture2D(t, p).r) * exp(-dot(q, q) * 9.); n += w; w *= .955; } gl_FragColor = vec4(a / n);', { t: { value: depth } }), m2 = M('vec2 s = (at - u) * .1 / 8.; float a = 0.; for (int i = 0; i < 8; i++) a += texture2D(t, u + s * float(i)).r; gl_FragColor = vec4(a / 8.);', { t: { value: rt[0].texture } }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m1); q.frustumCulled = false; sc.add(q);
  RAYS.map.value = rt[1].texture; const f = out.material; f.uniforms.rays = RAYS.map; f.uniforms.raysOn = RAYS.on; f.uniforms.raysC = { value: new THREE.Color() };
  Object.assign(f.uniforms, { aoT: { value: null }, aoK: { value: 0 }, glT: { value: null }, glK: { value: 0 } }); f.fragmentShader = f.fragmentShader.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse, rays, aoT, glT; uniform float raysOn, aoK, glK; uniform vec3 raysC;').replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = vec4( texture2D( tDiffuse, vUv ).rgb, 1. ); if ( aoK > 0. ) gl_FragColor.rgb *= mix( 1., max( .45, texture2D( aoT, vUv ).r ), aoK ); if ( glK > 0. ) gl_FragColor.rgb += texture2D( glT, vUv ).rgb; if ( raysOn > 0. ) gl_FragColor.rgb += raysC * texture2D( rays, vUv ).r * raysOn;'); f.needsUpdate = true;
  const v = V3(0, 0, 0), f3 = V3(0, 0, 0);
  return { enabled: true, needsSwap: false, clear: false, renderToScreen: false, dispose() { }, setSize(w, h) { rt.forEach(r => r.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2))); asp.value = w / h; },
    render(r) {
      f.uniforms.aoT.value = gtao.pdRenderTarget.texture; f.uniforms.aoK.value = gtao.enabled ? gtao.blendIntensity : 0; f.uniforms.glT.value = bloom.renderTargetsHorizontal[0].texture; f.uniforms.glK.value = bloom.enabled ? 1 : 0;
      const d = sun.userData.dir, k = G.quality > 0 ? { day: .4, dusk: 1, night: 0 }[G.tod] * (G.rain ? 0 : 1) : 0, look = cam.getWorldDirection(f3).dot(d); RAYS.on.value = k * ss(.35, .75, look); if (RAYS.on.value <= .002) { RAYS.on.value = 0; return; }
      v.copy(cam.position).addScaledVector(d, 400).project(cam); at.value.set(v.x * .5 + .5, v.y * .5 + .5); f.uniforms.raysC.value.copy(sun.color).multiplyScalar(sun.intensity * .1); const auto = r.autoClear; r.autoClear = false; for (const [m, t] of [[m1, rt[0]], [m2, rt[1]]]) { q.material = m; r.setRenderTarget(t); r.render(sc, oc); } r.autoClear = auto;
    } };
}
