// lens: depth blur, motion blur from the camera's own travel, glow, melts, binocular mask, grade
import { THREE, W, H } from './lib.js';
const fv = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const T = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.scene.add(this.q);
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.t1 = T(); this.out = [T(), T()]; this.b = [0, 1].map(() => new THREE.WebGLRenderTarget(W / 4, H / 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    const M = (u, f) => new THREE.ShaderMaterial({ vertexShader: fv, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    const dep = `uniform sampler2D dt; uniform float zn,zf; float D(vec2 u){ float z=texture2D(dt,u).x*2.-1.; return 2.*zn*zf/(zf+zn-z*(zf-zn)); }`;
    this.dof = M({ t: { value: null }, dt: { value: null }, zn: { value: .1 }, zf: { value: 500 }, foc: { value: 4 }, ap: { value: 0 } }, `varying vec2 v; uniform sampler2D t; uniform float foc,ap; ${dep}
     float coc(float d){ return clamp(abs(1./foc-1./d)*ap,0.,34.); }
     void main(){ float d0=D(v), c0=coc(d0); vec3 s=texture2D(t,v).rgb; float w=1.; float a=0.;
      for(int i=1;i<=110;i++){ float r=sqrt(float(i)/110.)*34.; a+=2.39996; vec2 u=v+vec2(cos(a),sin(a))*r/vec2(${W}.,${H}.); float d=D(u), c=coc(d); if(d>d0) c=min(c,c0*1.6); float k=smoothstep(r-1.5,r+1.5,c); s+=mix(s/w,texture2D(t,u).rgb,k); w+=1.; }
      gl_FragColor=vec4(s/w,1.); }`);
    this.mb = M({ t: { value: null }, dt: { value: null }, zn: { value: .1 }, zf: { value: 500 }, inv: { value: new THREE.Matrix4() }, prev: { value: new THREE.Matrix4() }, k: { value: 1 } }, `varying vec2 v; uniform sampler2D t; uniform mat4 inv,prev; uniform float k; ${dep}
     void main(){ float z=texture2D(dt,v).x; vec4 w=inv*vec4(vec3(v,z)*2.-1.,1.); w/=w.w; vec4 p=prev*w; vec2 d=(v-(p.xy/p.w*.5+.5))*k; if(p.w<=0.) d=vec2(0.); float l=length(d); d*=min(1.,.09/max(l,1e-5)); vec3 s=vec3(0.); for(int i=0;i<16;i++) s+=texture2D(t,v+d*(float(i)/15.-.5)).rgb; gl_FragColor=vec4(s/16.,1.); }`);
    this.bright = M({ a: { value: null }, b: { value: null }, m: { value: 0 }, th: { value: 1 } }, `varying vec2 v; uniform sampler2D a,b; uniform float m,th; void main(){ vec3 c=vec3(0.); for(int x=0;x<2;x++) for(int y=0;y<2;y++){ vec2 u=v+(vec2(x,y)-.5)*2./vec2(${W}.,${H}.); c+=mix(texture2D(a,u).rgb,texture2D(b,u).rgb,m); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(min(c*smoothstep(th,th+.5,l),vec3(3.)),1.); }`);
    this.blur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-10;i<=10;i++){ float g=exp(-float(i*i)/36.); s+=texture2D(t,v+d*float(i)).rgb*g; w+=g; } gl_FragColor=vec4(s/w,1.); }`);
    this.fin = M({ a: { value: null }, b: { value: null }, g: { value: null }, m: { value: 0 }, bl: { value: .5 }, bino: { value: 9 }, binoK: { value: 1 },blk: { value: 0 }, sat: { value: 1.08 }, tint: { value: new THREE.Vector3(1, 1, 1) }, vig: { value: .25 } }, `varying vec2 v; uniform sampler2D a,b,g; uniform float m,bl,bino,binoK,blk,sat,vig; uniform vec3 tint;
     vec3 sh(vec3 x){ return mix(x,.72+.28*(1.-exp(-(x-.72)/.28)),step(.72,x)); }
     void main(){ vec3 c=mix(texture2D(a,v).rgb,texture2D(b,v).rgb,m)+texture2D(g,v).rgb*bl; c*=tint; float l=dot(c,vec3(.3,.59,.11)); c=max(mix(vec3(l),c,sat),0.); c=sh(c); vec2 p=v-vec2(.5,.52); c*=1.-vig*smoothstep(.25,.85,length(p*vec2(.95,1.)));
      // the binocular belongs to one of the two pictures, so it melts in together with it
      if(bino<8.){ vec2 q=(v-vec2(.5,.58))*vec2(1.,${(H / W).toFixed(4)}); float d=min(length(q-vec2(.185,0.)),length(q+vec2(.185,0.)))-bino; c=mix(c,vec3(.045,.02,.045),smoothstep(-.012,.006,d)*binoK); }
      c*=1.-blk; c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); float n=fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); gl_FragColor=vec4(c+(n-.5)/255.,1.); }`);
  }
  pass(m, target) { this.q.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  // one shot -> out[i]
  shot(i, scene, cam, prevVP, o) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam);
    const d = this.dof.uniforms; d.t.value = this.rt.texture; d.dt.value = this.rt.depthTexture; d.zn.value = cam.near; d.zf.value = cam.far; d.foc.value = o.focus; d.ap.value = o.ap; this.pass(this.dof, this.t1);
    const m = this.mb.uniforms; m.t.value = this.t1.texture; m.dt.value = this.rt.depthTexture; m.inv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); m.prev.value.copy(prevVP); m.k.value = o.mb ?? .7; this.pass(this.mb, this.out[i]);
  }
  // p: settings of the first picture, n: of the one melting in
  finish(mix, p, n = p) {
    const l = (k, d) => (p[k] ?? d) * (1 - mix) + (n[k] ?? d) * mix, o = { th: l('th', .95), bloom: l('bloom', .35), black: l('black', 0), sat: l('sat', 1.06), bino: Math.min(p.bino ?? 9, n.bino ?? 9) }; this.fin.uniforms.binoK.value = (p.bino ?? 9) < 8 && (n.bino ?? 9) < 8 ? 1 : (p.bino ?? 9) < 8 ? 1 - mix : mix;
    const B = this.bright.uniforms; B.a.value = this.out[0].texture; B.b.value = this.out[1].texture; B.m.value = mix; B.th.value = o.th ?? .95; this.pass(this.bright, this.b[0]);
    const u = this.blur.uniforms; for (const k of [1, 2.4]) { u.t.value = this.b[0].texture; u.d.value.set(k * 4 / W, 0); this.pass(this.blur, this.b[1]); u.t.value = this.b[1].texture; u.d.value.set(0, k * 4 / H); this.pass(this.blur, this.b[0]); }
    const f = this.fin.uniforms; f.a.value = this.out[0].texture; f.b.value = this.out[1].texture; f.g.value = this.b[0].texture; f.m.value = mix; f.bl.value = o.bloom ?? .35; f.bino.value = o.bino ?? 9; f.blk.value = o.black || 0; f.sat.value = o.sat ?? 1.08; f.tint.value.set(...(o.tint || [1, 1, 1])); f.vig.value = o.vig ?? .25;
    this.pass(this.fin, null);
  }
}
