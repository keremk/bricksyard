export default function campanile(k){
  k.section('Campanile di San Luca')
  const b=k.part
  // Six-stud shaft and a stone door surround, tied at the cornices.
  for(let f=0;f<3;f++){
    const h=25+f*19
    for(const x of [14,19]) {
      for(let j=0;j<6;j++){
        const a=h+3*j
        if(f&&j>0&&j<4){
          for(const z of [5,8])if(j===1)b(14716,15,x,z,a)
          if(j===1)b('tall',19,x,6,a,x===19?3:1,true)
        }else b(3010,j===0?84:19,x,5,a,1)
      }
    }
    for(const z of [4,9]){
      for(const x of [14,19])for(let i=0;i<2;i++)b(14716,15,x,z,h+i*9)
      if(!f&&z===9)k.door(15,z,h,70)
      else{
        b(3010,84,15,z,h)
        for(const x of [15,18])b(14716,28,x,z,h+3)
        b('tall',70,16,z,h+3,z===4?2:0,true)
        b(6182,71,15,z,h+12)
      }
    }
    for(const X of [14,19])b(3666,15,X,4,h+18,1)
    for(const z of [4,9])b(3710,15,15,z,h+18)
  }
  k.section('The golden bell')
  b(41539,72,13,3,82)
  for(const z of [4,9]){
    for(const x of [14,19])b(14716,15,x,z,83)
    b(15254,84,14,z,92)
  }
  for(const x of [14,19]){
    for(const z of [5,8])b(14716,15,x,z,83)
    b(6182,71,x,5,92,1)
  }
  // Transparent drum inside the open belfry supports the gold rim.
  b(3941,47,16,6,83)
  b('4032a',14,16,6,86)
  b(3003,14,16,6,87)
  for(const x of [16,17])for(const z of [6,7])b(6141,297,x,z,90)
  b('4032a',14,16,6,91)
  b(3941,70,16,6,92)
  b(3941,70,16,6,95)
  b(41539,72,13,3,98)
  // Four pitched hips. Each row retreats by one stud on every side.
  for(let i=0;i<3;i++){
    const left=13+i,back=3+i,n=8-2*i,y=99+3*i
    for(const [dx,dz,r] of [[0,0,2],[0,n-2,1],[n-2,0,3],[n-2,n-2,0]])b(3045,70,left+dx,back+dz,y,r)
    for(let j=2;j<n-2;j+=2){
      b(3039,320,left+j,back,y,2)
      b(3039,320,left+j,back+n-2,y)
      b(3039,320,left,back+j,y,1)
      b(3039,320,left+n-2,back+j,y,3)
    }
  }
  b('4032a',14,16,6,108)
  b('30367c',15,16,6,109)
}
