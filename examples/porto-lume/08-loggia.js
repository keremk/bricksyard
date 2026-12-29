export default function loggia(k) {
  const b=k.part
  k.section('Fishermen’s arcade')
  for(const x of [10,23]){
    b(59349,71,x,15,6,x===10?1:3)
    b(3009,19,x,15,21,1)
  }
  for(const x of [10,11,16,17,22,23]){
    for(const z of [14,21]){
      b('3062b',71,x,z,6)
      b(14716,15,x,z,9)
      if(z===14||x===10||x===23){
        b('3062b',71,x,z,18)
        b('3062b',19,x,z,21)
      }
    }
  }
  for(const x of [11,17]){
    b(15254,84,x,21,18)
    for(const j of [1,3]){
      b('3245c',70,x+j,14,6)
      k.window(x+j,14,12,288,0,true)
      k.window(x+j,14,18,288,0,true)
    }
  }
  // Two little stalls under the arcades. Crates of lemons and tomatoes.
  for(const x of [12,18]){
    b(3010,70,x,20,6)
    b(3710,28,x,20,9)
    for(let i=0;i<4;i++)b(6141,x===12?(i===0?2:14):(i===3?2:4),x+i,20,10)
  }
  k.person('merchant',13,18,6)
  k.person('host',19,18,6)
  for(const x of [10,23])b(3460,15,x,14,24,1)
  for(const z of [14,18])b(3029,71,11,z,24)

  k.section('The striped awning')
  // Each stripe underlaps the upper balcony by two studs.
  for(let i=0;i<6;i++) {
    const x=11+i*2,c=i%2?15:4
    b(3020,c,x,20,25,1)
    b(3039,i%2?15:320,x,22,26)
    b('3069b',i%2?15:320,x,22,29)
  }
  for(const x of [11,15,19])b(3633,0,x,21,26)
  for(const x of [11,22])for(const color of [2,4])b(24866,color,x,20,color===2?26:27)

  k.section('The coral apartment')
  for(let i=0;i<5;i++){
    const y=25+3*i
    for(const x of [11,22])b(3010,25,x,15,y,1)
    if(i%2)for(const x of [11,15,19])b(3010,84,x,14,y)
    else for(const x of [11,17])b(3009,84,x,14,y)
    if(i===0){
      for(const x of [11,15,19])b(3010,25,x,19,y)
    }
  }
  for(const x of [11,15,19]){
    for(const j of [0,3])b(14716,15,x+j,19,28)
    b('tall',70,x+1,19,28,0,true)
  }
  for(const x of [11,15,19])b(3010,25,x,19,37)
  // The plate starting at 16 spans both halves of the rear wall.
  for(const x of [10,16,20])b(3032,19,x,14,40,1)
  b(3795,19,14,14,40,1)
  for(const x of [11,22])b(3004,25,x,16,41,1)
  const ridge=k.roof(320,10,14,41,14,6)
  for(const x of [10,14,18])b(87079,70,x,16,ridge)
  b(3003,84,22,16,ridge)
  b(3022,15,22,16,ridge+3)
  b('3062b',70,22,16,ridge+4)
}
