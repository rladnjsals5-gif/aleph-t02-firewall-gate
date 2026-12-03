"use strict";
const PixelArt = (() => {
  const palette = {".":null,k:"#241929",w:"#eee3be",h:"#9d4839",r:"#db7b55",s:"#e1ad7d",d:"#985f52",b:"#365795",B:"#78a3e2",n:"#243755",g:"#e6ab65",m:"#a58475",M:"#c6a38a",p:"#855783",P:"#c08ab3",a:"#59505a",A:"#a28d91"};
  const sprites = {
    kain:[
      ".....hh.h.....","....hrrhh.....","...hrrhhh.....","...hhsssd.....","...kssksd.....","....ksss......",
      "...nnnBg......","..nBBbBbn.....",".nBBBBbbnn....",".nBbbbbbndd...",".dnnBgBnnss...","..nbbbbnn.....",
      "...nbbnn......","...n..nn......","...n..nn......","..kk..kk......"
    ],
    skeleton:[
      "....kkkk......","...kwwwwk.....","...kwkkwk.....","...kwwwwk.....","....kwkk......","...kkwkk......",
      "..kwkwkwk.....",".kw.ww.wkw....",".w..kwk.kkw...","....kwk..w....","...kwkwk.w....","...kw.kw......",
      "...w...w......","...w...w......","..kk...kk....."
    ],
    archer:[
      ".....ppp......","....pPPpp.....","...pPkkkp.....","...pkwkwp.....","....kwwk......","...ppkkpp..m..",
      "..pppPpppm.m..","..pPpPpPm..m..","..ppppppPM.m..","...pPPpp...m..","...pPppp..m...","...pk.kp......",
      "...pk.kp......","..kk...kk....."
    ],
    knight:[
      "....kkkkk.....","...kAAAAAk....","...kAkkkAk....","...kArkrAk....","...kaaaAAk....","..kAAAgAAAk...",
      ".mMkAAaAAk.m..",".MMkAAAAAk.MM.",".MmkaAAAak.MM.",".mmkaagAAk.m..","...kAAAAAk.m..","...kaakAAk....",
      "...AAk.kAA....","...aA...Aa....","..kkk...kkk..."
    ],
    mage:[
      ".....P........","....PpP.......","...pPPpp......","..pPPpppp.....","....kkkp......","...pkwkp...g..",
      "..pPPpppp..g..",".ppPpPpppm.g..","..pPPppppPm...","..pPPgppp..m..","..ppPpppp..m..","..ppppppp..m..",
      ".ppppppppp.m..","..kkkkkkk....."
    ],
    king:[
      "...g.g.g......","...ggggg......","..kgMgMgk.....","..kMkkkMk.....","..kMrkrMk.....","..kaAAAak.....",
      ".rAAAgAAAr....","rAAAgAgAAArm..","rAmaAAAamArMM.","rrmgAgAgmrrMM.","rrmAAAAAmrrM..","rrmAgAgAmrrM..",
      ".rmAArAAmr....","..aAa.aAa.....","..aAa.aAa.....",".kkkk.kkkk...."
    ]
  };
  function actor(ctx,entity,kind,now) {
    const data=sprites[kind];
    const size=kind==="king"?3:kind==="kain"?2:2;
    const x=Math.round(entity.x),y=Math.round(entity.y);
    const bob=entity.moving && Math.floor(now*10)%2 ? -2 : 0;
    ctx.fillStyle="#130f12a8";
    ctx.beginPath();ctx.ellipse(x,y+1,size*6,size*2,0,0,Math.PI*2);ctx.fill();
    ctx.save();ctx.translate(x,y+bob);ctx.scale(entity.facing<0?-1:1,1);
    if (entity.dash>0) ctx.rotate(-.12);
    if (entity.dead) ctx.rotate(-1.4);
    for(let row=0;row<data.length;row++){
      const line=data[row];
      for(let col=0;col<line.length;col++){
        const shade=palette[line[col]];
        if (!shade) continue;
        ctx.fillStyle=shade;
        const stride=row>=12 && bob ? (col<6?-1:1) : 0;
        ctx.fillRect((col-6+stride)*size,(row-data.length+1)*size,size,size);
      }
    }
    if (entity.pose>0 && kind==="kain") {
      ctx.fillStyle=entity.poseKind==="basic"?"#d8aa77":"#ffcb79";
      ctx.fillRect(9,-19,entity.poseKind==="basic"?13:18,6);
      ctx.fillStyle="#5579b8";ctx.fillRect(5,-19,6,6);
    }
    ctx.restore();
  }

  const floors = [
    ["#343d38","#3d4640","#28322d","#555d4e"],
    ["#302b38","#393242","#241f2d","#53404e"],
    ["#392a2b","#473233","#2b2022","#654345"]
  ];
  function scene(ctx,area,time,motion) {
    const [base,tile,seam,detail]=floors[area];
    ctx.fillStyle=base;ctx.fillRect(0,0,480,270);
    for(let row=0;row<14;row++)for(let col=0;col<24;col++){
      const x=col*20,y=row*20;
      ctx.fillStyle=(col*17+row*5)%7<4?tile:base;
      ctx.fillRect(x,y,19,19);
      ctx.fillStyle=seam;ctx.fillRect(x,y+19,20,1);
      if((col+row*7)%5===0){ctx.fillStyle=detail;ctx.fillRect(x+3,y+7,7,1);ctx.fillRect(x+10,y+8,3,1);}
    }
    for(const y of [0,252]){
      ctx.fillStyle="#171517";ctx.fillRect(0,y,480,18);
      for(let x=0;x<480;x+=32){
        ctx.fillStyle=detail;ctx.fillRect(x+1,y+2,29,12);
        ctx.fillStyle=seam;ctx.fillRect(x+2,y+11,28,3);
      }
    }
    if(area===2){
      ctx.fillStyle="#682f37";ctx.fillRect(210,10,60,250);
      ctx.fillStyle="#ba7956";ctx.fillRect(211,10,2,250);ctx.fillRect(267,10,2,250);
      ctx.fillStyle="#251921";ctx.fillRect(220,9,40,30);
      ctx.fillStyle="#855f50";ctx.fillRect(226,8,28,19);
    }
    if(area===1) for(const x of [48,420]){
      ctx.fillStyle="#211c2a";ctx.fillRect(x-12,45,22,180);
      for(let y=48;y<226;y+=16){ctx.fillStyle="#786373";ctx.fillRect(x-11,y,20,2);}
    }
    for(const x of [25,146,335,456]){
      const offset=motion?0:Math.floor(time*8+x)%3;
      const light=ctx.createRadialGradient(x,26,2,x,26,45+offset*3);
      light.addColorStop(0,"#ffb26547");light.addColorStop(1,"#ff783100");
      ctx.fillStyle=light;ctx.fillRect(x-52,0,104,82);
      ctx.fillStyle="#5c3d37";ctx.fillRect(x-4,25,8,12);
      ctx.fillStyle="#da7150";ctx.fillRect(x-3,17+offset,6,9);
      ctx.fillStyle="#ffd78f";ctx.fillRect(x-1,15+offset,3,8);
    }
  }
  return {actor,scene};
})();
