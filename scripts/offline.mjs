// Build a self-contained simulation with no wallet adapter, server code or secrets.
import {build} from "vite";
import {readFileSync, writeFileSync} from "node:fs";
import {resolve} from "node:path";
const root=process.cwd();
const alias={"@":root};
const base={configFile:false,envFile:false,logLevel:"error",resolve:{alias}};
const out=await build({...base,build:{ssr:resolve("lib/agent/patrol.ts"),write:false,minify:false,rollupOptions:{output:{codeSplitting:false}}}});
const server=out.output.find(x=>x.type==="chunk").code;
const {replayPatrol}=await import("data:text/javascript;base64,"+Buffer.from(server).toString("base64"));
const stress=await replayPatrol(),before=await replayPatrol(true);
console.log([before,stress].map(r=>[r.scan.totals,r.scan.rows.map(x=>[x.symbol,x.dex.usdcOut]),r.scan.evidence.filter(e=>e.endpoint.includes("pools")).map(e=>e.params)]));
const entry=resolve("app/OfflineEntry.jsx");
const plugin={name:"offline",enforce:"pre",
  resolveId(id){if(id===entry)return entry;if(id==="./SignPanel")return "\0no-sign";},
  load(id){if(id==="\0no-sign")return "export function SignPanel(){return null}";
    if(id===entry)return 'import React from "react";import {createRoot} from "react-dom/client";import Dashboard from "./Dashboard";createRoot(document.getElementById("app")).render(React.createElement(Dashboard,{offline:true,before:'+JSON.stringify(before)+',stress:'+JSON.stringify(stress)+'}))';}
};
const result=await build({...base,define:{"process.env.NODE_ENV":JSON.stringify("production")},plugins:[plugin],build:{write:false,cssCodeSplit:false,lib:{entry,name:"TG",formats:["iife"]},minify:true}});
const files=(Array.isArray(result)?result[0]:result).output;
const js=files.find(x=>x.type==="chunk").code;
const css=readFileSync("app/globals.css","utf8").replace('@import "tailwindcss/preflight.css";',()=>readFileSync("node_modules/tailwindcss/preflight.css","utf8"))+files.filter(x=>x.fileName.endsWith(".css")).map(x=>x.source).join("");
if(/DEEPSEEK_API_KEY|COINGECKO_API_KEY|x-cg-pro-api-key/.test(js))throw new Error("Server marker in browser bundle");
writeFileSync(resolve(process.argv[2]||"../Tailguard.html"),'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tailguard Treasury | Offline simulation</title><style>'+css+'</style></head><body><div id="app"></div><script>'+js.replaceAll("</script","<\\/script")+'</script></body></html>');

