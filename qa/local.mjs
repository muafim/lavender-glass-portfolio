import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";

export async function local(run) {
  const port = "3427";
  const base = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",port],{stdio:"inherit"});
  try {
    for(let i=0;i<100;i++){
      if(child.exitCode !== null) throw Error("Could not start temporary server");
      try { if ((await fetch(base)).ok) break; } catch {}
      await delay(200);
    }
    await run(base);
  } finally { child.kill(); }
}
