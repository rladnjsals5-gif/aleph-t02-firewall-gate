import {bossMeshKit} from './boss-mesh.js';

// The beast carries its weight in the arms. The king's taller pelvis, crown and free-swinging chains give the two encounters different silhouettes.
export function createBossRig(T,group,king=false) {
  const {pivot,part,carved,horn,ridge,chain,material}=bossMeshKit(T);
  const rest=king?1.82:1.46;
  const body=pivot(group,0,rest,king?0:.06);
  const upper=pivot(body,0,king?.40:.34,0);
  const head=pivot(upper,0,king?.94:.65,king?.16:.41);
  const glow=new T.MeshBasicMaterial({color:0xfff3df,vertexColors:true,toneMapped:false});
  glow.userData.furnace=true;
  const eyes=material(0xffae45,.24,.42,0xff650a,1.0);
  const abdomen=carved(body,'chest',[0,-.22,0],[king?.56:.64,.59,king?.37:.42]);
  abdomen.rotation.x=.08;
  carved(body,'shoulder',[0,-.49,-.04],[king?.54:.64,.30,.42]);
  carved(upper,'chest',[0,.05,-.17],[king?1.00:.90,.68,king?.48:.52]);
  const ribs=[],cages=[],vents=[],chains=[],spines=[],arms=[],legs=[];
  // The core sits in a deep socket. Its two chest plates part only during an actual core exposure.
  const socket=pivot(upper,0,.055,.39);
  part(socket,'plate','char',[0,0,.015],[king?.355:.385,king?.46:.397,.175]);
  const core=part(socket,'furnace',glow,[0,0,.12],[.25,.34,.124]);
  const heart=part(socket,'plate','lava',[-.026,.023,.225],[.032,.097,.027],[-.08,0,.17]);
  core.name='FurnaceCore';heart.name='ExposedEmber';
  for(const side of [-1,1]) {
    const chest=pivot(upper,side*.42,.14,.285);
    carved(chest,'chest',[side*.012,.048,0],[king?.49:.45,king?.40:.34,.34],[.15,-side*.20,-side*.39]);
    carved(chest,'shard',[-side*.19,-.19,.13],[.13,.31,.14],[.13,-side*.15,-side*.30]);
    ribs.push({pivot:chest,side});
    const cage=pivot(socket,side*.245,0,.13);
    for(let j=0;j<3;j++){
      const y=.23-j*.19,offset=j===1?.045:0, thickness=.039+(j===1?.010:0);
      const root=[side*.035,y,-.027], bend=[-side*(.035+offset),y-.034,.076];
      const tip=[-side*(.118+offset),y-(king?.155:.101),.095+(j===1?.028:0)];
      ridge(cage,root,bend,thickness,'iron');ridge(cage,bend,tip,thickness*.91,'char','spike');
    }
    cages.push({cage,side});
    // Ember-bright gaps alternate with diagonal overlapping ribs.
    for(let j=0;j<3;j++){
      carved(body,'shard',[side*(.31-j*.048),.01-j*.17,.31+j*.018],[.26-j*.034,.15,.117],
        [.04,side*(.34-j*.04),-side*(.69-j*.07)]);
    }
    const vent=pivot(upper,side*.80,-.17,-.13);
    const cover=pivot(vent,0,.08,0);
    carved(cover,'shoulder',[0,-.015,0],[.25,.29,.33],[0,0,side*.22]);
    const slats=pivot(vent,side*.175,0,-.025);
    slats.name=side<0?'LeftVent':'RightVent';
    for(const z of [-.13,0,.13]){
      part(slats,'box','frost',[0,0,z],[.08,.20,.068],[side*.24,0,0]);
    }
    vents.push({cover,slats,side});

    for(let i=0;i<(king?3:2);i++){
      const root=[side*(.32+i*.215),.53-i*.035,-.31];
      const tip=[side*(.38+i*.29),.96-i*.075,-.55-i*.030];
      ridge(upper,root,tip,.111-i*.011,'iron','spike');
      ridge(upper,root,[root[0]+side*.045,root[1]+.18,root[2]-.06],.055,'cinder');
    }
  }
  // A projecting beak, cheek shields, brows and separate eye slits keep the face readable between the horns.
  carved(head,'skull',[0,.015,-.015],[king?.41:.47,king?.40:.35,.34],[.10,0,0]);
  const jaw=pivot(head,0,-.165,.14);
  carved(jaw,'shard',[0,-.04,.175],[king?.18:.274,king?.246:.176,.172],[-.13,0,0]);
  const mouth=part(jaw,'plate','char',[0,.043,.275],[king?.19:.247,.084,.094],[-.20,0,0]);
  for(const side of [-1,1]){
    // Separate sockets, recessed amber irises and the long cheek ridges cast a shadow over each eye.
    const x=side*(king?.165:.192);
    part(head,'plate','char',[x,.021,.306],[king?.144:.165,.082,.084],[.07,side*.13,side*.26]);
    const eye=part(head,'plate',eyes,[x,.026,.377],[king?.097:.110,.031,.034]);
    eye.rotation.z=side*.33;
    part(head,'plate','eye',[x-side*.018,.027,.407],[.021,.017,.008],[0,0,side*.30]);
    part(head,'plate','char',[x+side*.016,.023,.409],[.009,.019,.007],[0,0,-side*.08]);
    carved(head,'shard',[side*.200,.099,.267],[.094,.234,.110],[.18,side*.14,-side*1.08]);
    carved(head,'shard',[side*.315,.105,-.068],[.144,.221,.148],[.08,.14*side,side*.55]);
    const cheekRoot=[side*.313,.016,.22],cheek=[side*.258,-.086,.312],cheekTip=[side*.158,-.142,.389];
    ridge(head,cheekRoot,cheek,.066,'iron');ridge(head,cheek,cheekTip,.066,'iron','spike');
    const nose=part(head,'plate','iron',[side*(king?.055:.09),-.095,king?.339:.365],
      [king?.074:.115,king?.082:.075,king?.094:.115],[.13,-side*.18,-side*.20]);
    part(nose,'ball','char',[side*.50,-.04,.83],[.235,.24,.11]);
    const tusk=[side*(king?.134:.196),-.099,king?.36:.389];
    ridge(head,tusk,[tusk[0]-side*.018,-.238,tusk[2]+.042],king?.037:.048,'bone','spike');
    carved(jaw,'shard',[side*(king?.174:.245),.013,.142],[.072,.136,.105],[-.24,side*.13,-side*.28]);
    horn(head,king?'crown':'broad',side);
    horn(head,king?'crownTine':'tine',side);
    if(king) {
      horn(head,'diadem',side);
      ridge(head,[side*.11,.18,.24],[side*.23,.39,.16],.039,'gold');
    } else {
      ridge(jaw,[side*.228,.021,.207],[side*.258,.16,.279],.046,'bone','spike');
    }
    for(let k=0;k<(king?1:2);k++){
      const x=side*(.058+k*.068);
      ridge(jaw,[x,-.006,.315],[x+side*.010,.066,.331],.022,'bone','spike');
    }
  }
  carved(head,'shard',[0,.043,.300],[.068,.223,.084],[.24,0,.025]);
  if(king) {
    ridge(head,[0,.15,.27],[0,.54,.16],.090,'iron','spike');
    part(head,'plate','gold',[0,.204,.312],[.066,.121,.044]);
  }
  for(const side of [-1,1]){
    const shoulder=pivot(upper,side*(king?.95:.93),king?.35:.29,-.045);
    const elbow=pivot(shoulder,side*(king?.13:.17),king?-.60:-.54,.055);
    const wrist=pivot(elbow,0,king?-.55:-.47,.13);
    const cuff=carved(shoulder,'shoulder',[side*.09,.035,0],[king?.56:.48,king?.41:.37,.42],
      [-.11,side*.15,-side*.22]);
    cuff.name=king?'KingPauldron':'BeastPauldron';
    carved(shoulder,'arm',[side*.087,-.287,0],[.26,.40,.27],[-.07,0,-side*.07]);
    // Bare heat-darkened sinew shows between the rigid shoulder and the gauntlet.
    ridge(shoulder,[side*.178,-.19,.135],[side*.184,-.46,.12],.093,'joint');
    ridge(shoulder,[side*.167,-.235,.212],[side*.158,-.46,.17],.032,'cinder');
    if(king) {
      carved(shoulder,'shard',[side*.315,-.035,.165],[.19,.32,.14],[-.28,side*.32,-side*.81]);
      for(let i=0;i<3;i++){
        const start=[side*(.10+i*.14),.24-i*.044,-.06-i*.043];
        const end=[side*(.14+i*.29),.70-i*.13,-.19-i*.135];
        ridge(shoulder,start,end,.137-i*.015,'iron','spike');
        ridge(shoulder,start,[start[0]+side*.073,start[1]+.17,start[2]-.055],.075,'bronze');
      }
      ridge(shoulder,[side*.30,.10,.286],[side*.48,-.07,.199],.041,'gold');
      chains.push({p:chain(shoulder,[side*.08,.04,.34],[side*.44,-.31,.48],[side*.49,-.08,-.03],7,.062),side});
    }else {
      carved(shoulder,'shard',[side*.35,.006,-.10],[.21,.37,.23],[-.30,0,-side*.86]);
      carved(shoulder,'shard',[side*.28,.14,-.20],[.16,.28,.16],[-.52,0,-side*.52]);
    }
    const forearm=carved(elbow,'arm',[side*.02,king?-.23:-.18,.03],
      king?[.31,.43,.32]:[.46,.50,.43],[-.16,0,side*.08]);
    forearm.name=king?'KingGauntlet':'FurnaceRam';
    carved(elbow,'shard',[side*(king?.245:.35),-.24,-.06],[.14,.39,.15],[-.38,0,-side*.19]);
    part(wrist,'pin','iron',[0,.03,0],[king?.248:.325,king?.115:.13,king?.23:.285]);
    part(wrist,'pin',king?'gold':'cinder',[0,.055,0],[king?.25:.328,.033,king?.235:.29]);
    carved(wrist,'skull',[0,-.13,.035],[king?.235:.322,king?.23:.24,king?.225:.265]);
    for(const finger of [-1,0,1]){
      const x=finger*(king?.126:.16),tipZ=.23+.045*(1-Math.abs(finger));
      ridge(wrist,[x,-.17,.13],[x+side*.018,-.32,tipZ],king?.055:.072,'iron');
      ridge(wrist,[x+side*.018,-.32,tipZ],[x+side*.032,-.45,tipZ+.052],king?.040:.055,'edge','spike');
    }
    if(king){
      chains.push({p:chain(wrist,[side*.2,.08,.025],[side*.29,-.44,-.08],[side*.24,-.34,-.25],5,.057),side});
    }
    arms.push({shoulder,elbow,wrist,side});
    const hip=pivot(body,side*(king?.36:.46),-.47,-.045);
    const knee=pivot(hip,0,king?-.65:-.47,.115);
    const boot=pivot(knee,0,king?-.53:-.35,-.022);
    carved(hip,'arm',[0,king?-.30:-.21,0],[king?.275:.36,king?.40:.34,.31],[-.15,0,-side*.05]);
    ridge(hip,[side*.145,-.115,.17],[side*.210,king?-.45:-.33,.135],.068,'joint');
    ridge(knee,[side*.10,-.06,-.158],[side*.088,king?-.385:-.24,-.095],.051,'joint');
    carved(knee,'shoulder',[0,.015,.065],[king?.255:.29,.235,.241],[-.23,0,.02]);
    carved(knee,'shin',[0,king?-.265:-.19,-.005],[king?.218:.26,king?.36:.26,.216],[-.17,0,-side*.08]);
    carved(boot,'skull',[0,-.07,.12],[king?.265:.305,.155,king?.34:.32],[-.16,0,0]);
    for(const claw of [-1,1]){
      ridge(boot,[claw*.126,-.105,.24],[claw*.168,-.16,.465],.070,'edge','spike');
    }
    legs.push({hip,knee,boot,side});
  }
  if(king){
    // The chains frame the open chest instead of covering the core or flank plates.
    for(const side of [-1,1]){
      chains.push({p:chain(body,[side*.42,-.41,.30],[side*.60,-1.14,.29],[side*.45,-.79,-.01],8,.054),side});
      carved(body,'shard',[side*.29,-.69,.26],[.13,.335,.095],[.11,0,-side*.24]);
    }
  }
  for(let i=0;i<(king?4:3);i++){
    const side=i%2?1:-1;
    const marker=pivot(upper,side*(.34+.17*(i>>1)),.52,-.38);
    const tongue=part(marker,'spike',i%2?'lava':'cinder',[0,.105,0],[.036,.27,.040],[-.27,0,-side*.11]);
    spines.push({marker,tongue});
  }
  return {king,body,upper,head,jaw,mouth,rest,core,heart,glow,eyes,ribs,cages,vents,chains,spines,arms,legs};
}

