// Shared by the route display, the live scene and the lightweight backplates.
const stages = [
  {key:"yard", depth:"지상", sky:0x738080, fog:0x949794, density:.009, sun:0xffddae, rim:0xb7d9dc, gate:0xf1a65e, dust:0xc6ba9b},
  {key:"pumps", depth:"지하 1층", sky:0x162b33, fog:0x41636b, density:.012, sun:0xd7ecdd, rim:0x79ced2, gate:0x57bfae, dust:0x84c1bc},
  {key:"furnace", depth:"지하 2층", sky:0x182a38, fog:0x273948, density:.013, sun:0xffdab0, rim:0x83d6ef, gate:0xff8849, dust:0xffb36b},
  {key:"vault", depth:"지하 3층", sky:0x1b1b28, fog:0x494354, density:.012, sun:0xe1d3d1, rim:0xafa6d5, gate:0xad8bc0, dust:0xb9a6b6},
  {key:"throne", depth:"최심부", sky:0x101927, fog:0x313748, density:.014, sun:0xffdbad, rim:0x8faacb, gate:0xedbc6b, dust:0xe1bd80},
];

export function descentStage(wave) {
  return stages[wave - 1] || stages[0];
}

// The orthographic 2D camera projects (x,z,y) to (x, .6*z - .8*y).
// Backplates use a known world-space viewport so actors, shots and clicks
// stay on the same tiles at every aspect ratio.
export const backplateFrame = {width:40, height:23, horizon:.56};
