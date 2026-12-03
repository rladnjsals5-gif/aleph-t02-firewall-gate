import assert from "node:assert/strict";
import {execFile} from "node:child_process";
import {readFile,writeFile} from "node:fs/promises";
import {promisify} from "node:util";

// Reuse the phase-one rule assertions. Its legacy full-run policies need to leave the new optional shop.
const original=await readFile(new URL("../growth-check.mjs",import.meta.url),"utf8");
const entry='    if(run.state==="upgrade"){';
assert.ok(original.includes(entry),"Legacy bot loop changed; review the compatibility check.");
const adapted=original
  .replace("../sim.js",new URL("../../sim.js",import.meta.url).href)
  .replace("../growth.js",new URL("../../growth.js",import.meta.url).href)
  .replace('["playing","upgrade"].includes(run.state)','["playing","upgrade","shop"].includes(run.state)')
  .replace(entry,'    if(run.state==="shop"){run.leaveShop();continue;}\n'+entry);
const {stdout}=await promisify(execFile)(process.execPath,["--input-type=module","--eval",adapted]);
const result={method:"Reused ../growth-check.mjs tests. The legacy three-run bot continues past each new shop without purchasing.",...JSON.parse(stdout)};
await writeFile(new URL("./growth-regression.json",import.meta.url),JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify(result,null,2));
