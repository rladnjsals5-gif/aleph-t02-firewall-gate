// Only the visible lava is animated in the lightweight renderer. Frames are sampled
// from the live river shader, with its occluders intact; the full-resolution rocks stay sharp.
import { frameForStage } from "./descent.js";

const frames=4,secondsPerFrame=1.35;
export function createFlowBackplates(){
  const images=new Map();
  function draw(ctx,stage,view,time){
    if(!images.has(stage.key)){
      const image=new Image();
      image.src=new URL("./assets/light-room-"+stage.key+"-flow.webp",import.meta.url).href;
      images.set(stage.key,image);
    }
    const atlas=images.get(stage.key);
    if(!atlas.complete||!atlas.naturalWidth)return;
    const sw=atlas.naturalWidth/frames,sh=atlas.naturalHeight;
    const backplateFrame=frameForStage(stage);
    const w=backplateFrame.width*view.s,h=backplateFrame.height*view.s;
    const x=view.cx-w/2,y=view.cy-h*backplateFrame.horizon;
    // Advance through the downstream samples and dissolve the loop at its seam.
    const phase=(time/secondsPerFrame)%frames;
    const first=Math.floor(phase),next=(first+1)%frames,mix=phase-first;
    ctx.save();
    ctx.globalAlpha=.80*(1-mix);
    if(ctx.globalAlpha>.006)ctx.drawImage(atlas,first*sw,0,sw,sh,x,y,w,h);
    ctx.globalAlpha=.80*mix;
    if(ctx.globalAlpha>.006)ctx.drawImage(atlas,next*sw,0,sw,sh,x,y,w,h);
    ctx.restore();
  }
  return draw;
}
