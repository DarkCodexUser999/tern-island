// CSMIA Simulator, LEVEL 2: seamless surface sets. For every material one height picture is drawn first, and its colour, slope,
// roughness and occlusion are all worked out from that same picture, so a crack or a joint sits in the same place in each of them.
const Surface = (() => {
  const T = THREE;
  // size: what one repeat covers, in metres. depth: metres between the lowest and the highest point. n: pixels along each side.
  // height() returns vec4(height 0..1, and three spare masks). own() says, from the height alone, where the material shows its own
  // colour: there colour() is real reflectance. Elsewhere .5 means exactly the paint colour of the object, more is lighter, less is
  // darker. rough() runs from 0, a mirror, to 1, chalk.
  const SETS = {
    // a brick is 21 x 6.5 cm with a 1 cm joint: 8 bricks across and 24 courses up
    brick: { size: [1.76, 1.8], n: 1024, depth: .011, shift: [3 / 8, 10 / 24],
      height: `vec2 g=uv*vec2(8.,24.);float row=floor(g.y);g.x+=.5*mod(row,2.);vec2 c=floor(g),f=fract(g);c.x=mod(c.x,8.);float id=h1(c+3.);
        float w=(fbm(uv,vec2(60.),3)-.5)*.006,dx=min(f.x,1.-f.x)*.22,dy=min(f.y,1.-f.y)*.075,d=min(dx,dy)+w;d=min(d,length(vec2(min(dx,.012),min(dy,.012)))-.004+w);
        float b=smoothstep(.0042,.0095,d),fine=fbm(uv,vec2(190.),3),pit=smoothstep(.70,.80,vn(uv*150.,vec2(150.))),chip=smoothstep(.62,.72,fbm(uv+.31,vec2(26.),2))*(1.-smoothstep(.01,.022,d));
        float face=.80+(id-.5)*.12+(fine-.5)*.16-pit*.16-chip*.22+dot(f-.5,vec2(h1(c+7.),h1(c+9.))-.5)*.14;return vec4(mix(.22+fine*.12,face,b),id,b*(1.-chip*.7),fine);`,
      own: 'smoothstep(.55,.35,h)', colour: `float burnt=step(.86,k.x);vec3 m=vec3(.30,.275,.235)*(.75+.5*k.z);vec3 b=vec3(.5)*(.62+k.x*.62)*(1.-burnt*.38)*mix(vec3(1.),vec3(1.06,.95,.90),h1(vec2(k.x,2.)))*(.82+.36*k.z);return mix(m,b,smoothstep(.35,.55,h));`, rough: '.86+.1*(1.-k.y)' },
    // cement render under old paint: hairline cracks, and flakes where the paint has come away
    plaster: { size: [3, 3], n: 1024, depth: .006, shift: [.37, .61],
      height: `vec2 w=uv+.085*vec2(fbm(uv,vec2(10.),6),fbm(uv+.5,vec2(10.),6));vec4 v=vor(w*vec2(4.),vec2(4.));float grain=fbm(uv,vec2(260.),2),und=fbm(uv,vec2(6.),4),tr=fbm(uv,vec2(34.,22.),3);
        float cr=(1.-smoothstep(.0005,.0055*(.4+und),v.y))*smoothstep(.62,.80,fbm(uv+.3,vec2(4.),3)),fl=smoothstep(.778,.794,fbm(uv+.7,vec2(7.),5)+grain*.05+.06*(fbm(uv+.1,vec2(2.),2)-.5));
        return vec4(.74+(und-.5)*.16+(tr-.5)*.10+(grain-.5)*.08-cr*.5-fl*.36,fl,cr,grain);`,
      own: 'smoothstep(.56,.48,h)', colour: 'vec3 p=vec3(.5)*(.90+.2*k.z)*(.80+.28*smoothstep(.55,.85,h));return mix(mix(p,vec3(.30,.275,.24)*(.8+.4*k.z),k.x),vec3(.07,.065,.06),k.y);', rough: '.84+.12*k.x-.05*k.z' },
    // six-metre concrete slabs: brushed finish, sealed joints at the edges of the picture, cracks, broken corners
    apron: { size: [6, 6], n: 2048, depth: .010, shift: null,
      height: `vec2 e=min(uv,1.-uv)*6.;float d=min(e.x,e.y),grain=fbm(uv,vec2(700.),2),brush=vn(uv*vec2(26.,1100.),vec2(26.,1100.)),und=fbm(uv,vec2(5.),4),pit=smoothstep(.80,.86,vn(uv*430.,vec2(430.)));
        vec2 w=uv+.07*vec2(fbm(uv,vec2(11.),6),fbm(uv+.5,vec2(11.),6));vec4 v=vor(w*vec2(3.),vec2(3.));float cr=(1.-smoothstep(.0004,.0021,v.y))*smoothstep(.56,.66,fbm(uv+.21,vec2(3.),3));
        float sp=smoothstep(.60,.68,fbm(uv+.4,vec2(38.),3))*(1.-smoothstep(.02,.075,d)),j=1.-smoothstep(.007,.011,d);
        return vec4(clamp(.82+(und-.5)*.1+(grain-.5)*.12+(brush-.5)*.05-pit*.22-cr*.5-sp*.28,0.,1.)*(1.-j)+.18*j,j,cr,und);`,
      own: '1.', colour: 'vec3 c=vec3(.315,.300,.275)*(.62+.42*h)*(.86+.28*k.z);return mix(mix(c,vec3(.09,.085,.08),k.y),vec3(.045,.045,.047),k.x);', rough: '.90-.12*k.x-.08*smoothstep(.6,.8,k.z)' },
    // paving stones, 40 cm square, sand in the joints
    pave: { size: [2, 2], n: 1024, depth: .009, shift: [2 / 5, 3 / 5],
      height: `vec2 g=uv*5.,c=floor(g),f=fract(g);float id=h1(c+11.),grain=fbm(uv,vec2(330.),2),pit=smoothstep(.76,.84,vn(uv*210.,vec2(210.))),w=(fbm(uv,vec2(48.),3)-.5)*.004;
        vec2 e=min(f,1.-f)*.4+w;float d=min(e.x,e.y),b=smoothstep(.002,.0085,d);float chip=smoothstep(.64,.70,fbm(uv+.6,vec2(20.),3))*(1.-smoothstep(.006,.030,length(max(.036-e,0.))>.0?min(e.x+e.y,.03):.03));
        vec2 w2=uv+.015*vec2(fbm(uv,vec2(12.),3),fbm(uv+.5,vec2(12.),3));float cr=(1.-smoothstep(.002,.010,vor(w2*4.,vec2(4.)).y))*step(.80,id);
        return vec4(mix(.16+grain*.12,.80+(id-.5)*.14+(grain-.5)*.12-pit*.2-chip*.3-cr*.35+dot(f-.5,vec2(h1(c+5.),h1(c+6.))-.5)*.12,b),id,b,grain);`,
      own: '1.', colour: 'vec3 s=mix(vec3(.33,.305,.270),vec3(.275,.262,.245),h1(vec2(k.x,4.)))*(.80+.34*k.x)*(.72+.42*h);return mix(vec3(.17,.145,.11)*(.7+.6*k.z),s,k.y);', rough: '.93-.13*k.y-.06*k.x' },
    // stones in tar. The highest stones are polished paler, cracks are filled with fresh tar
    asphalt: { size: [2, 2], n: 1024, depth: .007, shift: [.43, .29],
      height: `vec4 a=vor(uv*vec2(150.),vec2(150.)),b=vor(uv*vec2(290.)+.3,vec2(290.));float st=max(.95-a.x*1.25,(.72-b.x*1.1)),und=fbm(uv,vec2(5.),4);vec2 w=uv+.08*vec2(fbm(uv,vec2(9.),6),fbm(uv+.5,vec2(9.),6));
        float cr=(1.-smoothstep(.004,.016,vor(w*vec2(2.),vec2(2.)).y))*smoothstep(.54,.60,fbm(uv+.15,vec2(2.),3));return vec4(clamp(.24+st*.62+(und-.5)*.18,0.,1.)*(1.-cr*.75),a.z,cr,b.z);`,
      own: '1.', colour: 'float s=smoothstep(.35,.75,h);vec3 c=mix(vec3(.040),vec3(.066,.064,.061)*(.55+1.2*k.x),s);return mix(c,vec3(.022),k.y);', rough: '.95-.10*smoothstep(.5,.8,h)-.40*k.y' },
    // sprayed paint on steel: faint orange peel, fine scratches, chips down to primer
    paint: { size: [1.2, 1.2], n: 1024, depth: .0009, shift: [.41, .27],
      height: `float peel=fbm(uv,vec2(240.),2),dent=fbm(uv,vec2(5.),3),s=scratch(uv,7.,.0016)*.8+scratch(uv+.37,13.,.0011)*.5,ch=smoothstep(.798,.806,fbm(uv+.13,vec2(17.),4)+.09*(vn(uv*90.,vec2(90.))-.5)+.05*(fbm(uv,vec2(3.),2)-.5));return vec4(.84+(peel-.5)*.07+(dent-.5)*.12-min(s,1.)*.16-ch*.52,ch,min(s,1.),dent);`,
      own: 'smoothstep(.54,.48,h)', colour: 'return mix(vec3(.5)*(.94+.12*k.z)*(1.+k.y*.10),mix(vec3(.15,.062,.032),vec3(.20,.19,.18),step(.55,k.z)),k.x);', rough: '.44+.14*k.y+.40*k.x+.10*(k.z-.5)' },
    // bare rolled aluminium
    metal: { size: [.8, .8], n: 1024, depth: .0006, shift: [.33, .47],
      height: `float br=vn(uv*vec2(5.,420.),vec2(5.,420.))*.6+vn(uv*vec2(11.,512.),vec2(11.,512.))*.4,s=scratch(uv,6.,.0014)+scratch(uv+.5,12.,.0010)*.6,sm=fbm(uv,vec2(4.),4),d=fbm(uv,vec2(7.),2);return vec4(.7+(br-.5)*.10+(d-.5)*.25-min(s,1.)*.22,sm,min(s,1.),br);`,
      own: '0.', colour: 'return vec3(.5)*(.92+.16*k.x)*(1.-k.y*.12);', rough: '.24+.20*smoothstep(.45,.7,k.x)+.14*k.y+.06*k.z' },
    // aircraft skin: panels 1.25 x 0.9 m with a 4 mm gap, a row of flush rivets inside each edge, a few small hatches
    hull: { size: [2.5, 1.8], n: 2048, depth: .0022, shift: null,
      height: `vec2 g=uv*2.,c=floor(g),f=fract(g),S=vec2(1.25,.9),p=f*S,e=min(p,S-p);float d=min(e.x,e.y),id=h1(c+17.),gap=1.-smoothstep(.0016,.0030,d);
        vec2 r=vec2(e.x<e.y?e.x-.026:e.y-.026,mod(e.x<e.y?p.y:p.x,.025)-.0125);float in2=step(.02,min(e.x,e.y)),rv=(1.-smoothstep(.0024,.0040,length(r)))*in2;vec2 r2=vec2(e.x-.052,mod(p.y,.025)-.0125);rv=max(rv,(1.-smoothstep(.0024,.0040,length(r2)))*step(.03,e.y)*step(.5,h1(vec2(c.y,3.))));
        vec2 q=p-S*vec2(.30+.4*h1(c+4.),.5);float hb=max(abs(q.x)-.085,abs(q.y)-.055),ha=step(.62,id),hg=(1.-smoothstep(.0010,.0022,abs(length(max(vec2(abs(q.x)-.065,abs(q.y)-.035),0.))-.02)))*ha;
        float s=scratch(uv,9.,.0009)*.7+scratch(uv+.4,16.,.0007)*.5,wv=fbm(uv,vec2(7.,5.),3),gr=(exp(-d*34.)*.8+exp(-abs(d-.026)*60.)*.4+.8*ha*exp(-abs(hb)*50.))*smoothstep(.35,.75,fbm(uv+.2,vec2(16.,9.),4));
        return vec4(clamp(.78+(id-.5)*.10+(wv-.5)*.16-max(gap,hg)*.66-rv*.16-min(s,1.)*.05,0.,1.),max(gap,hg),gr,clamp(.5+(id-.5)*.6+min(s,1.)*.3,0.,1.));`,
      own: 'smoothstep(.36,.30,h)', colour: 'return mix(vec3(.5)*(.955+.09*k.z)*mix(vec3(1.),vec3(.58,.53,.47),min(k.y,1.)*.55),vec3(.030,.030,.032),k.x);', rough: '.27+.34*min(k.y,1.)+.45*k.x+.10*(k.z-.5)' },
    // glass is flat; what shows on it is dust, wiped smears and dried drops
    glass: { size: [1.6, 1.6], n: 1024, depth: .0002, shift: [.31, .57],
      height: `float sm=fbm(uv,vec2(5.,3.),4),wipe=vn(uv*vec2(36.,5.)+vec2(0.,1.)*fbm(uv,vec2(3.),3)*2.,vec2(36.,5.)),dr=smoothstep(.80,.90,vn(uv*140.,vec2(140.)))*smoothstep(.5,.7,fbm(uv+.4,vec2(6.),3)),wa=fbm(uv,vec2(3.),2);return vec4(.6+(wa-.5)*.5+dr*.2,sm*.6+wipe*.4,dr,sm);`,
      own: '0.', colour: 'return vec3(.5)*(1.+.5*smoothstep(.5,.8,k.x)+.4*k.y);', rough: '.045+.16*smoothstep(.48,.75,k.x)+.28*k.y' },
    // clay roof tiles, 8 across and 7 rows: hollow and round by turns, each row lapping over the next, moss in the hollows
    tile: { size: [2, 2.1], n: 1024, depth: .045, shift: [3 / 8, 4 / 7],
      height: `vec2 g=uv*vec2(8.,7.),c=floor(g),f=fract(g);float id=h1(c+23.),r=pow(max(sin(f.x*3.14159),.0),.6),lap=1.-f.y,grain=fbm(uv,vec2(180.),3);float edge=smoothstep(0.,.05,f.y)*.12;float mo=smoothstep(.56,.68,fbm(uv+.1,vec2(9.),4)+(1.-r)*.12);
        return vec4(clamp(.12+r*.52+lap*.18+edge+(id-.5)*.08+(grain-.5)*.08+mo*.05,0.,1.),id,mo,grain);`,
      own: '0.', colour: 'return vec3(.5)*(.60+.62*k.x)*(.72+.5*h)*(.85+.3*k.z)*mix(vec3(1.),vec3(.42,.62,.34),k.y*.85);', rough: '.84+.12*k.y' },
    // planks 12.5 cm wide
    wood: { size: [1, 1], n: 1024, depth: .0032, shift: [3 / 8, .37],
      height: `float x=uv.x*8.,c=floor(x),f=fract(x),id=h1(vec2(c,5.)),e=min(f,1.-f)*.125,y=uv.y+id;float gr=vn(vec2(uv.x*220.+fbm(vec2(uv.x,y),vec2(8.,3.),3)*7.,y*5.),vec2(1e4,5.)),fi=vn(vec2(uv.x*500.,y*16.),vec2(500.,16.)),gap=1.-smoothstep(.0015,.0035,e),kn=smoothstep(.76,.84,fbm(vec2(uv.x+id,y),vec2(16.,5.),2));
        return vec4(clamp(.74+(gr-.5)*.22+(fi-.5)*.12+(id-.5)*.1-gap*.62-kn*.12,0.,1.),id,max(gap,kn*.5),gr);`,
      own: '0.', colour: 'return vec3(.5)*(.66+.32*k.x+.32*k.z)*(1.-k.y*.75);', rough: '.58+.14*k.z+.2*k.y' },
    rubber: { size: [.6, .6], n: 512, depth: .0012, shift: [.31, .57],
      height: `float g=fbm(uv,vec2(120.),3),s=scratch(uv,6.,.002),d=fbm(uv,vec2(5.),4);return vec4(.7+(g-.5)*.3-s*.2,d,min(s,1.),g);`, own: '0.', colour: 'return vec3(.5)*(.8+.4*k.z)*(1.+k.y*.25)+.02*smoothstep(.5,.7,k.x);', rough: '.74+.16*smoothstep(.45,.7,k.x)' },
    // plain weave, one thread every 1.6 mm
    cloth: { size: [.4, .4], n: 1024, depth: .0009, shift: [.25, .5],
      height: `vec2 g=uv*256.,c=floor(g*.5),f=fract(g*.5)*2.-1.;float t=mod(c.x+c.y,2.),a=sqrt(max(1.-f.x*f.x,0.)),b=sqrt(max(1.-f.y*f.y,0.)),h=mix(a*.6+.4*b*b,b*.6+.4*a*a,t),wr=fbm(uv,vec2(4.),4),fz=vn(uv*400.,vec2(400.));return vec4(clamp(.25+h*.5+(wr-.5)*.25+(fz-.5)*.12,0.,1.),t,wr,fz);`,
      own: '0.', colour: 'return vec3(.5)*(.70+.5*h)*(.92+.16*k.y);', rough: '.90+.06*k.z' },
    // polished stone chips set in cement, ground flat
    terrazzo: { size: [1.2, 1.2], n: 1024, depth: .0003, shift: [.37, .61],
      height: `vec4 a=vor(uv*vec2(70.),vec2(70.)),b=vor(uv*vec2(150.)+.4,vec2(150.));float ca=smoothstep(.05,.09,a.y)*step(.35,a.z),cb=smoothstep(.06,.12,b.y)*step(.5,b.z)*(1.-ca),sm=fbm(uv,vec2(4.),4);return vec4(.7+.1*ca+.06*cb+(sm-.5)*.2,ca*a.w+cb*b.w,max(ca,cb),sm);`,
      own: '0.', colour: 'vec3 c=k.x>.78?vec3(1.10,.96,.82):k.x>.6?vec3(.66,.67,.69):k.x>.3?vec3(1.12,1.11,1.09):vec3(.92,.90,.87);return .5*mix(vec3(.97,.96,.94),c,k.y);', rough: '.17+.12*smoothstep(.45,.72,k.z)+.05*(1.-k.y)' }
  };
  const LIB = `precision highp float;varying vec2 uv0;
    float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float vn(vec2 p,vec2 per){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
    float fbm(vec2 p,vec2 per,int n){float s=0.,a=.5,t=0.;for(int i=0;i<6;i++){if(i>=n)break;s+=a*vn(p*per+float(i)*17.,per);t+=a;a*=.5;per*=2.;}return s/t;}
    // distance to the nearest cell centre, to the nearest cell border, and two numbers for that cell
    vec4 vor(vec2 p,vec2 per){vec2 n=floor(p),f=p-n,mg=vec2(0.),mr=vec2(0.);float md=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),q=mod(n+g,per),r=g+vec2(h1(q+1.3),h1(q+7.9))-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
      float me=9.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),q=mod(n+g,per),r=g+vec2(h1(q+1.3),h1(q+7.9))-f;if(dot(mr-r,mr-r)>1e-5)me=min(me,dot(.5*(mr+r),normalize(r-mr)));}vec2 q=mod(n+mg,per);return vec4(sqrt(md),me,h1(q+21.),h1(q+37.));}
    float scratch(vec2 p,float n,float w){vec2 g=p*n,c=floor(g),f=g-c;float o=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 e=vec2(i,j),q=mod(c+e,n);if(h1(q+51.)<.45)continue;float a=(h1(q+3.)-.5)*2.4+step(.7,h1(q+8.))*1.5,l=.25+.7*h1(q+5.);vec2 d=vec2(cos(a),sin(a))*l,r=f-e-vec2(h1(q+11.),h1(q+13.))+.5*d;float t=clamp(dot(r,d)/dot(d,d),0.,1.);o=max(o,(1.-smoothstep(w*n*.5,w*n,length(r-d*t+vec2(-d.y,d.x)*sin(t*3.1)*.06)))*(.35+.65*h1(q+15.))*sin(t*3.1416));}return o;}`;

  const sets = {}; let stain = null, ready = false;
  // the pictures exist from the start as empty ones, so materials can hold on to them; bake() draws them
  const hold = (n, type = T.UnsignedByteType) => { const r = new T.WebGLRenderTarget(n, n, { type, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }); r.texture.colorSpace = T.NoColorSpace; return r; };
  function bake(R) {
    if (ready) return; ready = true;
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), was = R.getRenderTarget(), tone = R.toneMapping, clear = R.autoClear; R.toneMapping = T.NoToneMapping; R.autoClear = true;
    const run = (code, target, uniforms = {}) => { quad.material = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position;in vec2 uv;out vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position,1.);}', fragmentShader: (LIB + code).replace('varying vec2 uv0', 'in vec2 uv0;out vec4 colour0').replace(/gl_FragColor/g, 'colour0').replace(/texture2D/g, 'texture') }); quad.frustumCulled = false; R.setRenderTarget(target); R.render(quad, cam); quad.material.dispose(); };
    const best = R.capabilities.getMaxAnisotropy(), keep = r => { const t = r.texture; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = best; return r; };
    for (const [name, s] of Object.entries(SETS)) {
      const h = hold(s.n, T.FloatType), a = keep(sets[name].a), b = keep(sets[name].b), u = { H: { value: h.texture } }; h.texture.minFilter = h.texture.magFilter = T.NearestFilter;
      const [w, d] = s.size.map(v => v.toFixed(4)), read = `uniform sampler2D H;vec4 at(vec2 p){return texture2D(H,fract(p));}`, px = (1 / s.n).toFixed(8);
      run(`vec4 H(vec2 uv){${s.height}}void main(){gl_FragColor=H(uv0);}`, h);
      // colour, and the height itself in the fourth channel
      run(`${read}vec3 C(float h,vec3 k){${s.colour}}void main(){vec4 v=at(uv0);gl_FragColor=vec4(sqrt(clamp(C(v.x,v.yzw),0.,1.)),v.x);}`, a, u);
      // slope across and up, roughness, and how much of the sky each point can see
      run(`${read}float Ro(float h,vec3 k){return ${s.rough};}void main(){vec4 v=at(uv0);vec2 z=vec2(${px},0.);vec2 g=vec2(at(uv0+z.xy).x-at(uv0-z.xy).x,at(uv0+z.yx).x-at(uv0-z.yx).x)*${s.depth.toFixed(5)}/(2.*${px}*vec2(${w},${d}));
        float o=0.;for(int i=0;i<40;i++){float t=float(i)*2.39996,r=sqrt((float(i)+.5)/40.)*${Math.max(3 * s.size[0] / s.n, s.depth * 2.2).toFixed(5)};vec2 q=vec2(cos(t),sin(t))*r;float up=(at(uv0+q/vec2(${w},${d})).x-v.x)*${s.depth.toFixed(5)}/r;o+=clamp(up/sqrt(1.+up*up),0.,1.);}
        vec3 n=normalize(vec3(-g,1.));gl_FragColor=vec4(n.xy*.5+.5,clamp(Ro(v.x,v.yzw),.02,1.),clamp(1.-o/40.*1.7,0.,1.));}`, b, u);
      h.dispose();
    }
    // broad soft stains, blotches, runs of water down a wall, and fine grain, shared by everything
    run(`void main(){vec2 u=uv0;float a=fbm(u,vec2(4.),6),r=fbm(u+.3,vec2(6.),6),s=fbm(u,vec2(90.,3.),4)*.65+fbm(u+.5,vec2(30.,2.),3)*.35,f=fbm(u,vec2(64.),4);gl_FragColor=vec4(smoothstep(.22,.78,a),smoothstep(.40,.72,r),smoothstep(.30,.72,s),f);}`, keep(stain));
    R.setRenderTarget(was); R.toneMapping = tone; R.autoClear = clear; quad.geometry.dispose();
  }
  for (const [name, s] of Object.entries(SETS)) sets[name] = { ...s, a: hold(s.n), b: hold(s.n) };
  stain = hold(1024);
  // the average colour of a set, read back from the graphics card, for checking it against real values
  function mean(R, name, own = false) { const s = sets[name], n = s.n, d = new Uint8Array(n * n * 4); R.readRenderTargetPixels(s.a, 0, 0, n, n, d); const o = [0, 0, 0]; let lo = 1, hi = 0; for (let i = 0; i < d.length; i += 4) { let l = 0; for (let k = 0; k < 3; k++) { const v = (d[i + k] / 255) ** 2; o[k] += v; l += v / 3; } if (l < lo) lo = l; if (l > hi) hi = l; } return { mean: o.map(v => +(v / (n * n)).toFixed(3)), lo: +lo.toFixed(3), hi: +hi.toFixed(3) }; }
  return { SETS, sets, stain, bake, mean, get ready() { return ready; } };
})();
