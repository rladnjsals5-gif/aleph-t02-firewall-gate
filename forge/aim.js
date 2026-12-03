// Test only the vertical silhouette under the pointer, so aiming at a raised torso
// in a tilted camera selects the same enemy as aiming at its feet.
const heights = {hound:.90, guard:1.95, boss:3.15};
export function aimAt(view, x, y, enemies) {
  const floor=view.pick(x,y);
  const top=view.pick(x,y,1);
  const dx=top.x-floor.x, dz=top.z-floor.z;
  let chosen=null, best=Infinity;
  for(const enemy of enemies){
    if(enemy.hp<=0)continue;
    const height=heights[enemy.kind] ?? 1.3;
    const ex=enemy.x-floor.x, ez=enemy.z-floor.z;
    const t=Math.max(0,Math.min(height,(ex*dx+ez*dz)/(dx*dx+dz*dz||1)));
    const d=Math.hypot(ex-dx*t,ez-dz*t)/(enemy.radius+.06);
    const weight=d+.09*Math.abs(t/height-.55);
    if(d<1 && weight<best){best=weight;chosen=enemy;}
  }
  return chosen?{x:chosen.x,z:chosen.z,locked:true}:floor;
}

export function makeReticle(frame, canvas) {
  const node=document.createElement("span");
  node.className="aim-reticle";
  node.hidden=true;node.setAttribute("aria-hidden","true");
  canvas.after(node);
  return {
    point(cx,cy){
      const r=frame.getBoundingClientRect();
      node.style.left=(cx-r.left)+"px"; node.style.top=(cy-r.top)+"px";
      node.hidden=false;
    },
    sync(locked,hit){node.classList.toggle("locked",locked);node.classList.toggle("marked",hit);},
    hide(){node.hidden=true;}
  };
}
