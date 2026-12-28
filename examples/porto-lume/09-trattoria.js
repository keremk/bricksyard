export default function osteria(k) {
  k.section('Trattoria al Sole')
  const b=k.part
  // Back and sides of the dining room
  for(const x of [33,39]) {
    b(59349,71,x,14,6,2)
    b(3009,19,x,14,21)
  }
  for(const x of [33,44]){
    for(const z of [15,19]){
      for(const h of [6,15])b(14716,15,x,z,h)
    }
    for(const h of [6,9,12,15,18,21]){
      if(h===12){
        k.window(x,16,h,288,x===44?3:1,true)
        b(3005,15,x,18,h);b(3005,15,x,18,h+3)
      }else if(h!==15)b(3622,h===6?71:19,x,16,h,1)
    }
  }
  k.door(37,20,6,2)
  for(const x of [33,41]){
    b(15533,71,x,20,6)
    for(const j of [0,3]){
      b(14716,15,x+j,20,9)
      b('3062b',15,x+j,20,18)
    }
    k.window(x+1,20,9,288)
    k.window(x+1,20,15,288)
    b(3010,19,x,20,21)
  }
  for(const z of [14,18]) b(3029,71,33,z,24)
  for(let i=0;i<6;i++) {
    const x=33+2*i,c=i%2?2:15
    b(3020,c,x,20,25,1)
    b(3039,c,x,22,26)
    b('3069b',c,x,22,29)
  }
  k.section('Sunday on the terrace')
  for(const x of [33,37,41]){
    b(3633,0,x,14,25)
    b(3633,0,x,21,26)
  }
  for(const x of [33,44])b(3633,0,x,16,25,1)
  // Two guests flank a bistro table with glassware and a fresh lemon.
  b(3941,70,38,18,25)
  b(3941,70,38,18,28)
  b(3022,15,38,18,31)
  b(2343,47,38,18,32)
  b(2343,47,39,19,32)
  b(6141,14,38,19,32)
  k.person('visitor',35,18,25,3)
  k.person('maker',42,18,25,1)
  // A freestanding red and white parasol with a two-stud core
  for(let h=25;h<40;h+=3)b(3941,70,38,16,h)
  b('4032a',19,38,16,40)
  b('4032a',19,38,16,41)
  b(11213,0,36,14,42)
  for(const [x,z,r,c] of [[38,14,2,15],[38,18,0,15],[36,16,1,320],[40,16,3,320]])b(3039,c,x,z,43,r)
  for(const x of [37,40])for(const z of [15,18])b(54200,4,x,z,43,z===15?2:0)
  b(3003,4,38,16,43)
  b('4032a',14,38,16,46)
}
