import base64,json
await go(9000)
await ev("""(()=>{const A=__alpine,W=A.world,S0=W.scene;A.sim.state.paused=true;for(const id of ['job-layer','labels-layer'])document.getElementById(id).style.display='none';
const hide=[];const lines=[];
window.__bake=(o)=>{const R=W.renderer,c=W.camera.clone();const P=o.look,az=o.az*Math.PI/180,pi=o.pitch*Math.PI/180;
 c.fov=o.fov;c.aspect=o.w/o.h;c.near=200;c.far=70000;c.position.set(P[0]+Math.sin(az)*Math.cos(pi)*o.dist,P[1]+Math.sin(pi)*o.dist,P[2]+Math.cos(az)*Math.cos(pi)*o.dist);c.up.set(0,pitchUp(o),o.pitch>89?-1:0);c.lookAt(P[0],P[1],P[2]);c.updateProjectionMatrix();c.updateMatrixWorld(true);
 W.showBlueprints(null);S0.fog.density=1e-7;if(W.cloudSea)W.cloudSea.visible=false;for(const k of ['snow','spray','smoke'])if(W[k])W[k].visible=false;
 R.toneMappingExposure=o.exp||1;R.setPixelRatio(1);R.setSize(o.w,o.h,false);
 c.setViewOffset(o.w*o.n,o.h*o.n,o.i*o.w,o.j*o.h,o.w,o.h);R.render(S0,c);const u=R.domElement.toDataURL('image/png');c.clearViewOffset();c.updateProjectionMatrix();
 const m=c.projectionMatrix.clone().multiply(c.matrixWorldInverse).elements;return JSON.stringify({u,m:Array.from(m)})};
function pitchUp(o){return o.pitch>89?0:1}})()""")
import os
await ev("__alpine.sim.state.hour=%s;__alpine.world.setTime(%s)"%(os.environ.get('HR','14'),os.environ.get('HR','14')))
await go(2500)
JOBS=json.load(open("/tmp/jobs.json"))
for n,o,N in JOBS:
    for j in range(N):
        for i in range(N):
            o.update(n=N,i=i,j=j);r=json.loads(await ev(f"__bake({json.dumps(o)})"));open(f'/tmp/t_{n}_{i}{j}.png','wb').write(base64.b64decode(r['u'].split(',')[1]))
    json.dump(r['m'],open(f'/tmp/{n}.json','w'))
