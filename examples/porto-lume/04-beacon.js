export default function beacon(k) {
  k.section('Faro della Punta')
  const b=k.part
  // Six-stud keeper's entrance and a splayed footing
  for(const x of [2,7])for(const y of [12,21])b(14716,15,x,23,y)
  k.door(3,23,12,70)
  for(const x of [2,7]) {
    for(let i=0;i<6;i++)b(3010,15,x,19,12+3*i,1)
  }
  for(let i=0;i<6;i++)b(3009,i<1?71:15,2,18,12+3*i)
  for(let j=0;j<3;j++)b(3795,71,2,18+2*j,30)
  for(const [z,r] of [[18,2],[22,0]])for(const x of [2,4,6])b(3039,15,x,z,31,r)
  for(const [x,r] of [[2,1],[6,3]])b(3039,15,x,20,31,r)
  b(3003,15,4,20,31)
  k.section('The lantern gallery')
  for(let i=0;i<8;i++){
    const c=[4,4,15,15,15,4,4,15][i],y=34+3*i
    if(i===2||i===3){
      b(3010,15,3,19,y)
      for(const x of [3,6])b(3622,15,x,20,y,1)
      if(i===2)k.window(4,22,y,0)
    }else{
      for(let j=0;j<2;j++)b(3001,c,3+(i%2)*2*j,19+(1-i%2)*2*j,y,i%2)
    }
  }
  for(let j=0;j<3;j++)b(3795,0,2,18+2*j,58)
  for(const [x,z,r] of [[3,18,0],[3,23,0],[2,19,1],[7,19,1]])b(3633,0,x,z,59,r)
  for(const x of [2,7])for(const z of [18,23]) {
    b('3062b',0,x,z,59)
    b(6141,297,x,z,62)
  }
  b(60474,0,3,19,59)
  for(let y=60;y<69;y+=3){
    b(3941,47,4,20,y,0,true)
    for(const x of [3,6])b('3062b',0,x,20,y)
  }
  b(60474,0,3,19,69)
  b('4032a',70,4,20,70)
  b('30367c',15,4,20,71)
}
