// One ash-dark freight foundry. Light at each landing identifies the plant that it feeds.
const stages = [
  {wave:1, key:"yard", depth:"지상", sky:0x171629, fog:0x3a3348, density:.013, sun:0xeacdbe, rim:0xa29bda, gate:0xf0b477, dust:0xbba887},
  {wave:2, key:"pumps", depth:"지하 1층", sky:0x151527, fog:0x33354d, density:.013, sun:0xd8cdd3, rim:0x94abd5, gate:0x91c5b1, dust:0xa2b7a7},
  {wave:3, key:"furnace", depth:"지하 2층", sky:0x211829, fog:0x4b3747, density:.013, sun:0xf7c2a5, rim:0xb5a1d5, gate:0xffac69, dust:0xe5b37f},
  {wave:4, key:"vault", depth:"지하 3층", sky:0x141423, fog:0x393248, density:.013, sun:0xe4ccca, rim:0xaf9fd0, gate:0xdbb883, dust:0xb0ac96},
  {wave:5, key:"throne", depth:"최심부", sky:0x171427, fog:0x42283b, density:.012, sun:0xf2ba95, rim:0xa7b5f1, gate:0xffae58, dust:0xffac70},
];
export function descentStage(wave) {
  return stages[wave - 1] || stages[0];
}
// Orthographic framing shared by the lightweight renderer and its scenic backplate baker.
export const backplateFrame = {width:40, height:23, horizon:.56};

const throneFrame = {width:47, height:27.025, horizon:.64};
export const frameForStage = stage => stage.key === "throne" ? throneFrame : backplateFrame;
