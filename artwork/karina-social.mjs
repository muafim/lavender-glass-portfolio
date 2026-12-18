import sharp from "sharp";
import { readFile } from "node:fs/promises";

const base = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2=".6"><stop stop-color="#fbfcff"/><stop offset=".52" stop-color="#e9ebf8"/><stop offset="1" stop-color="#d6cbf9"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<g font-family="Arial" fill="#141520"><text x="82" y="315" font-size="92" font-weight="700">Karina Wahyu</text>
<text x="85" y="389" fill="#603cae" font-size="34" font-weight="600">Data Scientist &amp; Analytics Professional</text>
<text x="85" y="502" font-size="25">Turning data into insight, and insight into impact.</text></g></svg>`);
const mark=await sharp(await readFile("src/app/icon.svg")).resize(84).png().toBuffer();
const splash=await sharp("public/images/hero/splash.webp").resize(586).extract({left:0,top:0,width:420,height:586}).png().toBuffer();
await sharp(base).composite([{input:mark,left:86,top:94},{input:splash,left:780,top:15}]).png().toFile("public/images/karina-social.png");
