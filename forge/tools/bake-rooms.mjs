// Rebuild 2D scenic backplates from the game's own room models and lighting.
// From the repository root: FORGE_CHROMIUM=/path/to/chromium node forge/tools/bake-rooms.mjs
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";

const {chromium}=createRequire(import.meta.url)("playwright");
const root=fileURLToPath(new URL("../../",import.meta.url));
const server=spawn("python3",["-u","-m","http.server","0","--bind","127.0.0.1"],{cwd:root});
let browser;
try{
  const [banner]=await once(server.stdout,"data");
  const port=String(banner).match(/port (\d+)/)?.[1];
  if(!port)throw new Error("Could not start local scene server.");
  browser=await chromium.launch({executablePath:process.env.FORGE_CHROMIUM,
    args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const page=await browser.newPage();
  await page.route("**/__backplate__",route=>route.fulfill({contentType:"text/html",body:"<!doctype html><meta charset=utf-8>"}));
  await page.goto("http://127.0.0.1:"+port+"/__backplate__");
  const waves=process.argv.slice(2).map(Number);
  for(const wave of waves.length ? waves : [1,2,3,4,5]){
    if(!Number.isInteger(wave)||wave<1||wave>5)throw new Error("Choose a room from 1 to 5.");
    const {key,image,flow}=await page.evaluate(async wave=>{
      const THREE=await import("/forge/vendor/three.module.min.js");
      const {createRoomLighting,createDescentRoom}=await import("/forge/descent-rooms.js");
      const {descentStage,frameForStage}=await import("/forge/descent.js");
      const stage=descentStage(wave),f=frameForStage(stage);
      const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(Math.round(f.width*40),Math.round(f.height*40),false);
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
      const scene=new THREE.Scene();
      scene.background=new THREE.Color(stage.sky);
      scene.fog=new THREE.FogExp2(stage.fog,stage.density);
      createRoomLighting(THREE,scene)(stage);
      const room=createDescentRoom(THREE,stage,Math.min(6,renderer.capabilities.getMaxAnisotropy()));
      scene.add(room);
      const cam=new THREE.OrthographicCamera(-f.width/2,f.width/2,f.height*f.horizon,-f.height*(1-f.horizon),.1,125);
      cam.position.set(0,16.8,22.4);cam.lookAt(0,0,0);cam.updateMatrixWorld();
      renderer.render(scene,cam);
      const image=renderer.domElement.toDataURL("image/webp",.88);

      // Sample real lava and its occlusion at a lower resolution for the 2D current.
      const sw=480,sh=276,times=[0,1.8,3.6,5.4];
      renderer.setSize(sw,sh,false);renderer.shadowMap.autoUpdate=false;
      const uniforms=room.getObjectByName("LavaRiver").material.uniforms;
      const tile=document.createElement("canvas");tile.width=sw;tile.height=sh;
      const g=tile.getContext("2d",{willReadFrequently:true});
      const atlas=document.createElement("canvas");atlas.width=sw*times.length;atlas.height=sh;
      const out=atlas.getContext("2d");
      uniforms.uMask.value=true;renderer.render(scene,cam);
      g.drawImage(renderer.domElement,0,0);
      const mask=g.getImageData(0,0,sw,sh).data;
      uniforms.uMask.value=false;
      for(let i=0;i<times.length;i++){
        uniforms.uTime.value=times[i];renderer.render(scene,cam);
        g.drawImage(renderer.domElement,0,0);
        const pixels=g.getImageData(0,0,sw,sh),rgba=pixels.data;
        for(let k=0;k<rgba.length;k+=4){
          const green=mask[k+1]-Math.max(mask[k],mask[k+2]);
          rgba[k+3]=Math.min(255,Math.max(0,(green-35)*1.49));
        }
        out.putImageData(pixels,i*sw,0);
      }
      const flow=atlas.toDataURL("image/webp",.76);
      renderer.dispose();renderer.forceContextLoss();
      return {key:stage.key,image,flow};
    },wave);
    const bytes=Buffer.from(image.split(",")[1],"base64");
    await writeFile(new URL("../assets/light-room-"+key+".webp",import.meta.url),bytes);
    const animation=Buffer.from(flow.split(",")[1],"base64");
    await writeFile(new URL("../assets/light-room-"+key+"-flow.webp",import.meta.url),animation);
    console.log(key,bytes.length,animation.length);
  }
} finally {
  await browser?.close();server.kill();
}
