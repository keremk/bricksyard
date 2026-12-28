export default function gardens(k) {
  const b=k.part
  k.section('Cypress walk')
  function cypress(x,z,y,tiers){
    // Wind-shaped skirts alternate direction, tied by plates across the core.
    for(let i=0;i<2;i++)b(3941,70,x,z,y+3*i)
    let h=y+6
    for(let i=0;i<tiers;i++){
      const r=i%2
      b(3020,2,x-1+r,z-r,h,r)
      for(let j=0;j<2;j++){
        if(r===0){
          b(60481,288,x-1,z+j,h+1,1)
          b(60481,288,x+1,z+j,h+1,3)
        }else{
          b(60481,288,x+j,z-1,h+1,2)
          b(60481,288,x+j,z+1,h+1)
        }
      }
      h+=7
    }
    b(3022,2,x,z,h)
    for(let i=0;i<2;i++)b(3004,288,x+i,z,h+1,1)
    for(let i=0;i<2;i++)b(59900,2,x+i,z+i,h+4)
  }
  cypress(21,5,25,5)
  cypress(12,10,25,3)
  cypress(47,12,18,3)
  cypress(52,15,12,4)
  cypress(48,18,12,3)
  cypress(7,14,12,3)

  k.section('Lemon grove')
  function lemon(x,z,y,n){
    for(let i=0;i<n;i++)b(3941,70,x,z,y+i*3)
    const h=y+3*n
    b(3031,10,x-1,z-1,h)
    for(const [u,v,r] of [[-1,-1,2],[2,-1,3],[2,2,0],[-1,2,1]]){
      const X=x+u,Z=z+v
      b(32607,r%2?10:2,X-Number(r===1||r===2),Z-Number(r>1),h+1,r)
      b(6141,r%2?14:25,X,Z,h+2)
    }
    b(3022,2,x,z,h+1)
    b(3003,2,x,z,h+2)
    for(const [u,v,r] of [[0,0,2],[1,0,3],[1,1,0],[0,1,1]]){
      b(32607,r%2?288:10,x+u-Number(r===1||r===2),z+v-Number(r>1),h+5,r)
    }
    b(6141,14,x+1,z,h+6)
    b(6141,14,x,z+1,h+6)
  }
  lemon(52,23,12,3)
  lemon(2,14,12,4)
  lemon(31,11,25,3)
}