export function poseBoss(r,p,time,hp,exposure) {
  const {king,body,upper,head,jaw}=r;
  const {anticipation:a,strike:s,recover,breathing,motion,hurt,stride,slam,charge,summon,sweep}=p;
  const core=exposure==='core',flank=exposure==='flank',step=Math.sin(stride);
  body.position.y=r.rest+breathing*(king?.76:1.25)+Math.abs(step)*motion*(king?.059:.086)
    -.13*a-.095*recover+(slam?s*.054:0);
  body.rotation.x=(king?.025:.12)+motion*.037+(charge?.28:slam?-.17:summon?-.09:-.10)*a
    +(charge?.39:slam?.35:sweep?.10:.025)*s+.12*recover-hurt*.15-(core?.15:0);
  body.rotation.y=step*motion*.085-(sweep?.70:.19)*a+(sweep?1.05:.24)*s;
  body.rotation.z=step*motion*(king?.045:.073)-hurt*.12+(flank?.105:0);
  upper.rotation.y=-step*motion*.15+(sweep?-.20:.055)*a+(sweep?.28:0)*s;
  upper.rotation.x=(king?-.025:.035)+breathing+(summon?-.14*a:0);
  head.rotation.x=-body.rotation.x*.69+(charge?.24*a:0)+.11*recover;
  head.rotation.y=-body.rotation.y*.66+Math.sin(time*(king?1.4:2.3))*.047*(1-a);
  head.rotation.z=.026*Math.sin(time*1.7)+hurt*.19;
  jaw.rotation.x=.06+.06*Math.sin(time*(king?2.0:3.2))+.27*a+.35*s+.14*recover;
  r.mouth.scale.y=.084+.026*a;
  for(const {shoulder,elbow,wrist,side} of r.arms){
    const swing=step*motion*side,base=king?-.06:-.20;
    let lift=0,spread=0,twist=0,fore=0;
    if(charge){lift=-.70*a-1.02*s;spread=.30*a;fore=-.25*a;}
    else if(slam){lift=-2.38*a-.86*s;spread=.39*a+.15*s;fore=-.49*a+.19*s;}
    else if(summon){lift=-1.03*a-.75*s;spread=.92*a+.73*s;twist=side*.18*a;}
    else if(sweep){
      lift=side>0?-.99*a-.90*s:-.32*a-.20*s;spread=side>0?.87*a+.69*s:.21*a;
      twist=side>0?-.75*a+1.03*s:0;fore=-.35*a;
    }
    shoulder.rotation.set(base-.22*swing+lift-.14*recover,twist,side*((king?.14:.22)+spread+(core?.22:0)));
    elbow.rotation.set((king?-.27:-.44)-.16*swing+fore,-side*.07,side*(king?.05:.12));
    wrist.rotation.x=.09+.16*a-.15*s;wrist.rotation.z=side*(.08+.09*Math.sin(time*2.2+.7*side));
  }
  for(const {hip,knee,boot,side} of r.legs){
    const gait=step*side*motion;
    hip.rotation.set((king?-.02:-.12)+gait*(king?.34:.46)-a*.12+s*side*.12,side*.095,-side*(king?.052:.08));
    knee.rotation.x=(king?.075:.21)+Math.max(0,-gait)*.37+a*.16+recover*.15;
    boot.rotation.x=-hip.rotation.x*.70-knee.rotation.x*.70;
  }
  const pulse=.5+.5*Math.sin(time*(hp<.5?7.3:3.4));
  r.glow.color.setRGB(1+pulse*.10+(core?.16:0),.87+pulse*.09-(hp<.5?.11:0),core?.90:.78);
  r.eyes.emissiveIntensity=.82+pulse*.20+a*.30;
  r.core.scale.set(core?.302:.247,core?.402:.319,.129);
  r.heart.visible=core;
  for(const {cage,side} of r.cages){
    cage.position.x=side*(core?.32:.245);
    cage.rotation.y=side*(core?.65:0);
  }
  for(const {pivot:rib,side} of r.ribs){
    rib.position.x=side*(core?.57:.42);
    rib.rotation.y=side*(core?1.03:.09);rib.rotation.z=side*(core?-.15:.02);
  }
  for(const {cover,slats,side} of r.vents){
    cover.rotation.z=side*(flank?-.75:0);slats.visible=flank;
  }
  r.chains.forEach(({p:chain,side},i)=>{
    chain.rotation.x=.035*Math.sin(time*2.8+i)+motion*step*.09+a*.07-s*.19;
    chain.rotation.z=side*(.024*Math.cos(time*2+i)+s*.13);
  });
  r.spines.forEach(({marker,tongue},i)=>{
    marker.scale.y=.72+.22*Math.sin(time*3.4+i*2)+a*.48+Number(hp<.5)*.22;
    tongue.rotation.z=.16*Math.sin(time*2.9+i);
  });
}
