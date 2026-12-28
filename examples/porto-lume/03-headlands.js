export default function rock(k) {
  const b=k.part
  k.section('The sea caves')
  // Two real arch mouths, with open water underneath the lintels.
  for(const [x,z] of [[1,25],[47,26]]){
    const shift=z-25
    for(const i of [0,6]){
      b(3003,72,x+i,z-1,2)
      b(3003,72,x+i,z-3,2)
      b(3003,71,x+i,z-3,5)
      b(3003,71,x+i,z-3,8)
    }
    for(const j of [z,z-1])b(16577,71,x,j,5)
    for(const i of [0,2,4,6]){
      b(3001,72,x+i,14,2,1)
      b(3001,71,x+i,18,2,1)
      for(const y of [5,8])b(3007,71,x,14+i,y)
    }
    if(shift)for(const y of [2,5,8])b(3008,72,x,22,y)
    b(3036,71,x,14,11)
    b(3036,shift?28:71,x,20,11)
    if(shift)b(3460,28,x,z,11)
  }
  k.section('Limestone outcrops')
  // The rock seam follows the harbor. Each slope's high end faces inland.
  function ledge(x,z,r,c=72,n=2){
    if(n===1){b(3039,c,x,z,2,r);return}
    if(n===2)b(3003,c,x,z,2)
    if(n===3){b(3003,72,x,z,2);b(3003,c,x,z,5)}
    b(3039,n===2?71:c,x,z,n===2?5:8,r)
  }
  for(const [x,z,c,n] of [[0,26,72,3],[2,26,71,1],[6,26,72,2],[8,26,71,3],
    [1,28,72,1],[7,28,72,1],[9,28,71,2],[0,30,71,1],[4,29,71,1],
    [46,27,72,3],[48,27,71,1],[52,27,72,2],[54,27,71,3],[45,29,71,1],
    [47,29,72,2],[49,30,71,1],[51,29,72,1],[53,29,72,3],[54,31,71,1],[51,31,72,2],[48,32,72,1]]){
    ledge(x,z,0,c,n)
  }
  // Narrow, faceted edges on the exposed outer walls.
  for(const [x,stop,r] of [[0,26,1],[9,26,3],[46,26,1],[55,26,3]]){
    for(let z=14;z<stop;z+=2){
      b(98283,(x+z)%3?72:71,x,z,2,1)
      b('3245c',(x+z)%4?71:72,x,z,5,1)
    }
    for(let z=14;z<stop;z+=2){
      if(z%6===0)b('3040b',71,x,z,11)
      else b(54200,z%4?326:72,x,z,11,r)
    }
  }
  // A stair to the eastern footpath
  for(let i=0;i<3;i++){
    const x=43+i
    let y=6
    if(i>0){b(3010,71,x,21,y,1);y+=3}
    while(y<7+i*2)b(3710,28,x,21,y++,1)
    b(2431,15,x,21,y,1)
  }
}
