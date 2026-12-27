import fs from "fs"; import * as esbuild from "esbuild"; import { funny } from "./names.mjs";
const r=(f)=>fs.readFileSync("src/"+f,"utf8"), put=(s,k,v)=>{ if(!s.includes(k)) throw new Error("manjka "+k); return s.split(k).join(v); };
const data=put(r("data.js"),"/* @KRVAVEC_MAP@ */",r("map_krvavec.js"));
const world=put(r("world3d.js"),"/* @WORLD_BUILD@ */",r("world_build.js")+r("forest.js")+r("crowd.js")+r("facade.js")+r("liftgear.js")+r("machines.js")+r("cine.js")+r("props.js")+r("valley.js")+r("people.js")+r("plaza.js")+r("houses.js")+r("stations.js")+r("slope.js")+r("life.js")+r("guns_world.js")+r("weekend.js")+r("relief.js"));
const main=put(put(r("main.js"),"/* @BUILD_UI@ */",r("build_ui.js")+r("rx.js")+r("look.js")+r("goals.js")+r("advice.js")+r("guns_ui.js")+r("patrol_ui.js")+r("live_ui.js")+r("live_play.js")+r("sound_ui.js")+r("daily.js")+r("now_ui.js")+r("pro_ui.js")),"/* @RADIO@ */",r("radio.js")).replace("/* @INTRO@ */",()=>r("intro.js")).replace("/* @MAP@ */",()=>r("map_view.js").replace("/* @PAN@ */",()=>r("map_cam.js")));
let js='import * as THREE from "three";\n'+[data,r("terrain.js"),r("sim.js"),world,put(put(put(r("ski3d.js"),"/* @SKIER@ */",r("skier_model.js")+r("skier_body.js")+r("snow_gfx.js")),"/* @STAMINA@ */",r("stamina.js")),"/* @SNOW@ */",r("snow.js")+r("rescue.js")+r("snowcat.js")+r("patrol.js")+r("live.js")+r("coach.js")),main].join("\n");
fs.mkdirSync("dist",{recursive:true}); js=funny(js); fs.writeFileSync("src/.all.js",js);
fs.writeFileSync("src/.all.css",["barlow/400","barlow/500","barlow/600","barlow/700","barlow-condensed/700","barlow-condensed/600","barlow-condensed/600-italic"].map(f=>`@import "@fontsource/${f}.css";`).join("\n")+"\n"+r("app.css"));
await esbuild.build({entryPoints:{app:"src/.all.js"},bundle:true,format:"esm",minify:!process.argv.includes("dev"),outdir:"dist",target:"es2020",logLevel:"warning"});
await esbuild.build({entryPoints:{app:"src/.all.css"},bundle:true,minify:true,outdir:"dist",loader:{".woff2":"file",".woff":"empty"},assetNames:"f/[name]",logLevel:"warning"});
const ver=JSON.parse(fs.readFileSync("package.json")).version;      // oznaka različice: brskalnik po posodobitvi ne kaže starih datotek
fs.writeFileSync("dist/index.html",funny(r("index.html")).replace(/((?:src|href|srcset)=")(app\.js|app\.css|intro\/[a-z-]+\.webp|icons\/[a-z0-9-]+\.png|manifest\.webmanifest)"/g,`$1$2?v=${ver}"`).replace(/(["'`])((?:\.\/)?app\.js)\1/g,`$1$2?v=${ver}$1`));
fs.cpSync("static","dist",{recursive:true});
console.log(fs.readdirSync("dist").map(f=>f+" "+(fs.statSync("dist/"+f).size/1024|0)+"k").join(", "));
