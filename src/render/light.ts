import * as T from 'three';
import type { LightLevel, V } from '../project/format.ts';

// Only the reflections see this set. The same cards light the catalog and table.
// Bright, narrow windows leave long specular streaks on the polished studs.
export function makeWorkshopReflections(renderer: T.WebGLRenderer) {
  const studio = new T.Scene();
  const panel = new T.PlaneGeometry();
  const surfaces: T.MeshBasicMaterial[] = [];
  function card(pos: V, w: number, h: number, tint: number, power: number, tilt = 0) {
    const paint = new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(power) });
    const plane = new T.Mesh(panel, paint);
    plane.position.set(...pos);
    plane.scale.set(w, h, 1);
    plane.lookAt(0, 0, 0);
    plane.rotateZ(tilt);
    studio.add(plane);
    surfaces.push(paint);
  }
  studio.background = new T.Color(0x30291e);
  card([0, -14, 0], 39, 39, 0x644833, 0.8);
  card([-7, 10, -10], 21, 8, 0xc3d7ff, 1.3);
  card([10, 8, 2], 14, 11, 0xffddb5, 1.25);
  card([-16, 3, 6], 12, 14, 0xecdac7, 0.52);
  // A skylight, a pair of incandescent tubes and windows with mullions.
  card([0, 9, 0.2], 11, 3.8, 0xffeed9, 3.7);
  card([6, 7, -4], 12, 0.48, 0xffd5a5, 26);
  card([-6, 6, -5], 8, 0.39, 0xffedd7, 23);
  card([0.5, 4, 8], 14, 0.37, 0xffedcd, 14);
  card([8, 3, 3], 0.48, 6.8, 0xffe6c6, 19);
  for (let i = 0; i < 4; i++) {
    card([6.7, 4.4, 6.1 - i * 1.41], 1.08, 4.7, 0xffe0b0, 8);
    card([-7, 2.4, 3.2 - i * 0.94], 0.67, 2.832, 0xfff8ec, 5);
    card([i * 1.8 - 3, 3, -7], 1.57, 3.9, 0xc5d6ff, 5.7);
  }
  card([-7.75, 1.82, -5.3], 4.6, 1.49, 0xffddbe, 14.4);
  card([5, 0.744, 7], 3.7, 1.156, 0xffd69f, 4.6);
  card([1, 0.4, 6], 8, 1, 0x72583b, 0.4);
  card([7.5, 1.92, -3.1], 6.9, 0.18, 0xffd1a2, 21);
  const pm = new T.PMREMGenerator(renderer);
  const map = pm.fromScene(studio, 0, 0.1, 80).texture;
  pm.dispose();
  panel.dispose();
  surfaces.forEach((m) => m.dispose());
  return map;
}


const looks = {
  day:{sun:[0xfff1de,3.15],fill:[0xd8eaff,0xe1e6f4,1.15],side:[0xf3f4ff,0.93],reflections:0.48,
    fog:0xe6e6e2,ground:0xfafdfb,exposure:1.04,density:0.00031},
  studio:{sun:[0xfffdfb,2.38],fill:[0xe2edff,0xd3caca,1.6],side:[0xfdfbff,1.12],reflections:0.88,
    fog:0xe0e8ec,ground:0xedf2f5,exposure:1.02,density:0.00012},
  dusk:{sun:[0xadc2ff,0.92],fill:[0x91aaff,0x897494,0.54],side:[0xef9d63,0.41],reflections:0.23,
    fog:0x263451,ground:0x2d3b5f,exposure:1.09,density:0.00082},
} as const
export const exposure=(look:LightLevel)=>looks[look].exposure

export function lighting(scene:T.Scene,renderer:T.WebGLRenderer) {
  const sun=new T.DirectionalLight()
  const fill=new T.HemisphereLight()
  const side=new T.DirectionalLight()
  side.position.set(6,3,-7)
  sun.castShadow=true
  const n=Math.min(renderer.capabilities.maxTextureSize,3072)
  sun.shadow.mapSize.set(n,n)
  sun.shadow.bias=-0.000047
  sun.shadow.normalBias=0.024
  sun.shadow.radius=1.28
  scene.add(sun,sun.target,fill,side)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  scene.environment=makeWorkshopReflections(renderer)
  scene.environmentRotation.y=1.36
  const fog=new T.FogExp2(0xe6e6e2)
  scene.fog=fog
  scene.background=fog.color
  let look:LightLevel='day'
  function set(level:LightLevel) {
    look=level
    const sky=looks[level]
    sun.color.set(sky.sun[0])
    sun.intensity=sky.sun[1]
    fill.color.set(sky.fill[0])
    fill.groundColor.set(sky.fill[1])
    fill.intensity=sky.fill[2]
    side.color.set(sky.side[0])
    side.intensity=sky.side[1]
    scene.environmentIntensity=sky.reflections
    fog.color.set(sky.fog)
    fog.density=sky.density
    return sky.ground
  }
  function frame(center:T.Vector3,radius:number) {
    const n=Math.max(9,radius)
    const cam=sun.shadow.camera
    Object.assign(cam,{left:-n,right:n,bottom:-n,top:n,near:1,far:n*5})
    cam.updateProjectionMatrix()
    sun.target.position.copy(center)
    sun.position.set(-.81,1.52,.38).normalize().multiplyScalar(n*2).add(center)
    renderer.shadowMap.needsUpdate=true
  }
  function workDistance(studs:number){
    fog.density=looks[look].density*160/Math.max(160,studs)
  }
  set('day')
  return {set,frame,workDistance}
}
