// Stackable Mediterranean elevations. The two exposed sides do not depend on
// neighboring houses. Each front sill projects past the stucco by one stud.
export function casa(k,opts) {
  const {name,x,z,y,w=10,color,casing=288,shutter=70,roof=320,levels=2,wall=19,balcony=1,
    door=0,blossom=4,chimney=true,side='both',offset=0}=opts
  const p=k.part,front=z+7
  const turnCorner=i=>i===2&&side==='both'
  k.section(name)
  function course(c,start,row,h,n){k.brick(c,start,row,h,n,1)}
  function rear(f,h,high){
    // Full-height window and color-blocked stucco on the street behind.
    const cx=x+w/2-1
    for(let i=0;i<high/3;i++){
      const hh=h+i*3
      if(i===1||i===2){
        const inset=Number(turnCorner(i))
        for(const a of [x+inset,cx+2])course(wall,a,z,hh,w/2-1-inset)
        if(i===1)k.window(cx,z,hh,casing,2,f%2===1)
      }else course(i===high/3-1?15:wall,x,z,hh,w)
    }
  }
  function flank(h,high,X,r,show){
    if(show===false&&high===15){p(59349,71,X,z+1,h,r);return}
    for(let i=0;i<high/3;i++){
      const v=h+i*3
      if((i===1||i===2)&&show){
        // The middle course wraps around the rear window on both sides.
        if(turnCorner(i))p(3622,wall,X,z,v,1)
        else p(3004,wall,X,z+1,v,1)
        p(3004,wall,X,z+5,v,1)
        if(i===1)k.window(X,z+3,v,casing,r,true)
      }else k.brick(i===high/3-1?15:wall,X,z+1,v,1,6)
    }
  }
  function opening(h,f){
    const sill=h+3
    const flower=f%2?blossom:15
    const pane=f%2===0&&offset?'tall':'glazed'
    // Tie the two bays together on upper stories and under balconies.
    const shared=w===10&&(f>0||f===balcony)
    if(shared)p(3034,15,x+1,front,sill)
    for(const a of [x+1,x+w-5]){
      if(!shared)p(3020,15,a,front,sill)
      if(pane==='glazed'){
        k.window(a+1,front,sill+1,casing,0,true)
        p(3004,color,a+1,front,sill+7)
      }else p('tall',casing===272?322:19,a+1,front,sill+1,0,true)
      for(const j of [0,3])p(14716,shutter,a+j,front,sill+1)
      if(f===balcony){
        p(3633,0,a,front+1,sill+1)
      }else{
        p(3023,2,a+1,front+1,sill+1)
        p(24866,flower,a+1,front+1,sill+2)
        p(24866,f===0?blossom:15,a+2,front+1,sill+2)
      }
    }
    for(const [a,n] of [[x,1],[x+5,w-10],[x+w-1,1]]){
      if(n===0)continue
      k.plate(15,a,front,sill,n,1)
      k.wall(color,a,front,sill+1,n,3)
    }
  }
  let h=y
  for(let f=0;f<levels;f++){
    const entry=!!door&&f===0,high=entry?18:15
    rear(f,h,high)
    for(const [X,r,key] of [[x,1,'west'],[x+w-1,3,'east']])
      flank(h,high,X,r,side==='both'||side===key)
    if(entry){
      const a=x+w/2-2
      k.door(a,front,h,door)
      for(const u of [x,a+4]){
        const n=(w-4)/2
        course(71,u,front,h,n)
        for(let i=0;i<5;i++)course(i===4?15:color,u,front,h+3+i*3,n)
      }
      h+=18
    }else{
      course(color,x,front,h,w)
      opening(h,f)
      course(color,x,front,h+13,w)
      // One plate under the rear and sides evens the sill overhang.
      for(const X of [x,x+w-1])p(3666,15,X,z+1,h+15,1)
      k.plate(15,x,z,h+15,w,1)
      h+=16
    }
    // A bonded ring ties the independent elevations together at every story.
    if(f<levels-1){
      for(const X of [x,x+w-1])p(3460,15,X,z,h,1)
      for(const Z of [z,front])k.plate(15,x+1,Z,h,w-2,1)
      h++
    }
  }
  // White soffit under the eaves and a terracotta roof with a tiled spine
  const left=x-1,W=w+2
  for(const dz of [0,4]) k.plate(71,left,z+dz,h,W,4)
  h++
  for(const X of [x,x+w-1]){
    p(3010,wall,X,z+2,h,1)
    p(3004,wall,X,z+3,h+3,1)
  }
  const ridge=k.roof(roof,left,z,h,W,8)
  for(let i=0;i<W;i+=2){
    if(chimney&&i===W-4){
      p(3003,84,left+i,z+3,ridge)
      p(3022,15,left+i,z+3,ridge+3)
      p(3062+'b',70,left+i,z+3,ridge+4)
      p(3062+'b',70,left+i+1,z+3,ridge+4)
    }else p('3068b',70,left+i,z+3,ridge)
  }
  return ridge+1
}
