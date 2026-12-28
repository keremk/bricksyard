export default function villa(k) {
  k.section('Villa degli Aranci')
  const b=k.part
  // A narrower three-story villa. The two upper loggias open to the sea.
  for(let f=0;f<3;f++){
    const y=18+f*19
    for(const x of [48,53]){
      if(x===48){
        b(59349,71,x,3,y,1)
        b(3009,191,x,3,y+15,1)
      }else for(let j=0;j<6;j++){
        if(j===2||j===3){
          b(3004,25,x,3,y+j*3,1)
          b(3004,25,x,7,y+j*3,1)
          if(j===2)k.window(x,5,y+6,288,3,true)
        }else b(3009,j===0?15:191,x,3,y+j*3,1)
      }
    }
    for(let i=0;i<6;i++)b(3009,i===5?15:191,48,2,y+i*3)
    if(!f){
      for(const x of [48,53])for(const h of [y,y+9])b(14716,15,x,9,h)
      k.door(49,9,y,2)
    }else{
      b(3009,191,48,9,y)
      for(const x of [48,53]) {
        b(14716,15,x,9,y+3)
        b('3062b',15,x,9,y+12)
        b('3062b',15,x,9,y+15)
      }
      for(const x of [49,51]){
        b('tall',70,x,9,y+3,0,true)
        b('3245c',4,x,9,y+12)
      }
    }
    for(const x of [48,53])b(3460,15,x,2,y+18,1)
    b(3710,15,49,2,y+18)
    if(f<2) {
      b(3020,15,49,9,y+18)
      b(15332,15,49,10,y+19)
    }else b(3710,15,49,9,y+18)
  }
  b(41539,72,47,2,75)
  for(const x of [48,53]){
    b(3010,25,x,4,76,1)
    b(3004,25,x,5,79,1)
  }
  const ridge=k.roof(70,47,2,76,8,8)
  for(const x of [47,49,51,53])b('3068b',84,x,5,ridge)
}
