// CSMIA Simulator: generated surface textures, physically based materials, sky, sea, grass and the final picture.
const Look = (() => {
  const T = THREE, N = 512;

  // ---------- tileable textures, generated once at start ----------
  let sd = 91; const rnd = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
  const layers = {};
  function layer(p, k = 0, q = p) {
    const id = p + '_' + k + '_' + q; if (layers[id]) return layers[id];
    const g = Float32Array.from({ length: p * q }, rnd), o = new Float32Array(N * N), s = p / N;
    for (let y = 0; y < N; y++) { const fy = y * q / N, j = fy | 0; let v = fy - j; v = v * v * (3 - 2 * v); const r0 = j * p, r1 = ((j + 1) % q) * p;
      for (let x = 0; x < N; x++) { const fx = x * s, i = fx | 0; let u = fx - i; u = u * u * (3 - 2 * u); const i1 = (i + 1) % p; const a = g[r0 + i], b = g[r0 + i1], c = g[r1 + i], d = g[r1 + i1]; o[y * N + x] = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; } }
    return layers[id] = o;
  }
  function blend(list) {
    const o = new Float32Array(N * N); for (const [p, w, k, q] of list) { const l = layer(p, k, q); for (let i = 0; i < o.length; i++) o[i] += l[i] * w; }
    let a = 1e9, b = -1e9; for (const v of o) { if (v < a) a = v; if (v > b) b = v; } for (let i = 0; i < o.length; i++) o[i] = (o[i] - a) / (b - a); return o;
  }
  const texture = (data, aniso = 8) => { const t = new T.DataTexture(data, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  // rgb holds a tint around 1 (stored halved), alpha holds height; nor holds the matching surface slope
  function surface(h, tint, bump) {
    const m = new Uint8Array(N * N * 4), n = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + (x + N) % N];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, o = i * 4, c = tint(h[i], i, x, y); m[o] = c[0] * 127; m[o + 1] = c[1] * 127; m[o + 2] = c[2] * 127; m[o + 3] = h[i] * 255;
      let a = (at(x - 1, y) - at(x + 1, y)) * bump, b = (at(x, y - 1) - at(x, y + 1)) * bump; const l = 1 / Math.hypot(a, b, 1); n[o] = (a * l * .5 + .5) * 255; n[o + 1] = (b * l * .5 + .5) * 255; n[o + 2] = (l * .5 + .5) * 255; n[o + 3] = 255;
    }
    return { map: texture(m), nor: texture(n) };
  }
  const grey = (a, b) => h => { const v = a + (b - a) * h; return [v, v, v]; };
  const speck = Float32Array.from({ length: N * N }, rnd);
  const soft = blend([[4, 1], [8, .7], [16, .5], [32, .3], [64, .2]]), broad = blend([[4, 1, 1], [8, .8, 1], [16, .5, 1]]);
  const tex = {};
  { const h = blend([[256, 1], [128, .8], [64, .3]]); for (let i = 0; i < h.length; i++) h[i] = h[i] * .75 + speck[i] * .25;
    tex.asphalt = surface(h, (v, i) => { const s = .62 + v * .72 + (speck[i] > .965 ? .5 : 0) + (soft[i] - .5) * .25; return [s, s, s * .985]; }, 2.6); }
  tex.concrete = surface(blend([[256, .5], [128, .5], [32, .4], [8, .5]]), (v, i) => { const s = .8 + v * .3 + (soft[i] - .5) * .25; return [s, s * .99, s * .96]; }, 1.1);
  tex.plaster = surface(blend([[256, .6], [128, .7], [64, .5], [16, .5]]), (v, i) => { const s = .87 + v * .16 + (soft[i] - .5) * .2; return [s, s, s]; }, 1.4);
  { const h = blend([[256, 1.1], [128, 1, 2], [64, .6], [16, .5]]); tex.grass = surface(h, (v, i) => { const s = .42 + v * 1.1; return [s * (.9 + broad[i] * .28), s, s * (.95 - broad[i] * .2)]; }, 5); }
  { const r = blend([[8, 1, 3], [16, .8, 3], [32, .6], [64, .45], [128, .3], [256, .2]]), h = r.map(v => 1 - Math.abs(v * 2 - 1)); tex.rock = surface(h, (v, i) => { const s = .5 + v * .75; return [s, s * .97, s * (.9 + soft[i] * .1)]; }, 6); }
  { const h = blend([[256, .8], [128, .5], [16, .5]]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = h[y * N + x] * .55 + .22 * (1 + Math.sin(y / N * Math.PI * 24 + soft[y * N + x] * 9)); tex.sand = surface(h, grey(.82, 1.14), 2.2); }
  { const h = new Float32Array(N * N), id = new Float32Array(N * N), ro = 16, co = 8; const shade = Array.from({ length: ro * co }, rnd);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = y / N * ro, j = r | 0, c = (x / N * co + (j % 2) * .5) % co, i = c | 0, u = c - i, v = r - j, e = Math.min(u * 2.2, (1 - u) * 2.2, v, 1 - v); h[y * N + x] = Math.min(1, e / .09) * (.8 + speck[y * N + x] * .2); id[y * N + x] = shade[j * co + i]; }
    tex.brick = surface(h, (v, i) => { const m = v < .5 ? 1 : 0, s = .72 + id[i] * .5 + (speck[i] - .5) * .16; return m ? [1.25, 1.35, 1.4] : [s, s * .96, s * .93]; }, 3); }
  { const h = new Float32Array(N * N), id = new Float32Array(N * N), shade = Array.from({ length: 64 }, rnd);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = x / N * 8, r = y / N * 8, u = c % 1, v = r % 1; h[y * N + x] = Math.sin(u * Math.PI) ** .7 * .65 + v * .35; id[y * N + x] = shade[(r | 0) * 8 + (c | 0)]; }
    tex.tile = surface(h, (v, i) => { const s = .5 + v * .55 + id[i] * .28 + (soft[i] - .5) * .3; return [s, s * .97, s * .93]; }, 7); }
  const strands = blend([[256, 1, 20, 7], [150, .9, 21, 5], [70, .7, 22, 4], [24, .5, 23, 3]]); tex.strands = surface(strands, grey(.55, 1.4), 2.4);
  { const h = new Float32Array(N * N), id = Array.from({ length: 8 }, rnd), off = id.map(v => v * N | 0); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = x / N * 8, i = c | 0, e = Math.min(c - i, 1 - c + i); h[y * N + x] = e < .035 ? 0 : .35 + .65 * strands[(y + off[i]) % N * N + x]; }
    tex.wood = surface(h, (v, i, x) => { const s = v ? .74 + v * .4 + (id[x / N * 8 | 0] - .5) * .2 : .34; return [s, s * .985, s * .95]; }, 1.6); }
  { const a = blend([[200, 1, 31], [120, .8, 32]]), b = blend([[140, 1, 33], [90, .6, 34]]); tex.terrazzo = surface(a, (v, i) => b[i] > .74 ? [1.12, .97, .8] : v > .7 ? [.6, .61, .63] : v < .27 ? [1.2, 1.2, 1.19] : [1, 1, 1], .3); }
  { const a = blend([[6, 1, 41, 9], [12, .8, 42, 18], [24, .5, 43, 30], [48, .25, 44]]), h = a.map(v => 1 - Math.abs(v * 2 - 1)); tex.crease = surface(h.map(v => v * v * .75 + .25 * v), grey(.8, 1.12), 7); }
  tex.cloth = surface(blend([[256, 1], [64, .3], [16, .7]]), grey(.82, 1.16), 1.2);
  const wave = surface(blend([[8, 1, 5], [16, .7, 5], [32, .5, 5], [64, .3, 5], [128, .16, 5]]), grey(1, 1), 9).nor;

  // ---------- materials ----------
  // Textures are laid on by position, so any shape gets correctly sized grain with no unwrapping.
  const uni = { bones: { value: null }, night: { value: 0 }, time: { value: 0 }, head: { value: new T.Vector3() }, aim: { value: new T.Vector3(0, 0, 1) }, beam: { value: 0 }, v1: { value: 0 } };
  // apron floodlights, street lamps and the headlights of the car in use, worked out per pixel after dark
  const LAMPS = `uniform vec3 uHead,uAim,uLow,uSun;uniform float uBeam,uGain;varying vec3 vG,vNG;
    float one(vec3 l,vec3 p,vec3 n,float k){vec3 d=l-p;float r2=dot(d,d)+.3;return k/r2*(max(dot(n,d)/sqrt(r2),0.)*.9+.1);}
    vec3 lamps(vec3 p,vec3 n){float a=0.;float m[7];m[0]=-370.;m[1]=-215.;m[2]=-128.;m[3]=0.;m[4]=130.;m[5]=215.;m[6]=325.;
      if(abs(p.z-150.)<190.)for(int i=0;i<7;i++)a+=one(vec3(m[i],18.6,187.),p,n,900.);
      float b=0.;if(p.z>300.&&p.z<700.&&abs(p.x)<350.){float x1=-295.4+120.*clamp(floor((p.x+295.4)/120.+.5),0.,5.),z1=390.+100.*clamp(floor((p.z-390.)/100.+.5),0.,2.);b+=one(vec3(x1,6.1,z1),p,n,85.);
        float x2=-240.+120.*clamp(floor((p.x+240.)/120.+.5),0.,4.),k=clamp(floor((p.z-340.)/100.+.5),0.,3.);b+=one(vec3(x2,6.1,340.+100.*k+(k<.5?-4.6:4.6)),p,n,85.);}
      vec3 d=p-uHead;float r=length(d)+.01,c=dot(d/r,uAim);float h=uBeam*smoothstep(.80,.97,c)*min(520./(r*r+30.),3.)*(max(dot(n,-d/r),0.)*.8+.2);
      return a*vec3(1.,.93,.80)+b*vec3(1.,.72,.42)+h*vec3(1.,.95,.86);}
    // the terminal: how much sky each spot sees, where sun gets past the roof, and the light inside
    float inArm(vec3 p){float x=abs(p.x);vec2 q=vec2(x-69.75,205.25-p.z),s=vec2(x-74.,p.z-219.5);float a=(q.x+q.y)*.7071,c=abs(q.x-q.y)*.7071,b=(s.x+s.y)*.7071,d=abs(s.x-s.y)*.7071;
      return max(step(0.,a)*step(a,46.3)*step(c,6.15),step(0.,s.x)*step(b,50.3)*step(d,6.15));}
    float band(float v,float h,float w){return 1.-smoothstep(h-w,h+w,abs(v));}
    float slat(float v,float k){float L=min(1.4*abs(k)/2.4+.05,1.),m=fract((v+min(1.4*k,0.))/2.4);return 1.-smoothstep(1.-L-.03,1.-L+.03,m)*step(m,.999);}
    float roofSun(vec3 p,float far){
      if(p.y>18.3||p.z<150.||p.z>330.||abs(p.x)>150.)return 1.;
      vec2 k=uSun.xz/max(uSun.y,.06);if(p.y<4.7){vec2 g=p.xz+k*(4.7-p.y);if(abs(g.x)<74.&&g.y>201.&&g.y<292.)return 0.;}
      if(far>60.&&p.y<9.6&&inArm(p)>.5&&inArm(vec3(p.xz+k*(9.7-p.y),0.).xzy)>.5)return 1.-smoothstep(60.,80.,far);
      vec2 h=p.xz+k*(18.3-p.y);float w=.05+(18.3-p.y)*.006/max(uSun.y,.15),c=band(h.x,77.,w)*band(h.y-246.,47.,w);if(c<=0.)return 1.;
      float s=max(band(h.x,2.,w)*band(h.y-246.,43.8,w)*slat(h.y-246.,k.y),band(min(abs(h.y-231.),abs(h.y-261.)),1.2,w)*band(h.x,74.,w)*slat(h.x,k.x));return 1.-c*(1.-s);}
    float shelter(vec3 p){if(p.z<160.||p.z>293.||abs(p.x)>118.||p.y>19.)return 1.;float x=abs(p.x);
      if(x<76.&&p.z>200.)return p.y<4.6?(p.z<269.?.10:mix(.12,.6,smoothstep(274.,293.,p.z))):p.z<269.?.42:mix(.42,.9,smoothstep(270.,293.,p.z));
      return p.y>4.6&&p.y<9.9&&inArm(p)>.5?.42:1.;}
    vec3 hall(vec3 p,vec3 n){
      if(p.z<160.||p.z>294.||abs(p.x)>118.||p.y>20.2)return vec3(0.);
      float x=abs(p.x),up=max(-n.y,0.);vec3 day=mix(vec3(dot(uLow,vec3(.35,.45,.2)))*vec3(1.04,1.,.94),uLow,.25)*uGain*(1.-uNight*.75),warm=vec3(1.,.91,.79)*(1.+uNight*1.1);
      if(x<77.&&p.z>199.){
        if(p.y<4.6){if(p.z>269.)return warm*(.07+.04*n.y+.05*up)+day*.12*smoothstep(274.,294.,p.z);
          float r=abs(fract(p.z/6.)-.5)*2.;float rx=abs(fract(p.x/5.)-.5)*2.;return warm*(.37+.10*n.y+.12*max(n.y,0.)*(1.-r)*(1.-.5*rx)+.14*up);}
        float s1=x/5.,s2=min(abs(p.z-231.),abs(p.z-261.))/5.,sl=(1./(1.+s1*s1)+1./(1.+s2*s2))*(.35+.65*max(n.y,0.));
        float nw=exp(-max(p.z-201.,0.)*.10)*max(.25-n.z*.75,0.),sw=exp(-abs(269.-p.z)*.10)*max(.25+n.z*.75,0.),in1=1.-smoothstep(268.5,269.5,p.z);
        return day*(.12+.19*sl*in1+.32*nw+.24*sw+.46*up+(1.-in1)*(.16+.16*max(n.y,0.)+.20*max(n.z,0.))*smoothstep(262.,290.,p.z+4.))+warm*(.12*in1+.03+.06*n.y*in1+.26*up);}
      return p.y>4.6&&p.y<9.9&&inArm(p)>.5?day*(.22+.10*n.y+.40*up)+warm*(.13+.05*n.y+.24*up):vec3(0.);}`;
  const BONES = `attribute vec4 aBone,aWeight,aWho;attribute vec3 aTint,aMorph,mA,mB,mC;attribute float aFat;uniform sampler2D uBones;
    mat4 boneAt(float i){int x=int(i+.5)*3,y=int(aWho.x+.5);vec4 a=texelFetch(uBones,ivec2(x,y),0),b=texelFetch(uBones,ivec2(x+1,y),0),c=texelFetch(uBones,ivec2(x+2,y),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
    mat4 bend(){if(aWeight.x<=0.)return mat4(1.);mat4 m=boneAt(aBone.x)*aWeight.x;if(aWeight.y>0.)m+=boneAt(aBone.y)*aWeight.y;if(aWeight.z>0.)m+=boneAt(aBone.z)*aWeight.z;if(aWeight.w>0.)m+=boneAt(aBone.w)*aWeight.w;return m;}`;
  const BENT = 'vec3 transformed=position;if(aWeight.x>0.)transformed=(bent*vec4(position+mA*aMorph.x+mB*aMorph.y+mC*aMorph.z+normal*aFat*aWho.y,1.)).xyz;';
  // trees, lamps and other repeated objects share this pass but have no bones, so they skip all of it
  function bendy(s, plain) {
    const only = (a, b) => `#ifdef USE_INSTANCING\n${b}\n#else\n${a}\n#endif\n`;
    s.uniforms.uBones = uni.bones; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + only(BONES, ''));
    if (!plain) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', only('mat4 bent=bend();vec3 objectNormal=normalize(mat3(bent)*normal);', '#include <beginnormal_vertex>'));
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', only((plain ? 'mat4 bent=bend();' : '') + BENT, '#include <begin_vertex>'));
  }
  const bentShadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); bentShadow.onBeforeCompile = s => bendy(s, true);
  const SHOW = { colour: 'gl_FragColor=vec4(diffuseColor.rgb,1.);', rough: 'gl_FragColor=vec4(vec3(roughnessFactor),1.);', metal: 'gl_FragColor=vec4(vec3(metalnessFactor),1.);', normal: 'gl_FragColor=vec4(normal*.5+.5,1.);', ao: 'gl_FragColor=vec4(vec3(aoT),1.);' }[Level.asked.get('show')] || '';
  // LEVEL 1: boxes close to the camera get rounded edges. Their texture coordinates run 0 to 1 over each face, so the slope of
  // those against position tells how far this pixel is from the edge in metres, and the light bends over the last bit of it.
  const ROUND = `
    #if LV>=1
    {vec3 px=dFdx(vG),py=dFdy(vG);vec2 ux=dFdx(vW),uy=dFdy(vW);float dt=ux.x*uy.y-ux.y*uy.x,nr=vE*(1.-smoothstep(14.,30.,length(vViewPosition)));
      if(nr>.01&&abs(dt)>1e-14){vec3 tu=(px*uy.y-py*ux.y)/dt,tv=(py*ux.x-px*uy.x)/dt;float lu=length(tu),lv=length(tv),r=min(.022,.22*min(lu,lv));
        float eu=1.-smoothstep(0.,r,(.5-abs(vW.x-.5))*lu),ev=1.-smoothstep(0.,r,(.5-abs(vW.y-.5))*lv);
        normal=normalize(normal+mat3(viewMatrix)*(tu/lu*sign(vW.x-.5)*eu+tv/lv*sign(vW.y-.5)*ev)*nr*.9);}}
    #endif
    `;
  function surf(o) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? .8, metalness: o.metal ?? 0, side: o.side ?? T.FrontSide, transparent: !!o.alpha, envMapIntensity: o.env ?? 1, ...(o.more || {}) });
    if (o.coat) { const p = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: o.rough, metalness: o.metal, clearcoat: 1, clearcoatRoughness: .04 }); return wire(p, o); }
    return wire(m, o);
  }
  // LEVEL 2: what a material does with its surface set. set: which one. nk: strength of the slope. tone: how far an object's own colour
  // tints a surface that has a colour of its own, and ref: the brightness that counts as neutral. shift: colour change from object to
  // object. dirt: mud splashed up from the ground. runs: marks left by water. rust: under edges, outdoors. wear: rubbed edges.
  // inner: below zero on faces the weather cannot reach.
  const f3 = v => v.toFixed(3);
  function real(o) {
    const p = o.pbr, S = Surface.SETS[p.set], extra = p.extra ?? (o.extra || '').replace(/texture2D\(sMap,/g, 'texture2D(uOld,');
    return `
      ${p.uv || ''}
      vec2 mt=suv,q0=mt*vec2(${(1 / S.size[0]).toFixed(5)},${(1 / S.size[1]).toFixed(5)});vec4 sm=texture2D(sMap,q0),sn=texture2D(sNor,q0),g1=texture2D(uStain,mt*.047+.13),g2=texture2D(uStain,mt*.0113+.31);
      ${S.shift ? `{float k2=smoothstep(.40,.60,texture2D(uStain,mt*.071).r);vec2 q2=q0+vec2(${S.shift.map(f3)});vec4 a2=texture2D(sMap,q2),b2=texture2D(sNor,q2);sm=mix(sm,a2,k2);sn=mix(sn,b2,k2);}` : ''}
      nm=vec3(sn.xy*2.-1.,0.)*${f3(p.nk ?? 1)};aoT=sn.a;rBase=sn.z+${f3(p.rough ?? 0)};
      vec3 vc=max(vColor.rgb,vec3(.004)),C=${p.flat ? `vec3(.5)*(.80+.30*sm.a)` : 'sm.rgb*sm.rgb'};float h=sm.a,own=${p.flat ? '0.' : S.own};
      float out1=step(.95,shelter(vG)),side=1.-smoothstep(.45,.8,an.y),up=max(vG.y,0.);${p.inner ? `out1*=step(0.,${p.inner});` : ''}float fine=g1.a,run=texture2D(uStain,vec2(mt.x*.11,mt.y*.021)).b;
      ${p.chips !== undefined ? `{float k3=${f3(p.chips)}*out1${p.set === 'paint' ? '*step(.45,hh(vec2(vOb*57.,2.)))' : ''},off=own*(1.-k3);own*=k3;C=mix(C,vec3(.5),1.-k3);nm*=(1.-off)*(.6+.4*k3);rBase-=off*.4;}` : ''}
      vec3 tone=mix(vec3(1.),vc/dot(vc,vec3(.3333)),.5)*pow(dot(vc,vec3(.3333))/${f3(p.ref ?? .3)},${f3(p.tone ?? .35)});
      diffuseColor.rgb*=mix(C*2.,C*${S.own === '1.' ? 'tone' : 'vec3(1.)'}/vc,own);
      diffuseColor.rgb*=1.+(g1.r-.5)*${f3(p.stain ?? .22)}+(g2.r-.5)*${f3((p.stain ?? .22) * .9)}-g2.g*${f3((p.stain ?? .22) * .7)};rBase+=(g1.g-.4)*${f3((p.stain ?? .22) * .3)};
      {float s1=(hh(vec2(vOb*91.,4.))-.5)*${f3(p.shift ?? .14)},s2=(hh(vec2(vOb*37.,9.))-.5)*${f3((p.shift ?? .14) * .5)};diffuseColor.rgb*=vec3(1.+s1+s2,1.+s1,1.+s1-s2);}
      float eT=9.,eB=9.,eM=9.;
      ${o.edge ? `{vec3 px=dFdx(vG),py=dFdy(vG);vec2 ux=dFdx(vW),uy=dFdy(vW);float dt=ux.x*uy.y-ux.y*uy.x;if(vE>.5&&abs(dt)>1e-14){vec3 tu=(px*uy.y-py*ux.y)/dt,tv=(py*ux.x-px*uy.x)/dt;float lu=length(tu),lv=length(tv);
        eM=min((.5-abs(vW.x-.5))*lu,(.5-abs(vW.y-.5))*lv);if(abs(tv.y)>.7*lv){float v=tv.y>0.?vW.y:1.-vW.y;eB=v*lv;eT=(1.-v)*lv;}}}` : ''}
      suv*=${(o.scale ?? .5).toFixed(4)};float macro=g1.r;
      ${extra}
      ${p.runs ? `{float w=side*out1*${f3(p.runs)}*smoothstep(.25,.95,run);diffuseColor.rgb*=1.-w*.55;}` : ''}
      ${p.wear ? `{float w=${f3(p.wear)}*(1.-smoothstep(.001,.004+.012*fine,eM))*smoothstep(.46,.60,texture2D(uStain,mt*.9).a)*(1.-smoothstep(12.,26.,length(vViewPosition)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.32,.30)/vc,w);rBase+=w*.25;}` : ''}
      ${p.rust ? `{float w=${f3(p.rust)}*out1*step(.42,hh(vec2(vOb*23.,6.)))*smoothstep(.42,.66,fine+.18*(run-.5))*clamp(exp(-eB*18.)*1.1+exp(-eT*26.)*.8+exp(-eT*1.7)*side*smoothstep(.62,.95,run)*.9,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.105,.034,.014),vec3(.22,.085,.030),fine)/vc,w);rBase+=w*.5;coatK*=1.-w;}` : ''}
      ${p.dirt ? `{float w=clamp(${f3(p.dirt)}*out1*(side*exp(-up*${f3(p.rise ?? 1.6)})*(.35+1.1*fine)+.12*g1.g),0.,.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.150,.118,.082)*(.75+.5*fine)/vc,w);rBase+=w*(.92-rBase);coatK*=1.-w;}` : ''}`;
  }
  // panels, wear and dirt that only an aircraft has, worked out in its own space: +z is the nose, y the height above the ground
  const HULL = `
    vec3 hn=normalize(vHn);float nearK=1.-smoothstep(7.,18.,length(vViewPosition)),cv=length(fwidth(hn))/max(length(fwidth(vH)),1e-4);
    float under=smoothstep(.25,-.70,hn.y),aft=texture2D(uStain,vec2(mt.y*.085,mt.x*.024)).b,aft2=texture2D(uStain,vec2(mt.y*.21,mt.x*.019+.4)).b;
    // soot, oil and tyre dust drag backwards along the belly and gather low down
    float low=clamp(under*(.20+.45*smoothstep(.25,.95,aft))+exp(-max(vH.y-uBody.x+uBody.y,0.)*2.2/uBody.y)*.35*fine,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.092,.076)*(.7+.6*fine)/vc,low*.55);rBase+=low*.30;coatK*=1.-low*.75;
    // thin streaks behind the panel gaps on the sides
    float st1=smoothstep(.72,.98,aft2)*(1.-abs(hn.z));diffuseColor.rgb*=1.-.16*st1;
    // the front edges of wings, tail and engine lips are bare metal, kept clean by the wind and pitted by grit
    float lead=step(.80,hn.z+(fine-.5)*.06)*step(.5,step(uBody.y*1.2,abs(vH.x))+step(uBody.x+uBody.y*1.45,vH.y));if(lead>.5){diffuseColor.rgb=vec3(.60,.61,.63)*(.9+.2*fine)/vc;mAdd=1.;rBase=.20+.25*smoothstep(.5,.75,texture2D(uStain,mt*1.7).a);coatK=0.;}
    // paint rubbed through to primer on sharp edges
    float ed=nearK*smoothstep(9.,22.,cv)*smoothstep(.50,.62,texture2D(uStain,mt*1.3).a)*(1.-lead);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.31,.27)/vc,ed*.8);rBase+=ed*.25;coatK*=1.-ed;`;
  // yc, r: how high the middle of the body is and how thick it is, in metres
  const BODY = [4.3, 2.15], hullPbr = (yc, r, cut = '') => ({ set: 'hull', nk: .9, stain: .07, shift: 0, env: 1, uv: `vec2 uB=vec2(${yc.toFixed(3)},${r.toFixed(3)});t1=vec3(0,0,1);{vec3 n0=normalize(vHn);float ax=abs(vH.x);${r > 2 ? 'uB.x+=vH.z<-4.?1.45*pow((-4.-vH.z)/16.,1.6):vH.z>9.5?-.6*pow((vH.z-9.5)/7.1,1.7):0.;' : ''}
      // round the body the panels follow its curve, on wings they run along the span, on the fin and the engines up the side
      if(ax<uB.y+.12&&vH.y<uB.x+uB.y+.35){vec2 r=vec2(ax,vH.y-uB.x);suv=vec2(vH.z,atan(r.x,-r.y)*uB.y);t2=normalize(vec3(-r.y*(vH.x<0.?-1.:1.),r.x,0.)+1e-5);}
      else if(abs(n0.x)>.62){suv=vH.zy;t2=vec3(0,1,0);}else{suv=vH.zx+.37;t2=vec3(1,0,0);}}`, extra: `const vec2 uBody=vec2(${yc.toFixed(3)},${r.toFixed(3)});` + cut + HULL }), inHull = { vert: 'varying vec3 vH,vHn;', vary: 'varying vec3 vH,vHn;', vend: 'vH=position;vHn=normal;' };
  const wired = [];
  // give a material the pictures and numbers of the LEVEL that is showing
  function finish(m, n) {
    const o = m.userData.o, p = o.pbr, real = n >= 2, S = p && Surface.sets[p.set]; m.defines.LV = n; m.needsUpdate = true; if (!p) return;
    o.mapU.value = real ? S.a.texture : o.tex.map; o.norU.value = real ? S.b.texture : o.tex.nor; m.metalness = real ? p.metal ?? 0 : o.metal ?? 0; m.envMapIntensity = real ? p.env ?? 1 : o.env ?? 1;
  }
  function wire(m, o) {
    m.userData.o = o; o.mapU = { value: o.tex.map }; o.norU = { value: o.tex.nor }; wired.push(m); m.defines = { ...m.defines }; finish(m, Math.min(Level.LEVEL, Level.TOP));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { sMap: o.mapU, sNor: o.norU, uOld: { value: o.tex.map }, uStain: { value: Surface.stain.texture }, uNight: uni.night, uTime: uni.time, uHead: uni.head, uAim: uni.aim, uBeam: uni.beam, uLow: U.low, uGain: U.gain, uSun: U.dir, ...(o.uniforms || {}) });
      if (o.skin) { bendy(s); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor*=aTint;vWho=aWho;'); }
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${o.skin ? 'varying vec4 vWho;' : 'attribute float seed;'}attribute vec2 wuv;varying vec3 vP,vN3;varying vec2 vW;varying float vSeed;varying vec3 vG,vNG;varying float vE,vOb;${o.vert || ''}`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>
          vec4 lp=vec4(transformed,1.);vec3 ln=objectNormal;
          #ifdef USE_INSTANCING
          lp=instanceMatrix*lp;ln=mat3(instanceMatrix)*ln;
          #endif
          vP=${o.skin ? 'position' : o.local ? 'transformed' : 'lp.xyz'};vN3=normalize(${o.skin ? 'normal' : o.local ? 'objectNormal' : 'ln'});vG=(modelMatrix*lp).xyz;vNG=normalize(mat3(modelMatrix)*ln);vW=wuv;vSeed=${o.skin ? 'aWho.x' : 'abs(seed)'};vE=${o.skin ? '0.' : 'step(seed,-1e-9)'};${o.vend || ''}
          #ifdef USE_INSTANCING
          vOb=fract(dot(instanceMatrix[3].xyz,vec3(.1371,.7313,.4197)));
          #else
          vOb=fract(vSeed*.618);
          #endif
          `);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D sMap,sNor,uOld,uStain;uniform float uNight,uTime;uniform mat3 normalMatrix;varying vec3 vP,vN3;varying vec2 vW;varying float vSeed,vE,vOb;${o.vary || ''}${o.skin ? 'varying vec4 vWho;' : ''}
        float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}${LAMPS}${o.head || ''}`)
        .replace('#include <map_fragment>', `
          vec3 an=abs(vN3),t1,t2;vec2 suv;float rAdd=0.,mAdd=0.,bumpK=1.;vec3 glowAdd=vec3(0.);
          if(an.y>=an.x&&an.y>=an.z){suv=vP.xz;t1=vec3(1,0,0);t2=vec3(0,0,1);}
          else if(an.x>an.z){suv=vP.zy;t1=vec3(0,0,1);t2=vec3(0,1,0);}
          else{suv=vP.xy;t1=vec3(1,0,0);t2=vec3(0,1,0);}
          ${o.uv || ''}
          float aoT=1.,rBase=0.,coatK=1.;
          #if LV>=2 && ${o.pbr ? 1 : 0}
          ${o.pbr ? 'vec3 nm;' + real(o) : ''}
          #else
          suv*=${(o.scale ?? .5).toFixed(4)};
          vec4 sm=texture2D(sMap,suv);float macro=texture2D(sMap,suv*.071+.37).a;
          diffuseColor.rgb*=mix(vec3(1.),sm.rgb*2.,${(o.tint ?? 1).toFixed(3)})*(1.+(macro-.5)*${(o.macro ?? .3).toFixed(3)});
          vec3 nm=texture2D(sNor,suv).xyz*2.-1.;
          ${o.extra || ''}
          #if LV>=2
          aoT=clamp(.62+.76*sm.a,0.,1.);
          #endif
          #endif`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          #if LV>=2
          diffuseColor.rgb=clamp(diffuseColor.rgb,vec3(.004),vec3(.8));
          #endif`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness+(.5-sm.a)*${(o.rv ?? .15).toFixed(3)}+rAdd,.03,1.);
          #if LV>=2 && ${o.pbr ? 1 : 0}
          roughnessFactor=clamp(rBase+rAdd,.04,1.);
          #endif`)
        .replace('#include <metalnessmap_fragment>', `float metalnessFactor=clamp(metalness+mAdd,0.,1.);
          #if LV>=2
          metalnessFactor=step(.5,metalness+mAdd);
          #endif`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          #if LV>=2 && defined(USE_CLEARCOAT)
          material.clearcoat*=coatK;
          #endif`)
        .replace('#include <normal_fragment_maps>', `
          #if LV>=2 && ${o.pbr ? 1 : 0}
          normal=normalize(normal+normalMatrix*(t1*nm.x+t2*nm.y)*bumpK);
          #else
          normal=normalize(normal+normalMatrix*(t1*nm.x+t2*nm.y)*${(o.bump ?? .6).toFixed(3)}*bumpK);
          #endif
          ${o.edge ? ROUND : ''}`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          float sh1=shelter(vG),rs1=roofSun(vG,length(vViewPosition));reflectedLight.directDiffuse*=rs1;reflectedLight.directSpecular*=rs1;reflectedLight.indirectDiffuse=mix(vec3(dot(reflectedLight.indirectDiffuse,vec3(.30,.55,.15))),reflectedLight.indirectDiffuse,.58)*sh1;reflectedLight.indirectSpecular*=mix(1.,sh1,.7);
          #if LV>=2
          reflectedLight.indirectDiffuse*=aoT;reflectedLight.indirectSpecular*=mix(1.,aoT,.8);reflectedLight.directDiffuse*=mix(1.,aoT,.35);
          #endif`)
        .replace('#include <emissivemap_fragment>', `
          #if LV>=2
          totalEmissiveRadiance+=glowAdd+diffuseColor.rgb*hall(vG,normalize(vNG))*aoT;
          #else
          totalEmissiveRadiance+=glowAdd+diffuseColor.rgb*hall(vG,normalize(vNG));
          #endif
          if(uNight>.01)totalEmissiveRadiance+=diffuseColor.rgb*lamps(vG,normalize(vNG))*uNight;`)
        // for checking: ?show=colour, rough, metal, normal or ao paints that one map instead of the lit surface
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${SHOW}`);
    };
    m.customProgramCacheKey = () => o.id; return m;
  }
  const mats = {
    solid: surf({ id: 'solid', pbr: { set: 'paint', nk: .8, stain: .12, chips: 1, runs: .12, rust: .8, wear: .7, dirt: .5 }, edge: true, tex: tex.plaster, scale: .6, rough: .62, bump: .22, tint: .6, macro: .16 }),
    wall: surf({ id: 'wall', pbr: { set: 'plaster', chips: 1, stain: .30, runs: .30, wear: .35, dirt: .85, rise: 1.3 }, edge: true, tex: tex.plaster, scale: .38, rough: .9, bump: .5, extra: `
      if(an.y<.5){float st=texture2D(sMap,vec2(suv.x*1.7,suv.y*.06)).a;diffuseColor.rgb*=1.-smoothstep(.5,.85,st)*.22;diffuseColor.rgb*=.68+.32*smoothstep(0.,2.2,vP.y+sm.a*.8);}` }),
    brick: surf({ id: 'brick', pbr: { set: 'brick', stain: .30, runs: .30, dirt: .6, shift: .16 }, edge: true, tex: tex.brick, scale: .55, rough: .92, bump: .8, macro: .4, extra: 'if(an.y<.5)diffuseColor.rgb*=.7+.3*smoothstep(0.,2.,vP.y);' }),
    tile: surf({ id: 'tile', pbr: { set: 'tile', stain: .30 }, tex: tex.tile, scale: .42, rough: .85, bump: .9, macro: .55, uv: 'if(an.x>an.z){suv=vec2(vP.z,-vP.x*sign(vN3.x)*1.12);t1=vec3(0,0,1);t2=vec3(-sign(vN3.x),0,0);}else{suv=vec2(vP.x,-vP.z*sign(vN3.z)*1.12);t1=vec3(1,0,0);t2=vec3(0,0,-sign(vN3.z));}' }),
    shell: surf({ id: 'shell', pbr: { set: 'paint', nk: .4, stain: .16, chips: 0, shift: 0 }, tex: tex.plaster, scale: .3, rough: .38, metal: .55, bump: .12, tint: .5, side: T.DoubleSide, extra: 'float sc=vW.y*30.,sw=fwidth(sc);float sf=abs(fract(sc)-.5);float seam=smoothstep(.44,.49,sf)*(1.-smoothstep(.12,.4,sw));diffuseColor.rgb*=1.-seam*.4;' }),
    ground: surf({ id: 'asphalt', pbr: { set: 'asphalt', ref: .048, tone: .30, stain: .30, shift: 0 }, tex: tex.asphalt, scale: .42, rough: .9, bump: .75, macro: .5, rv: .3, side: T.DoubleSide, extra: `
      float b1=texture2D(sMap,vP.xz*.011).a,b2=texture2D(sMap,vP.xz*.053+.2).a;diffuseColor.rgb*=.78+.5*b1;
      float ck=abs(texture2D(sMap,vP.xz*.019+texture2D(sMap,vP.xz*.11).a*.02).a-.5);diffuseColor.rgb*=1.-.45*(1.-smoothstep(.0,.006,ck))*step(.5,b2);
      if(abs(vP.z)<23.&&abs(vP.x)<470.){float s=texture2D(sMap,vec2(vP.x*.004,vP.z*.13)).a;float tz=smoothstep(130.,260.,abs(vP.x))*(1.-smoothstep(380.,440.,abs(vP.x)));float lane=exp(-pow((abs(vP.z)-3.6)/2.6,2.));float rb=tz*lane*smoothstep(.3,.7,s);diffuseColor.rgb*=1.-.62*rb;rAdd-=.22*rb;
        float jl=smoothstep(.485,.497,abs(fract(vP.z/7.6)-.5));diffuseColor.rgb*=1.-.3*jl;}
      rAdd-=smoothstep(.62,.8,b2)*.12;` }),
    slab: surf({ id: 'slab', pbr: { set: 'apron', ref: .30, tone: .40, stain: .30, shift: .05 }, tex: tex.concrete, scale: .3, rough: .88, bump: .4, macro: .35, side: T.DoubleSide, uniforms: { grid: { value: 6 } }, extra: `
      if(an.y>.5){vec2 q=vP.xz/6.;vec2 e=abs(fract(q)-.5)*6.;float w=max(.03,length(fwidth(vP.xz))*.7);float j=smoothstep(3.-w*1.6,3.-w*.4,max(e.x,e.y));diffuseColor.rgb*=(1.-j*.42*min(1.,.05/w*1.6))*(.9+.2*hh(floor(q)));
      float ol=texture2D(sMap,vP.xz*.021+.6).a;float o2=smoothstep(.66,.84,ol);diffuseColor.rgb*=1.-.35*o2;rAdd-=.25*o2;}` }),
    pave: surf({ id: 'pave', pbr: { set: 'pave', ref: .30, tone: .35, stain: .26, shift: 0, extra: 'if(an.y>.5)diffuseColor.rgb*=mix(1.,.90+.20*hh(floor(vP.xz/.4)),1.-smoothstep(.2,1.,length(fwidth(vP.xz/.4))));' }, tex: tex.concrete, scale: .5, rough: .9, bump: .5, macro: .3, extra: `
      if(an.y>.5){vec2 q=vP.xz/.6;vec2 e=abs(fract(q)-.5);float w=length(fwidth(q));float j=smoothstep(.46,.49,max(e.x,e.y))*(1.-smoothstep(.15,.6,w));diffuseColor.rgb*=(1.-.35*j)*mix(1.,.9+.2*hh(floor(q)),1.-smoothstep(.2,1.,w));}` }),
    paint: surf({ id: 'paint', pbr: { set: 'asphalt', flat: true, nk: .7, rough: -.28, stain: .20, shift: 0 }, tex: tex.asphalt, scale: .42, rough: .7, bump: .4, tint: .35, alpha: true, side: T.DoubleSide, extra: 'float wr=texture2D(sMap,vP.xz*.21).a*.6+sm.a*.5;diffuseColor.a*=smoothstep(.2,.42,wr)*.92;' }),
    // each pane draws its own frame, glazing bar, blind and room light
    window: surf({ id: 'window', pbr: { set: 'glass', env: 1.9, stain: 0, shift: .06 }, tex: tex.plaster, scale: .8, rough: .08, bump: .02, tint: .2, macro: 0, rv: 0, env: 1.25, extra: `
      vec2 w=vW;float fr=max(step(w.x,.07)+step(.93,w.x),step(w.y,.06)+step(.94,w.y));fr=max(fr,step(abs(w.x-.5),.022));fr=max(fr,step(abs(w.y-.68),.018));fr=min(fr,1.);
      float r1=hh(vec2(vSeed,1.3)),r2=hh(vec2(vSeed,7.7));float bl=step(1.-r1*.75,w.y)*step(.35,r2);
      vec3 gl=mix(vec3(.035,.05,.055),vec3(.34,.32,.28),bl*.75);diffuseColor.rgb=mix(gl,vec3(.62,.61,.57),fr);
      rAdd+=fr*.5+bl*.05;mAdd+=(1.-fr)*(1.-bl)*.35;bumpK=.6;
      float lit=step(.56,hh(vec2(vSeed,3.1)))*uNight*(1.-fr);glowAdd=mix(vec3(1.,.62,.3),vec3(1.,.8,.58),r2)*lit*(1.1+bl*.5)*(.6+.5*w.y);` }),
    curtain: surf({ id: 'curtain', pbr: { set: 'glass', env: 2.2, stain: 0, shift: 0 }, tex: tex.plaster, scale: .3, rough: .05, metal: .55, bump: .015, tint: .1, macro: 0, rv: 0, env: 1.3, extra: 'glowAdd=vec3(1.,.75,.45)*uNight*.8;' }),
    car: surf({ id: 'car', pbr: { set: 'paint', nk: .12, rough: -.12, stain: .04, chips: 0, shift: 0, dirt: .9, rise: 4.2 }, tex: tex.plaster, scale: .9, rough: .34, metal: .35, bump: .008, tint: .08, macro: .05, rv: .05, coat: true }),
    hull: surf({ id: 'hull', pbr: hullPbr(...BODY), ...inHull, tex: tex.plaster, scale: .5, rough: .3, metal: .15, bump: .02, tint: .22, macro: .1, rv: .1, coat: true, extra: 'vec2 pl=abs(fract(vec2(vP.z/1.25,(vP.y+abs(vP.x))/.9))-.5);float pn=max(smoothstep(.488,.497,pl.x),smoothstep(.488,.497,pl.y)*.6);diffuseColor.rgb*=1.-pn*.2*(1.-smoothstep(25.,90.,length(vViewPosition)));' }),
    hullSmall: surf({ id: 'hullSmall', pbr: hullPbr(1.9, .95), ...inHull, tex: tex.plaster, scale: .5, rough: .3, metal: .15, bump: .02, tint: .22, macro: .1, rv: .1, coat: true, extra: 'vec2 pl=abs(fract(vec2(vP.z/1.25,(vP.y+abs(vP.x))/.9))-.5);float pn=max(smoothstep(.488,.497,pl.x),smoothstep(.488,.497,pl.y)*.6);diffuseColor.rgb*=1.-pn*.2*(1.-smoothstep(25.,90.,length(vViewPosition)));' }),
    trim: surf({ id: 'trim', pbr: { set: 'rubber', stain: .10, shift: .05, dirt: .35, rise: 3 }, tex: tex.asphalt, scale: 2.5, rough: .72, bump: .12, tint: .3, macro: .1 }),
    chrome: surf({ id: 'chrome', pbr: { set: 'metal', metal: 1, nk: .5, rough: -.08, stain: .06, shift: 0 }, tex: tex.plaster, scale: 1, rough: .2, metal: 1, bump: .01, tint: .1, macro: 0, rv: .05 }),
    tint: surf({ id: 'tint', pbr: { set: 'glass', env: 2, stain: 0, shift: 0 }, tex: tex.plaster, scale: .5, rough: .05, metal: .3, bump: 0, tint: 0, macro: 0, rv: 0, env: 1.3, extra: 'glowAdd=vec3(1.,.72,.42)*uNight*.05;' }),
    lens: surf({ id: 'lens', tex: tex.plaster, scale: 3, rough: .1, bump: .1, tint: 0, macro: 0, extra: 'glowAdd=vColor.rgb*(.12+uNight*3.2);' }),
    cloth: surf({ id: 'cloth', pbr: { set: 'cloth', stain: .16 }, tex: tex.cloth, scale: 3.4, rough: .88, bump: .5, tint: .8, macro: .2 }),
    skin: surf({ id: 'skin', tex: tex.cloth, scale: 4, rough: .52, bump: .1, tint: .15, macro: .1 }),
    // the "local" ones are for shapes drawn many times over: people, luggage, wheels, seats
    fabric: surf({ id: 'fabric', pbr: { set: 'cloth', stain: .16 }, local: true, tex: tex.cloth, scale: 3.4, rough: .88, bump: .5, tint: .8, macro: .2 }),
    flesh: surf({ id: 'flesh', local: true, tex: tex.cloth, scale: 5, rough: .5, bump: .07, tint: .12, macro: .08, extra: 'glowAdd=vColor.rgb*vec3(.030,.010,.006)*(1.-uNight*.6);' }),
    hair: surf({ id: 'hair', local: true, tex: tex.strands, scale: 1, rough: .5, rv: .3, bump: .75, tint: 1, macro: 0, uv: 'suv=vec2(vW.x*1.5,vW.y*.35);' }),
    eye: surf({ id: 'eye', local: true, tex: tex.plaster, scale: 3, rough: .1, bump: 0, tint: 0, macro: 0, rv: 0 }),
    gear: surf({ id: 'gear', local: true, tex: tex.cloth, scale: 4, rough: .6, bump: .16, tint: .4, macro: .1 }),
    viz: surf({ id: 'viz', local: true, tex: tex.cloth, scale: 5, rough: .8, bump: .4, tint: .5, macro: .1, extra: 'glowAdd=vColor.rgb*(.10+uNight*.12);' }),
    glow: surf({ id: 'glow', local: true, tex: tex.plaster, scale: 3, rough: .3, bump: 0, tint: 0, macro: 0, extra: 'glowAdd=vColor.rgb*(.9+uNight*2.2);' }),
    luggage: surf({ id: 'luggage', pbr: { set: 'paint', nk: .5, stain: .12, chips: .6, dirt: .3 }, local: true, tex: tex.plaster, scale: 2, rough: .42, metal: .08, bump: .1, tint: .3, macro: .15 }),
    rubber: surf({ id: 'rubber', pbr: { set: 'rubber', stain: .10, shift: .05, dirt: .3, rise: 3 }, local: true, tex: tex.asphalt, scale: 2.5, rough: .72, bump: .12, tint: .3, macro: .1 }),
    alloy: surf({ id: 'alloy', pbr: { set: 'metal', metal: 1, nk: .5, rough: -.05, stain: .06, shift: 0 }, local: true, tex: tex.plaster, scale: 1, rough: .22, metal: 1, bump: .01, tint: .1, macro: 0, rv: .05 }),
    wood: surf({ id: 'wood', pbr: { set: 'wood', stain: .20, wear: .3 }, edge: true, tex: tex.wood, scale: 1, rough: .52, bump: .35, macro: .22 }),
    // conveyor rubber: ribs travel along the strip, whose second texture coordinate is in metres
    belt: surf({ id: 'belt', tex: tex.cloth, scale: 3, rough: .7, bump: .3, tint: .5, extra: 'float rb=abs(fract((vW.y-uTime*.5)*2.5)-.5);float rw=fwidth(vW.y*2.5);diffuseColor.rgb*=1.+1.6*smoothstep(.47-rw,.49,rb)*(1.-smoothstep(.2,.7,rw));' }),
    satin: surf({ id: 'satin', pbr: { set: 'metal', metal: 1, stain: .12, wear: 0, dirt: .4 }, edge: true, tex: tex.plaster, scale: 1, rough: .34, metal: .85, bump: .015, tint: .15, macro: .05, rv: .1 }),
    // ceiling coffers: the first spare number is how much a face glows, the second how that changes after dark
    coffer: surf({ id: 'coffer', tex: tex.plaster, scale: .5, rough: .6, bump: .05, tint: .2, macro: .05, extra: 'glowAdd=vColor.rgb*vW.x*max(0.,1.+uNight*vW.y);' }),
    // the same pattern painted on, for columns too far away to need real recesses
    cofferFar: surf({ id: 'cofferFar', tex: tex.plaster, scale: .5, rough: .6, bump: .05, tint: .2, macro: .05, extra: `
      vec2 e=abs(fract(vW+.5)-.5)*2.,fw=fwidth(vW)*2.;float w=max(fw.x,fw.y),m=max(e.x,e.y),op=mix(1.-smoothstep(.74-w,.74+w,m),.55,smoothstep(.5,1.4,w));
      diffuseColor.rgb*=1.-op*mix(.40,.30,smoothstep(.2,1.,w));glowAdd=vColor.rgb*op*(.05+uNight*.34);
      float ln=(1.-smoothstep(.15,.17+w,length(e)))*(1.-smoothstep(.18,.5,w)),li=hh(floor(vW+.5));glowAdd+=ln*(li<.2?vec3(.05,.55,.50):li<.4?vec3(.06,.22,.75):li<.6?vec3(.15,.60,.22):li<.8?vec3(.95,.60,.10):vec3(.70,.15,.50))*.8;` }),
    strip: new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.1, 2.1, 2.1) }),
    rock: surf({ id: 'rock', tex: tex.rock, scale: .35, rough: .95, bump: 1.1, macro: .4 }),
    glass: new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .3, roughness: .03, metalness: .1, envMapIntensity: 1.6, depthWrite: false, side: T.DoubleSide }),
    lamp: new T.MeshBasicMaterial({ vertexColors: true }),
    // architectural glass: nearly invisible face on, a mirror at a glancing angle
    pane: (() => { const m = new T.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .04, metalness: 0, envMapIntensity: 1.5, depthWrite: false, side: T.DoubleSide });
      m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float fz=pow(clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),4.);diffuseColor.a=.035+.62*fz;outgoingLight=reflectedLight.indirectSpecular*3.2+reflectedLight.directSpecular*2.+vec3(.02,.03,.03);\n#include <opaque_fragment>'); }; return m; })()
  };
  // the same finishes for people, whose shapes are bent by their bones
  const crease = { cMap: { value: tex.crease.map }, cNor: { value: tex.crease.nor } };
  mats.body = {
    fabric: surf({ id: 'bfabric', skin: true, tex: tex.cloth, scale: 5, rough: .9, bump: .75, tint: .7, macro: .12, uniforms: crease, head: 'uniform sampler2D cMap,cNor;', extra: `
      vec2 cu=(an.x>an.z?vP.zy:vP.xy)*vec2(1.5,1.1)+vSeed*.37;vec4 cr=texture2D(cMap,cu);float lea=step(.5,vWho.z);diffuseColor.rgb*=.93+.12*cr.a;nm=nm*(1.-lea*.7)*.55+(texture2D(cNor,cu).xyz*2.-1.)*vec3(1.,1.,0.)*(.17+lea*.2);
      rAdd-=lea*.42;float rim=pow(1.-clamp(abs(dot(normalize(vNG),normalize(cameraPosition-vG))),0.,1.),3.);glowAdd=diffuseColor.rgb*rim*.10*(1.-lea)*(1.-uNight*.8);` }),
    flesh: surf({ id: 'bflesh', skin: true, tex: tex.cloth, scale: 7, rough: .56, bump: .10, tint: .1, macro: .05, extra: 'float rm=pow(1.-clamp(abs(dot(normalize(vNG),normalize(cameraPosition-vG))),0.,1.),2.5);glowAdd=vColor.rgb*vec3(.045,.014,.008)*(.6+rm)*(1.-uNight*.75);' }),
    hair: surf({ id: 'bhair', skin: true, tex: tex.strands, scale: 1, rough: .66, rv: .3, bump: .7, tint: 1, macro: 0, side: T.DoubleSide, uv: 'suv=vec2(vW.x*6.,vW.y*.5);', extra: 'if(vW.y>.0&&sm.a<smoothstep(.70,1.02,vW.y)*.95)discard;diffuseColor.rgb*=.66+.5*sm.a;' }),
    eye: surf({ id: 'beye', skin: true, tex: tex.plaster, scale: 3, rough: .08, bump: 0, tint: 0, macro: 0, rv: 0 }),
    gear: surf({ id: 'bgear', skin: true, tex: tex.cloth, scale: 5, rough: .55, bump: .2, tint: .4, macro: .1 }),
    viz: surf({ id: 'bviz', skin: true, tex: tex.cloth, scale: 5, rough: .8, bump: .4, tint: .5, macro: .1, extra: 'glowAdd=vColor.rgb*(.10+uNight*.12);' }),
    glow: surf({ id: 'bglow', skin: true, tex: tex.plaster, scale: 3, rough: .3, bump: 0, tint: 0, macro: 0, extra: 'glowAdd=vColor.rgb*(.9+uNight*2.2);' })
  };
  Object.assign(mats.ground, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); Object.assign(mats.slab, { polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6 }); Object.assign(mats.paint, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -24, depthWrite: false });
  mats.land = surf({ id: 'land', tex: tex.grass, scale: .33, rough: .96, bump: .9, macro: 0, uniforms: { rMap: { value: tex.rock.map }, rNor: { value: tex.rock.nor }, dMap: { value: tex.sand.map }, dNor: { value: tex.sand.nor } }, head: 'uniform sampler2D rMap,rNor,dMap,dNor;', tint: 0, extra: `
    float far=length(vViewPosition);float g2=texture2D(sMap,vP.xz*.047).a,g3=texture2D(sMap,vP.xz*.0093+.4).a;
    vec3 gt=mix(sm.rgb*2.,vec3(1.),smoothstep(30.,240.,far)*.7);vec3 kg=gt*(.72+.56*g2)*(.75+.5*g3);
    float rw=smoothstep(.1,.28,1.-vN3.y+(g2-.5)*.12);float dw=smoothstep(895.,930.,length(vP.xz)+(g2-.5)*30.)*(1.-smoothstep(3.,6.,vP.y));
    vec2 ru=(an.y>.75?vP.xz:(an.x>an.z?vP.zy:vP.xy));vec4 rk=texture2D(rMap,ru*.09),rk2=texture2D(rMap,ru*.4);vec4 sd=texture2D(dMap,vP.xz*.24);
    vec3 k=mix(kg,rk.rgb*2.*(.6+.8*rk2.a),rw);k=mix(k,sd.rgb*2.*(.88+.24*g2),dw);diffuseColor.rgb*=k;
    nm=mix(nm,texture2D(rNor,ru*.09).xyz*2.-1.,rw);nm=mix(nm,texture2D(dNor,vP.xz*.24).xyz*2.-1.,dw);bumpK=1.-smoothstep(60.,400.,far)*.6+rw*.7;` });

  // LEVEL 1: whole buildings as single boxes. The windows are worked out per pixel from the size of the box, in the same bays and
  // storeys that the separate frames, sills and wall panels are placed by, so the simple version carries on where those stop.
  const BAY = 3.3, STOREY = 3.2, SKIN = .16;   // SKIN: how far the wall panels stand in front of the box
  const facade = (id, half, low, high, extra = '') => surf({ id, pbr: { set: 'plaster', stain: .30, runs: 0, dirt: .5, rise: 1.3, env: 1.3 }, tex: tex.plaster, scale: .38, rough: .9, bump: .4,
    vert: 'varying vec3 vL,vD,vF;varying float vR;', vary: 'varying vec3 vL,vD,vF;varying float vR;',
    vend: `
      #ifdef USE_INSTANCING
      vD=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vR=fract(dot(instanceMatrix[3].xz,vec2(.3713,.7297)));
      #else
      vD=vec3(1.);vR=0.;
      #endif
      vL=position*vD;vF=normal;`,
    extra: `
      if(abs(vF.y)<.5){
        float sx=step(.5,abs(vF.x)),W=mix(vD.x,vD.z,sx)+${(SKIN * 2).toFixed(2)},u=mix(vL.x,vL.z,sx),n=max(1.,floor(W/${BAY}+.5)),bw=W/n,c=(u/W+.5)*n,fl=floor(vL.y/${STOREY});
        vec2 q=vec2((fract(c)-.5)*bw,vL.y-fl*${STOREY}),cell=vec2(floor(c)+vF.x*17.+vF.z*31.,fl)+floor(vR*911.);float wu=fwidth(u)+1e-4,wv=fwidth(vL.y)+1e-4,hw=${half}*bw;
        float sill=${low},head=${high},win=smoothstep(-wu,wu,hw-abs(q.x))*smoothstep(-wv,wv,q.y-sill)*smoothstep(-wv,wv,head-q.y);
        float bar=max(1.-smoothstep(.03,.03+wu,abs(q.x)),1.-smoothstep(.03,.03+wu,abs(abs(q.x)-hw+.03)));bar=max(bar,1.-smoothstep(.03,.03+wv,abs(q.y-sill-.03)));bar=max(bar,1.-smoothstep(.03,.03+wv,abs(q.y-head+.42)));bar*=1.-smoothstep(.05,.3,max(wu,wv));
        float r1=hh(cell+.5),r2=hh(cell+7.7),r3=hh(cell+3.1);vec3 room=mix(vec3(.030,.040,.046),mix(vec3(.40,.34,.26),vec3(.26,.33,.36),r2),step(.45,r1)*step(abs(q.x)/hw,mix(.35,1.,r3))*.8);
        float st=texture2D(sMap,vec2(suv.x*1.7,suv.y*.06)).a;diffuseColor.rgb*=1.-smoothstep(.45,.85,st)*.30;diffuseColor.rgb*=.62+.38*smoothstep(0.,2.6,vL.y+sm.a*.8);diffuseColor.rgb*=1.-.28*smoothstep(-.6,.0,vL.y-vD.y);
        float band=1.-smoothstep(.05,.05+wv,min(q.y,${STOREY}-q.y));diffuseColor.rgb*=1.-band*.25;
        ${extra}
        vec3 paint=max(vColor.rgb,vec3(.02));diffuseColor.rgb=mix(diffuseColor.rgb,mix(room,vec3(.55,.54,.50),bar)/paint,win);
        rAdd-=win*(1.-bar)*.82;bumpK=1.-win;
        float lit=step(.52,r2)*uNight*win*(1.-bar);glowAdd=mix(vec3(1.,.62,.30),vec3(.80,.90,1.),step(.72,r3))*lit*(.55+.5*r1);
      }else if(vF.y>.5){float s2=texture2D(sMap,vP.xz*.05).a;diffuseColor.rgb=vec3(.30,.285,.26)*(.62+.6*s2)*(.8+.4*sm.a)/max(vColor.rgb,vec3(.02));}` });
  mats.home = facade('home', '.24', '.95', '2.35');
  mats.shop = facade('shop', '.24', '(fl<.5?.15:.95)', '(fl<.5?2.45:2.35)', `if(fl<.5){float sh=step(.4,hh(cell+9.));vec3 slat=mix(vec3(.10,.17,.20),vec3(.27,.27,.25),step(.5,r1));room=mix(vec3(.10,.075,.05),slat*(.8+.3*step(.5,fract(q.y*9.))),sh);hw=.42*bw;win=smoothstep(-wu,wu,hw-abs(q.x))*smoothstep(-wv,wv,q.y-.12)*smoothstep(-wv,wv,2.45-q.y);bar=0.;rAdd+=win*.8;r2*=1.-sh*.6;}`);
  mats.office = facade('office', '.485', '(fl<.5?.1:.62)', '3.12', 'room=mix(vec3(.022,.040,.050),vec3(.10,.12,.12),step(.7,r1)*.6);');
  // corrugated sheet: ridges every 7.5 cm run down the slope, and rust gathers along the lower edge
  mats.sheet = surf({ id: 'sheet', pbr: { set: 'paint', nk: .6, stain: .25, chips: 1, runs: .4, rust: 1, dirt: .3 }, tex: tex.plaster, scale: .4, rough: .62, bump: .25, side: T.DoubleSide, extra: `
    float cu=vW.x*vW.y*0.+((an.x>an.z)?vP.z:vP.x)*13.33,cw=fwidth(cu),rd=sin(cu*6.2832)*(1.-smoothstep(.25,.7,cw));diffuseColor.rgb*=1.+rd*.16;nm.x+=cos(cu*6.2832)*2.2*(1.-smoothstep(.2,.6,cw))*step(an.x,an.z+1e-3);
    float ru=smoothstep(.52,.78,texture2D(sMap,vP.xz*.16+vP.y*.1).a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.065,.03)/max(vColor.rgb,vec3(.05)),ru*.7);rAdd+=ru*.3;` });
  Level.watch(n => { n = Math.min(n, Level.TOP); const real = n >= 2;
    for (const m of wired) if (m.defines.LV !== n) finish(m, n);
    mats.glass.metalness = real ? 0 : .1; for (const t of Object.values(tex)) for (const k of ['map', 'nor']) { const a = real ? 16 : 8; if (t[k].anisotropy !== a) { t[k].anisotropy = a; t[k].needsUpdate = true; } } });

  // ---------- sky ----------
  const U = { top: { value: new T.Color() }, low: { value: new T.Color() }, glow: { value: new T.Color() }, dir: { value: new T.Vector3(0, 1, 0) }, night: uni.night, t: uni.time, gain: { value: 1 } };
  const SKY = `uniform vec3 top,low,glow,dir;uniform float night,t,gain;
    float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    vec3 atmos(vec3 v){float y=max(v.y,0.),s=max(dot(v,dir),0.);vec3 c=mix(low,top,1.-exp(-y*3.6));c=mix(c,low*1.08,exp(-y*16.)*.55);
      c+=glow*(pow(s,5.)*.10*(1.-y*.7)+pow(s,48.)*.22+pow(s,700.)*.9)*(1.-night*.85);return c*gain;}`;
  const skyMat = env => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;${SKY}
      void main(){vec3 v=normalize(d);vec3 c=atmos(v);float s=max(dot(v,dir),0.);
        ${env ? `if(v.y<0.)c=mix(low*.5,vec3(.10,.105,.075)*(glow*1.5+low)*(1.-night*.9),smoothstep(0.,-.12,v.y))*gain;` : `
        c+=night*vec3(.9,.95,1.)*pow(h2(floor(v.xz/(abs(v.y)+.3)*260.)),900.)*smoothstep(.04,.3,v.y)*1.5;
        c+=glow*smoothstep(.99990,.99996,s)*mix(60.,3.,night);`}
        if(v.y>.012){vec2 p=v.xz/(v.y+.09)*.85+vec2(t*.0035,t*.0012);float w=fb(p*.8+4.);float q=fb(p*2.1+w*1.3);
          float den=smoothstep(.53,.69,q*.70+w*.38);float q2=fb((p+dir.xz*.07)*2.1+w*1.3);float lit=clamp(.62+(q-q2)*3.4-den*.28,0.,1.);
          vec3 sh=mix(top,low,.62)*.62,lt=(glow*1.05+low*.35)*mix(1.,.16,night);vec3 cc=mix(sh,lt,lit)*gain;cc+=glow*pow(s,14.)*(1.-den)*.6*(1.-night);
          float ci=smoothstep(.5,.85,fb(p*vec2(.35,1.4)+9.))*.13;c=mix(c,lt*gain,ci*smoothstep(.03,.3,v.y));c=mix(c,cc,den*.94*smoothstep(.012,.15,v.y));}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  // polished granite: mirrors the ceiling, columns and windows, and catches the coloured glass overhead
  mats.hall = surf({ id: 'hall', pbr: { set: 'terrazzo', nk: .4, stain: .06, shift: 0, env: .3 }, tex: tex.terrazzo, scale: .55, rough: .3, rv: .05, bump: .015, macro: .1, env: .3, uniforms: { uV1: uni.v1, uGlow: U.glow }, head: `uniform float uV1;uniform vec3 uGlow;
    vec3 lens(vec2 h){float x=abs(h.x);if(x<2.||x>74.||h.y<202.2||h.y>289.8)return vec3(0.);
      float cx=x<26.?14.:x<50.?38.:62.,cz=h.y<231.?216.:h.y<261.?246.:276.;if(abs(h.y-cz)>13.8)return vec3(0.);
      vec2 d=vec2(h.x-sign(h.x)*cx,h.y-cz);float r=length(d);if(r<4.5)return vec3(0.);
      float p=atan(d.y,d.x)/.224399,q=(log(r/11.9)+uV1)/.291719,a=floor(p+q+.5),b=floor(p-q+.5),t=(a+b)*.112200,rc=11.9*exp((a-b)*.145860-uV1);
      float e=distance(d,rc*vec2(cos(t),sin(t)))/(rc*.1122),li=hh(vec2(a,b));
      return (li<.2?vec3(.05,.55,.50):li<.4?vec3(.06,.22,.75):li<.6?vec3(.15,.60,.22):li<.8?vec3(.95,.60,.10):vec3(.70,.15,.50))*(1.-smoothstep(.08,.20,e))*step(.42,hh(vec2(b,a)+3.));}
    vec3 roofPic(vec2 h,vec3 day,vec3 warm){float x=abs(h.x),z=min(abs(h.y-231.),abs(h.y-261.));float sk=max(1.-smoothstep(1.8,2.3,x),1.-smoothstep(1.,1.5,z));
      float cx=x<26.?14.:x<50.?38.:62.,cz=h.y<231.?216.:h.y<261.?246.:276.;vec2 d=vec2(x-cx,h.y-cz);float r=length(d);
      float p=atan(d.y,d.x)/.224399,q=log(max(r,1.)/11.9)/.291719;vec2 e=abs(fract(vec2(p+q,p-q)+.5)-.5)*2.;float w=.25+1.2/(1.+r*.3),op=1.-smoothstep(.74-w,.74+w,max(e.x,e.y));
      return mix((day*.62+warm*.26)*(1.-.35*op)*mix(.55,1.,smoothstep(1.,6.,r)),day*1.35,sk);}`, extra: `
    if(an.y>.5){vec2 q=vP.xz/1.2,e=abs(fract(q)-.5);float w=fwidth(q.x)+fwidth(q.y),j=smoothstep(.488-w*.6,.497,max(e.x,e.y))*(1.-smoothstep(.05,.4,w));diffuseColor.rgb*=(1.-.25*j)*(.955+.09*hh(floor(q)));
      float X=abs(vG.x);vec3 day=mix(vec3(dot(uLow,vec3(.35,.45,.2)))*vec3(1.04,1.,.94),uLow,.4)*uGain*(1.-uNight*.8),warm=vec3(1.,.91,.79)*(1.+uNight*1.1),rc;
      vec3 V=normalize(vG-cameraPosition),Q=vec3(V.x,max(-V.y,.004),V.z);Q.xz+=(texture2D(sMap,vP.xz*.05).a-.5)*.007;float F=.045+.60*pow(1.-clamp(Q.y,0.,1.),4.);
      if(vG.y>4.){
        float g=min(min(abs(X-14.),abs(X-38.)),min(abs(X-62.),min(abs(vG.z-216.),abs(vG.z-246.)))),gw=fwidth(vG.x)+fwidth(vG.z),bd=1.-smoothstep(.34-gw*.5,.34+gw*.5,g),br=(1.-smoothstep(.03,.03+gw,abs(g-.42)))*(1.-smoothstep(.03,.3,gw));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.30,.33,.37),bd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.27,.10),br*.8);mAdd=br*.7;
        float ty=(17.9-vG.y)/Q.y,tz=((Q.z>0.?268.8:201.2)-vG.z)/Q.z,tx=((Q.x>0.?74.:-74.)-vG.x)/Q.x,tw=min(tx,tz),tc=1e9,sd=0.;float QQ=dot(Q.xz,Q.xz);
        for(int i=0;i<12;i++){int c=i/2;vec2 o=vec2(float(c)*24.-62.+(c>2?4.:0.),i%2==0?216.:246.)-vG.xz;float ta=dot(o,Q.xz)/QQ;vec2 m=o-Q.xz*ta;float dd=dot(m,m);if(ta>0.&&dd<1.05&&ta<tc){tc=ta;sd=sqrt(dd);}}
        if(tc<min(ty,tw))rc=(day*.46+warm*.20)*mix(1.,.6,sd);
        else if(ty<tw)rc=roofPic(vG.xz+Q.xz*ty,day,warm);
        else {vec3 h=vG+Q*tw;float mu=smoothstep(.485,.495,abs(fract((tz<tx?h.x:h.z)/2.4)-.5));rc=mix(mix(vec3(.16,.16,.15)*(day+.08),day*.85,smoothstep(5.2,7.5,h.y)),vec3(.25),mu*.6);}
        vec2 up=vG.xz+uSun.xz/max(uSun.y,.06)*(18.2-vG.y);glowAdd=lens(up)*uGlow*.62*smoothstep(.12,.45,uSun.y)*(1.-uNight)*(1.-bd*.6);
      } else {
        float ty=(4.25-vG.y)/Q.y;vec2 h=vG.xz+Q.xz*ty,z=abs(fract(h/vec2(5.,6.))-.5)*vec2(5.,6.);float bl=.10+.02*ty;
        vec2 dc=h/vec2(2.5,3.);float di=abs(fract((dc.x+dc.y)*.5)-.5),dj=abs(fract((dc.x-dc.y)*.5)-.5);rc=warm*(vec3(.42+.10*smoothstep(.40,.47,max(di,dj)))+1.9*(1.-smoothstep(.9-bl,.9+bl,z.x))*(1.-smoothstep(.12,.16+bl*1.6,z.y)));
      }
      glowAdd+=rc*F*(1.-.5*j);}` });
  const sky = new T.Mesh(new T.SphereGeometry(7000, 40, 24), skyMat(false)); sky.renderOrder = -2; sky.frustumCulled = false;
  const envScene = new T.Scene(); envScene.add(new T.Mesh(new T.SphereGeometry(50, 32, 20), skyMat(true)));
  let pm, envRT, envHour = -9;
  function refreshEnv(R, scene, hour) { if (Math.abs(hour - envHour) < .12) return; envHour = hour; pm ||= new T.PMREMGenerator(R); const old = envRT; envRT = pm.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; if (old) old.dispose(); }

  // hour, zenith, horizon, sun colour, sun strength, sky brightness
  const DAY = [[0, '#070d1c', '#1a2840', '#a9c0ff', .85, .95], [5, '#0f1c38', '#4b4a5c', '#ff9a66', .1, .7], [6.4, '#33588f', '#e8a987', '#ff9f5e', 1.5, .9], [8, '#2a5da3', '#c9cdcb', '#ffd3a0', 3.6, 1], [11, '#1c50a2', '#b2cce4', '#fff5e8', 5, 1.12], [15.5, '#1f55a6', '#b9d0e2', '#fff0da', 4.9, 1.12], [17.6, '#2a5ba2', '#d9d2c4', '#ffd9a8', 4.1, 1.02], [18.6, '#34507f', '#eba878', '#ff9a55', 2.4, .92], [19.7, '#1d2c50', '#b0665a', '#ff6f45', .3, .75], [20.8, '#0a1226', '#25334f', '#a9c0ff', .7, .95], [24, '#070d1c', '#1a2840', '#a9c0ff', .85, .95]].map(d => [d[0], ...d.slice(1, 4).map(c => new T.Color(c)), d[4], d[5]]);
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
  const signs = [];
  function daylight(hour, sun, scene, R) {
    let i = 0; while (DAY[i + 1][0] < hour) i++; const a = DAY[i], b = DAY[i + 1], t = (hour - a[0]) / (b[0] - a[0]);
    U.top.value.lerpColors(a[1], b[1], t); U.low.value.lerpColors(a[2], b[2], t); U.glow.value.lerpColors(a[3], b[3], t); U.gain.value = lerp(a[5], b[5], t);
    sun.color.copy(U.glow.value); sun.intensity = lerp(a[4], b[4], t);
    const day = hour > 5.8 && hour < 19.9, ang = day ? (hour - 5.8) / 14.1 * Math.PI : ((hour + 4.1) % 24) / 9.9 * Math.PI; U.dir.value.set(Math.cos(ang) * .92, Math.max(day ? .035 : .3, Math.sin(ang) * .88), .4).normalize();
    const n = uni.night.value = 1 - smooth(5.3, 6.6, hour) * (1 - smooth(18.9, 20.1, hour));
    scene.fog.color.copy(U.low.value).multiplyScalar(U.gain.value * .97); mats.lamp.color.setScalar(lerp(.75, 4.5, n)); signs.forEach(m => m.emissiveIntensity = n * .85); refreshEnv(R, scene, hour); return U.dir.value;
  }

  // ---------- sea ----------
  const HGT = 'uniform sampler2D hMap;uniform vec2 hInfo;float hgt(vec2 p){vec2 q=(p+hInfo.y*.5)/hInfo.y*hInfo.x;if(q.x<0.||q.y<0.||q.x>=hInfo.x||q.y>=hInfo.x)return -16.;ivec2 i=ivec2(floor(q));vec2 f=fract(q);return mix(mix(texelFetch(hMap,i,0).r,texelFetch(hMap,i+ivec2(1,0),0).r,f.x),mix(texelFetch(hMap,i+ivec2(0,1),0).r,texelFetch(hMap,i+ivec2(1,1),0).r,f.x),f.y);}';
  function makeSea(level, hu) {
    const m = new T.Mesh(new T.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...U, ...hu, wMap: { value: wave }, fogD: { value: .00022 } },
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 w;uniform sampler2D wMap;uniform float fogD;${SKY}${HGT}
        void main(){vec3 v=cameraPosition-w;float D=length(v);v/=D;vec2 p=w.xz;
          vec2 a=(texture2D(wMap,p*.0061+vec2(t*.004,t*.0025)).xy-.5)*1.2+(texture2D(wMap,p*.023-vec2(t*.009,-t*.006)).xy-.5)*.9+(texture2D(wMap,p*.093+vec2(t*.021,t*.016)).xy-.5)*.55;
          a*=mix(.5,.2,smoothstep(60.,1600.,D));vec3 n=normalize(vec3(a.x,1.,a.y));
          float dep=max(-3.-hgt(p),0.);vec3 sunl=glow*(1.-night*.93)*gain*max(dir.y+.15,.12)+low*.25*gain;
          vec3 deep=vec3(.004,.030,.045),shal=vec3(.03,.20,.19),sand=vec3(.50,.42,.29);vec3 body=mix(shal,deep,1.-exp(-dep*.24));body=mix(sand,body,1.-exp(-dep*vec3(1.5,.85,.75)));body*=sunl*1.5;
          float F=.02+.98*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);r.y=abs(r.y)+.01;vec3 c=mix(body,atmos(normalize(r)),clamp(F,0.,.92));
          float sp=pow(max(dot(normalize(dir+v),n),0.),mix(420.,130.,smoothstep(50.,1500.,D)));c+=glow*sp*mix(9.,.7,night);
          float fn=texture2D(wMap,p*.05+t*.006).x+texture2D(wMap,p*.17-t*.01).y;float wv=sin(dep*3.4+t*.9+fn*3.);
          float fo=smoothstep(1.0,.05,dep)*smoothstep(.72,1.05,wv*.5+fn*.55)*.8+smoothstep(.28,.0,dep)*.7;c=mix(c,vec3(.85)*sunl*1.6,clamp(fo,0.,.88)*step(.001,dep+.001));
          c=mix(low*gain*.97,c,exp(-fogD*fogD*D*D));gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }` }));
    m.position.y = level; return m;
  }

  // ---------- grass that surrounds the camera ----------
  // Laid in tiles around the viewer; a tile is only drawn where the mask says grass grows and the camera is looking.
  function makeGrass(hu, mask, heightAt, size) {
    const CELL = 12, REACH = 36, blades = (n, fat) => { const P = [], H = [], X = [], I = []; for (let b = 0; b < n; b++) { const a = b / n * 6.28 + rnd(), ox = Math.cos(a * 2.3) * .24, oz = Math.sin(a * 1.7) * .24, dx = Math.cos(a) * .013 * fat, dz = Math.sin(a) * .013 * fat, h = .6 + rnd() * .5, lx = Math.cos(a + 1.5) * .16, lz = Math.sin(a + 1.5) * .16, at = P.length / 3;
        for (const p of [[ox - dx, 0, oz - dz], [ox + dx, 0, oz + dz], [ox + lx * .35 + dx * .7, h * .55, oz + lz * .35 + dz * .7], [ox + lx * .35 - dx * .7, h * .55, oz + lz * .35 - dz * .7], [ox + lx, h, oz + lz]]) { P.push(...p); H.push(p[1]); X.push(b * 9 / n * .17); } I.push(...[0, 1, 2, 0, 2, 3, 3, 2, 4].map(i => at + i)); }
      const g = new T.InstancedBufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('tip', new T.Float32BufferAttribute(H, 1)); g.setAttribute('bl', new T.Float32BufferAttribute(X, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(CELL / 2, 0, CELL / 2), 11); return g; };
    const full = 2500, off = new Float32Array(full * 4); for (let i = 0; i < off.length; i++) off[i] = rnd(); const share = new T.InstancedBufferAttribute(off, 4), near = blades(9, 1), far = blades(5, 1.7); for (const g of [near, far]) { g.setAttribute('off', share); g.instanceCount = full; }
    const maskU = { value: mask }, eye = { value: new T.Vector3() }, m = new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, hu, { eye, mask: maskU, uTime: uni.time, gMap: { value: tex.grass.map } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 off;attribute float tip,bl;uniform vec3 eye;uniform float uTime;uniform sampler2D mask,gMap;varying vec3 gC;${HGT}`)
        .replace('#include <begin_vertex>', `vec3 o3=modelMatrix[3].xyz;vec2 q=o3.xz+fract(off.xy+fract(sin(vec2(dot(o3.xz,vec2(.171,.313)),dot(o3.xz,vec2(.269,.183))))*437.58))*${CELL}.;float d=distance(q,eye.xz);float mk=texture2D(mask,(q+hInfo.y*.5)/hInfo.y).r;
          float k=mk*(1.-smoothstep(${(REACH * .68).toFixed(1)},${REACH.toFixed(1)},d));float hs=k*(.13+.30*off.z*off.z)*(.55+mk*.75);if(mk<.35)hs=0.;
          float an=off.w*6.28,cs=cos(an),sn=sin(an);vec3 transformed=vec3(position.x*cs-position.z*sn,0.,position.x*sn+position.z*cs)*(.7+k*.9)*step(.001,hs);
          float wd=sin(uTime*1.9+q.x*.21+q.y*.13)*.5+sin(uTime*3.7+q.x*.9)*.2;transformed.xz+=vec2(.10,.05)*wd*tip*tip;transformed.y=tip*hs;transformed+=vec3(q.x,hgt(q)-.015,q.y)-o3;
          float g3=texture2D(gMap,q*.0093+.4).a;gC=mix(vec3(.075,.135,.034),vec3(.185,.215,.075),off.z*.5+g3*.4)*(.55+.75*tip)*(.85+bl*.25);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 gC;').replace('#include <map_fragment>', 'diffuseColor.rgb=gC;').replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
    // which tiles have any grass at all
    const px = mask.image.width, im = mask.image.getContext('2d').getImageData(0, 0, px, px).data, wide = Math.ceil(size / CELL), grows = new Uint8Array(wide * wide), base = Math.floor(-size / 2 / CELL);
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) if (im[(y * px + x) * 4] > 88) { const i = Math.floor(((x + .5) / px - .5) * size / CELL) - base, j = Math.floor(((y + .5) / px - .5) * size / CELL) - base; if (i >= 0 && j >= 0 && i < wide && j < wide) grows[j * wide + i] = 1; }
    const all = new T.Group(), N1 = Math.ceil(REACH / CELL); for (let i = -N1; i <= N1; i++) for (let j = -N1; j <= N1; j++) { const t = new T.Mesh(near, m); t.receiveShadow = true; t.userData = { i, j }; all.add(t); }
    all.userData = { eye: eye.value, mask: maskU, thick(k) { near.instanceCount = far.instanceCount = Math.round(full * k); }, follow(cam) { eye.value.copy(cam.position); const ci = Math.floor(cam.position.x / CELL), cj = Math.floor(cam.position.z / CELL);
      for (const t of all.children) { const a = ci + t.userData.i, b = cj + t.userData.j, i = a - base, j = b - base, x = a * CELL, z = b * CELL, dx = Math.max(x - eye.value.x, 0, eye.value.x - x - CELL), dz = Math.max(z - eye.value.z, 0, eye.value.z - z - CELL), d = Math.hypot(dx, dz); t.visible = d < REACH && i >= 0 && j >= 0 && i < wide && j < wide && !!grows[j * wide + i]; if (!t.visible) continue; t.geometry = d < 11 ? near : far; if (t.position.x !== x || t.position.z !== z || !t.userData.set) { t.position.set(x, heightAt(x + CELL / 2, z + CELL / 2), z); t.userData.set = 1; } } } };
    return all;
  }

  // ---------- foliage cards ----------
  function leafTexture(kind) {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.lineCap = 'round';
    if (kind === 'pine') {
      const twig = (x, y, a, len, w) => { g.strokeStyle = '#4a3826'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; g.lineTo(ex, ey); g.stroke();
        for (let i = 0; i < len / 1.7; i++) { const t = rnd(), px = x + (ex - x) * t, py = y + (ey - y) * t, s = rnd() < .5 ? 1 : -1, na = a + s * (.55 + rnd() * .5), nl = 15 + rnd() * 17; g.strokeStyle = `hsl(${88 + rnd() * 34} ${28 + rnd() * 16}% ${24 + rnd() * 19}%)`; g.lineWidth = 1.7 + rnd(); g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); g.stroke(); } };
      twig(256, 508, -Math.PI / 2, 470, 7); for (let i = 0; i < 13; i++) { const y = 480 - i * 35, l = 215 * (1 - i / 15) + 20; twig(256, y, -Math.PI / 2 + .95, l, 4); twig(256, y - 12, -Math.PI / 2 - .95, l, 4); }
    } else if (kind === 'palm') {
      for (let y = 500; y > 6; y -= 4.6) for (const s of [-1, 1]) { const t = 1 - y / 512, l = 246 * Math.sin(Math.PI * (.10 + t * .86)) ** .55, a = .30 + t * .75 + rnd() * .08, ex = 256 + s * Math.cos(a) * l, ey = y - Math.sin(a) * l; g.fillStyle = `hsl(${77 + rnd() * 24} ${34 + rnd() * 15}% ${26 + rnd() * 16}%)`; const nx = Math.sin(a) * 4.2 * s, ny = Math.cos(a) * 4.2; g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo((256 + ex) / 2 + nx, (y + ey) / 2 + ny, ex, ey); g.quadraticCurveTo((256 + ex) / 2 - nx, (y + ey) / 2 - ny, 256, y - 3); g.fill(); }
      g.strokeStyle = '#8a8a4a'; g.lineWidth = 7; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 20); g.stroke();
    } else for (let i = 0; i < 620; i++) { const r = Math.sqrt(rnd()) * 225, a = rnd() * 6.28, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r * .9, s = 11 + rnd() * 13; g.save(); g.translate(x, y); g.rotate(rnd() * 6.28); g.fillStyle = `hsl(${74 + rnd() * 30} ${32 + rnd() * 18}% ${22 + i / 620 * 15 + rnd() * 10}%)`; g.beginPath(); g.ellipse(0, 0, s, s * .5, 0, 0, 7); g.fill(); g.strokeStyle = '#ffffff18'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore(); }
    // bleed colour under the cut-out edge so distant leaves do not go pale
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  // indoor plants take the terminal's light rather than the open sky's
  function foliage(kind, inside) {
    const m = new T.MeshStandardMaterial({ map: leafTexture(kind), alphaTest: .35, side: T.DoubleSide, roughness: .85, envMapIntensity: .8 });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
      if (!inside) return; Object.assign(s.uniforms, { uHead: uni.head, uAim: uni.aim, uBeam: uni.beam, uNight: uni.night, uLow: U.low, uGain: U.gain, uSun: U.dir });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG,vNG;').replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 lp=vec4(transformed,1.);vec3 ln=objectNormal;
        #ifdef USE_INSTANCING
        lp=instanceMatrix*lp;ln=mat3(instanceMatrix)*ln;
        #endif
        vG=(modelMatrix*lp).xyz;vNG=normalize(ln);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;' + LAMPS).replace('#include <aomap_fragment>', 'float sh1=shelter(vG),rs1=roofSun(vG,length(vViewPosition));reflectedLight.directDiffuse*=rs1;reflectedLight.directSpecular*=rs1;reflectedLight.indirectDiffuse*=sh1;reflectedLight.indirectSpecular*=sh1;')
        .replace('#include <emissivemap_fragment>', 'vec3 N1=normalize(vNG);totalEmissiveRadiance+=diffuseColor.rgb*(hall(vG,N1)*1.75+(uNight>.01?lamps(vG,N1)*uNight:vec3(0.)));'); }; m.customProgramCacheKey = () => 'leaf' + !!inside; return m;
  }
  function treeShape(kind) {
    const P = [], Nn = [], Uv = [], A = new T.Vector3(), quad = (o, dir, up, len, wid, c) => { const side = new T.Vector3().crossVectors(dir, up).normalize().multiplyScalar(wid / 2), e = o.clone().addScaledVector(dir, len), p = [o.clone().sub(side), o.clone().add(side), e.clone().add(side), e.clone().sub(side)], uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(p[i].x, p[i].y, p[i].z); A.copy(p[i]).sub(c).normalize(); Nn.push(A.x, A.y, A.z); Uv.push(...uv[i]); } };
    if (kind === 'pine') for (let k = 0; k < 15; k++) { const t = k / 14, y = 1.5 + t * 7.4, r = 2.7 * (1 - t) ** .85 + .35, n = Math.round(9 - t * 4); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k * 1.7 + rnd() * .4, dr = -.32 + t * .85 + (rnd() - .5) * .2, d = new T.Vector3(Math.cos(a) * Math.cos(dr), Math.sin(dr), Math.sin(a) * Math.cos(dr)); quad(new T.Vector3(0, y, 0), d, new T.Vector3(0, 1, 0), r * (.85 + rnd() * .3), r * .8, new T.Vector3(0, y - 1.1, 0)); if (i % 2) quad(new T.Vector3(0, y, 0), d, new T.Vector3(-Math.sin(a), .25, Math.cos(a)), r * .9, r * .6, new T.Vector3(0, y - 1.1, 0)); } }
    else if (kind === 'palm') for (let k = 0; k < 17; k++) {
      const a = k * 2.4, up = 1.25 - k / 16 * 1.55, len = 3.1 + rnd() * .5, n = 7, rib = [], out = new T.Vector3(Math.cos(a), 0, Math.sin(a)), side = new T.Vector3(-Math.sin(a), 0, Math.cos(a)); let p = new T.Vector3(.5, 6.25, 0), e = up;
      for (let i = 0; i <= n; i++) { rib.push([p.clone(), e]); p = p.clone().addScaledVector(out, Math.cos(e) * len / n).add(new T.Vector3(0, Math.sin(e) * len / n, 0)); e -= .24 + i * .035; }
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const w = .66, edge = ([q, e]) => q.clone().addScaledVector(side, s * w * .92).add(new T.Vector3(0, -w * .36, 0)), v = [rib[i][0], edge(rib[i]), edge(rib[i + 1]), rib[i + 1][0]], uv = [[.5, i / n], [.5 + s * .5, i / n], [.5 + s * .5, (i + 1) / n], [.5, (i + 1) / n]]; for (const j of [0, 1, 2, 0, 2, 3]) { P.push(v[j].x, v[j].y, v[j].z); A.set(-Math.cos(a) * Math.sin(rib[i][1]) * .5, 1, -Math.sin(a) * Math.sin(rib[i][1]) * .5).addScaledVector(side, s * .35).normalize(); Nn.push(A.x, A.y, A.z); Uv.push(...uv[j]); } } }
    // fewer, larger sprays for trees in the distance
    else if (kind === 'pineFar') for (let k = 0; k < 8; k++) { const t = k / 7, y = 1.6 + t * 7, r = 2.8 * (1 - t) ** .85 + .45, n = Math.round(6 - t * 3); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k * 1.7, dr = -.28 + t * .8; quad(new T.Vector3(0, y, 0), new T.Vector3(Math.cos(a) * Math.cos(dr), Math.sin(dr), Math.sin(a) * Math.cos(dr)), new T.Vector3(0, 1, 0), r, r * 1.25, new T.Vector3(0, y - 1.1, 0)); } }
    else for (let i = 0, far = kind === 'leafFar'; i < (far ? 30 : 84); i++) { const a = rnd() * 6.283, v = rnd() * 1.75 - .75, q = Math.sqrt(Math.max(0, 1 - v * v)), rr = .55 + rnd() * .45, c = new T.Vector3(Math.cos(a) * q * 2.5 * rr, 4.6 + v * 1.8 * rr, Math.sin(a) * q * 2.5 * rr), d = new T.Vector3(rnd() - .5, rnd() - .2, rnd() - .5).normalize(), s = (1.5 + rnd() * .7) * (far ? 1.6 : 1); quad(c.clone().addScaledVector(d, -s / 2), d, new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), s, s, new T.Vector3(0, 3.8, 0)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Uv, 2)); return g;
  }

  // ---------- final picture: ambient occlusion, bloom, film response ----------
  function picture(R, scene, cam, hide) {
    const w = innerWidth, h = innerHeight, comp = new T.EffectComposer(R, new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 }));
    comp.addPass(new T.RenderPass(scene, cam));
    const ao = Seed.borrow(5003, () => new T.GTAOPass(scene, cam, w, h)); ao.blendIntensity = .9; ao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 8, distanceFallOff: 1 });
    const draw = ao.render.bind(ao); ao.render = (...a) => { const on = hide.filter(o => o.visible); on.forEach(o => o.visible = false); draw(...a); on.forEach(o => o.visible = true); }; comp.addPass(ao); ao.normalMaterial.onBeforeCompile = s => bendy(s);
    const bloom = new T.UnrealBloomPass(new T.Vector2(w, h), .16, .55, 1.1); comp.addPass(bloom);
    // everything up to here is linear light in half floats; this last pass is the only place it becomes screen colour
    comp.addPass(new T.ShaderPass(new T.RawShaderMaterial({ uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: R.toneMappingExposure } },
      vertexShader: 'precision highp float;attribute vec3 position;attribute vec2 uv;varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `precision highp float;varying vec2 u;uniform sampler2D tDiffuse;
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        void main(){vec3 c=sRGBTransferOETF(vec4(ACESFilmicToneMapping(texture2D(tDiffuse,u).rgb),1.)).rgb;
          vec3 e=exp2(floor(log2(max(c,1e-4)))-10.);c=floor(c/e)*e;   // cut to half-float steps, so the grade starts from the same numbers it always has
          float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.06);c=mix(c,c*c*(3.-2.*c),.22);vec2 q=u-.5;c*=1.-dot(q,q)*.34;gl_FragColor=vec4(c,1.);}` })));
    return { comp, ao, bloom, hide, size(r) { comp.setPixelRatio(r); comp.setSize(innerWidth, innerHeight); } };
  }
  return { bentShadow, surf, tex, mats, signs, uni, U, BAY, STOREY, SKIN, BODY, hullPbr, inHull, wired, sky, daylight, makeSea, makeGrass, foliage, treeShape, picture };
})();
