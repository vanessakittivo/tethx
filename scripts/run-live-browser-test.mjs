import { spawn } from "node:child_process";
import path from "node:path";
const cli=path.join(process.cwd(),"node_modules","@playwright","test","cli.js");
const child=spawn(process.execPath,[cli,"test","tests/browser/live-wallet.spec.ts"],{stdio:"inherit",env:{...process.env,TETHX_LIVE_BROWSER:"1"}});
child.on("exit",code=>process.exit(code??1));
