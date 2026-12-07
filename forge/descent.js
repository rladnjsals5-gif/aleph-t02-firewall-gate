// One ash-dark freight foundry. Light at each landing identifies the plant that it feeds.
const stages = [
  {wave:1, key:"yard", depth:"지상", sky:0x34403e, fog:0x59625b, density:.013, sun:0xffddad, rim:0xb9cbd0, gate:0xf0b477, dust:0xbba887},
  {wave:2, key:"pumps", depth:"지하 1층", sky:0x263330, fog:0x3d514d, density:.013, sun:0xe5debc, rim:0x9dbfc0, gate:0x91c5b1, dust:0xa2b7a7},
  {wave:3, key:"furnace", depth:"지하 2층", sky:0x2a302d, fog:0x534a40, density:.013, sun:0xffdbad, rim:0xa7c2c6, gate:0xffac69, dust:0xe5b37f},
  {wave:4, key:"vault", depth:"지하 3층", sky:0x222c2b, fog:0x424a46, density:.013, sun:0xecdac0, rim:0xa6bec2, gate:0xdbb883, dust:0xb0ac96},
  {wave:5, key:"throne", depth:"최심부", sky:0x1c2527, fog:0x38413f, density:.014, sun:0xffdfb6, rim:0xa8bfca, gate:0xf4c785, dust:0xcdb183},
];
export function descentStage(wave) {
  return stages[wave - 1] || stages[0];
}
// Orthographic framing shared by the lightweight renderer and its scenic backplate baker.
export const backplateFrame = {width:40, height:23, horizon:.56};
