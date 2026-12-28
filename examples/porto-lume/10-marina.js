export default function waterfront(k){
  const b=k.part
  k.section('Pontile Vecchio')
  for(const z of [26,30,34])for(const x of [14,17]){
    b('3062b',70,x,z,2)
  }
  for(const x of [14,16])b(3832,70,x,26,5,1)
  for(let i=0;i<10;i++){
    const z=26+i
    if([0,4,8].includes(i)){
      for(const x of [14,17]){
        b('3062b',70,x,z,6)
        b(98138,19,x,z,9)
      }
      b('3069b',84,15,z,6)
    }else if(i===6)b(3710,84,14,z,6)
    else b(2431,i%3===0?70:84,14,z,6)
  }
  k.person('elder',15,32,7)
  b(2489,70,10,24,6)

  k.section('La Stella · the fishing boat')
  // Tapered hull with a dark rubbing strip and a small wheelhouse.
  for(const z of [33,35])b(3034,1,4,z,2)
  for(const z of [33,36])b(3460,272,4,z,3)
  b(3832,70,3,34,3)
  for(const z of [33,36]){
    b(3009,15,5,z,4)
    for(const [x,r] of [[3,1],[11,3]])b('3040b',15,x,z,4,r)
    b(3710,4,6,z,7)
  }
  for(const x of [3,12])b('3004',15,x,34,4,1)
  b(3020,19,4,34,4)
  k.person('smith',5,34,5)
  b(3020,19,8,34,4)
  for(const x of [8,10]){
    for(const z of [34,35])k.window(x,z,5,70,0,true)
  }
  b(3020,15,8,34,11)
  b(6141,4,9,34,12)
  b('3062b',0,10,34,12)
  b(6141,15,10,34,15)

  k.section('Vela Bianca · the sailboat')
  for(const z of [31,33]){
    b(3034,272,34,z,2)
    b(z===31?43722:43723,0,31,z,2,1)
    b(z===31?43723:43722,0,42,z,2,3)
  }
  for(const z of [31,34]){
    b(3460,272,34,z,3)
    b(3008,15,34,z,4)
    b(4162,70,34,z,7)
  }
  b(91988,70,31,32,3)
  for(const x of [32,42]) {
    b(3003,15,x,32,4)
    b(3022,19,x,32,7)
  }
  b(3034,19,34,32,4)
  // Two raked sails built from slopes. Tied into a two-stud mast.
  b(3034,15,34,32,5)
  b(3034,70,34,32,6)
  b(3460,70,34,33,7)
  b(3460,70,34,32,7)
  for(let i=0;i<6;i++){
    const h=8+i*3
    b(3004,70,39,32,h,1)
    if(i<5){
      b('3040b',15,33+i,33,h,1)
      if(i<4)k.brick(15,35+i,33,h,4-i,1)
    }else b(3005,15,38,33,h)
    if(i<3){
      b('3040b',15,42-i,32,h,3)
      if(i<2)k.brick(15,40,32,h,2-i,1)
    }else if(i===3)b(3005,15,40,32,h)
  }
  b(3023,70,38,33,26)
  b(3023,70,39,32,27,1)
  b('flag',4,39,32,28)
}
