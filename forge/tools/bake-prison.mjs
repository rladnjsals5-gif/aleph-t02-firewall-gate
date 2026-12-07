// Bake the same hinged doors and articulated captives as the WebGL scene, on transparency.
// FORGE_CHROMIUM=/path/to/chrome node forge/tools/bake-prison.mjs [cell keys...]
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {prisonCells} from '../prison-cells.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../../',import.meta.url));
const http=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1'],{cwd:root});
let browser;
try{
  const [address]=await once(http.stdout,'data'),port=String(address).match(/port (\d+)/)?.[1];
  if(!port)throw Error('Local asset server did not start.');
  browser=await chromium.launch({executablePath:process.env.FORGE_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  await page.route('**/__cell_bake__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8>'}));
  await page.goto('http://127.0.0.1:'+port+'/__cell_bake__');
  for(const cell of prisonCells.flat().filter(c=>!process.argv[2]||process.argv.slice(2).includes(c.key))){
    const data=await page.evaluate(async cell=>{
      const T=await import('/forge/vendor/three.module.min.js');
      const {createPrisonCell}=await import('/forge/prison-models.js');
      const {prisonFrames:f}=await import('/forge/prison-cells.js');
      const size=cell.key==='father'?400:f.size;
      const scene=new T.Scene(),model=createPrisonCell(T,cell);scene.add(model.group);
      scene.add(new T.HemisphereLight(0xdae5ed,0xbba28d,1.60));
      const key=new T.DirectionalLight(0xffe3c0,2.25);key.position.set(-4,8,7);scene.add(key);
      const edge=new T.DirectionalLight(0x9cdde9,1.15);edge.position.set(5,4,-4);scene.add(edge);
      const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(size,size,false);renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
      const camera=new T.OrthographicCamera(-f.span/2,f.span/2,f.span*f.horizon,-f.span*(1-f.horizon),.1,30);
      camera.position.set(0,7.2,9.6);camera.lookAt(0,0,0);camera.updateMatrixWorld();
      const frames=f.idle+f.escape+f.free,atlas=document.createElement('canvas');
      atlas.width=f.columns*size;atlas.height=Math.ceil(frames/f.columns)*size;
      const g=atlas.getContext('2d');
      for(let frame=0;frame<frames;frame++){
        const idle=frame<f.idle,freed=frame-f.idle-f.escape;
        const release=idle?-1:freed>=0?f.duration+(freed/f.free)*f.period:(frame-f.idle)*f.duration/(f.escape-1);
        model.update(idle?(frame/f.idle)*f.period:cell.phase+release,release);
        renderer.render(scene,camera);
        g.drawImage(renderer.domElement,(frame%f.columns)*size,Math.floor(frame/f.columns)*size);
      }
      const image=atlas.toDataURL('image/webp',.91);renderer.dispose();renderer.forceContextLoss();return image;
    },cell);
    const bytes=Buffer.from(data.split(',')[1],'base64');
    await writeFile(new URL('../assets/light-prison-'+cell.key+'.webp',import.meta.url),bytes);
    console.log(cell.key,bytes.length);
  }
}finally{await browser?.close();http.kill();}
