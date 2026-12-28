import type { Navigation } from '../render/navigation.ts'

// The little view cube uses the same camera basis as the real scene. Its faces
// are clickable even after an orbit, when their positions have traded places.
export function cube(nav:Navigation) {
  const b=nav.camera.matrixWorld.elements
  const toScreen=(x:number,y:number,z:number)=>[48+(b[0]*x+b[1]*y+b[2]*z)*24,46-(b[4]*x+b[5]*y+b[6]*z)*24]
  const faces=[
    ['front',[[-1,1,1],[1,1,1],[1,-1,1],[-1,-1,1]],b[10]],
    ['right',[[1,1,1],[1,1,-1],[1,-1,-1],[1,-1,1]],b[8]],
    ['left',[[-1,1,-1],[-1,1,1],[-1,-1,1],[-1,-1,-1]],-b[8]],
    ['back',[[1,1,-1],[-1,1,-1],[-1,-1,-1],[1,-1,-1]],-b[10]],
    ['top',[[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]],b[9]]
  ] as const
  let html='<svg viewBox="0 0 96 92" width="100%" height="100%">'
  for(const [name,pts,visibility] of faces){
    if(visibility<=.001)continue
    const points=pts.map(([x,y,z])=>toScreen(x,y,z))
    const [a,c,,d]=points
    const [u,v]=[(c[0]-a[0])/48,(c[1]-a[1])/48]
    const [r,s]=[(d[0]-a[0])/48,(d[1]-a[1])/48]
    const transform=`matrix(${u} ${v} ${r} ${s} ${a[0]} ${a[1]})`
    html+=`<g role="button" class="${name}" data-view="${name}" aria-label="${name} view" tabindex="0">
      <polygon points="${points.map(p=>p.join(',')).join(' ')}"/>
      <text x="24" y="27.5" transform="${transform}" text-anchor="middle">${name.toUpperCase()}</text></g>`
  }
  return html+'</svg>'
}
