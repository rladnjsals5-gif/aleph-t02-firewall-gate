// A riveted lift shaft seen through the exit. Both renderers use the same face.
const faces = new Map();

export function portalFace(lamp) {
  if (faces.has(lamp)) return faces.get(lamp);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d");
  const light = "#" + lamp.toString(16).padStart(6, "0");
  ctx.translate(96, 96);
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#14242c";
  ctx.fillRect(-96, -96, 192, 192);

  // The conduits converge on an opening below the lip of the shaft.
  const vanishingY = 18;
  const walls = ["#2c4950", "#20383f", "#192f35", "#2c4145", "#365057", "#21393f", "#172b35", "#20373e"];
  const corner = (side, radius) => {
    const angle = (side + .5) * Math.PI / 4;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius + vanishingY * (1 - radius / 100)];
  };
  for (let side = 0; side < 8; side++) {
    ctx.beginPath();
    ctx.moveTo(0, vanishingY);
    ctx.lineTo(...corner(side, 110));
    ctx.lineTo(...corner(side + 1, 110));
    ctx.fillStyle = walls[side];
    ctx.fill();
  }
  for (const radius of [92, 65, 44, 28, 17]) {
    ctx.beginPath();
    ctx.moveTo(...corner(0, radius));
    for (let i = 1; i <= 8; i++) ctx.lineTo(...corner(i, radius));
    ctx.closePath();
    ctx.strokeStyle = "#091b24";
    ctx.lineWidth = radius * .095;
    ctx.stroke();
    ctx.strokeStyle = radius > 80 ? "#98e7d6" : "#71908c";
    ctx.lineWidth = Math.max(1, radius * .018);
    ctx.stroke();
    for (const side of [0, 3, 4, 7]) {
      const [x, y] = corner(side, radius);
      ctx.fillStyle = light;
      ctx.fillRect(x - radius * .045, y, radius * .09, radius * .035);
    }
  }
  const glow = ctx.createRadialGradient(0, vanishingY, 1, 0, vanishingY, 24);
  glow.addColorStop(0, light);
  glow.addColorStop(.23, light + "bc");
  glow.addColorStop(1, light + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(-24, vanishingY - 24, 48, 48);
  faces.set(lamp, canvas);
  return canvas;
}
