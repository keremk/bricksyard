export default function terraces(k) {
  const b=k.part
  k.section('Vaults beneath the hill')
  // Deep, hollow hillside. Cross walls span the two vaults and the upper
  // plates land on several walls apiece. Leave recesses for the arcades.
  for(const x of [0,5,10,16,23,31,37,44,50,55]){
    for(const z of [1,7]) {
      if(x!==0&&x!==55)b(59349,71,x,z,2,1)
      else{
        const r=x===55?3:1
        b(3009,72,x,z,2,r)
        for(const j of [0,4])b('3245c',71,x,z+j,5,r)
        k.window(x,z+2,5,70,r,true)
        b(15254,84,x,z,11,r)
      }
    }
  }
  for(const x of [0,6,12,18,30,36,42,48])b(59349,71,x,13,2,2)
  for(const x of [54,55])b('2453b',71,x,13,2)
  // Recessed landing around the stairs
  b(59349,71,24,13,2,2)
  // Rear elevation with small vaults, brick pilasters and sunken windows
  for(let i=0;i<7;i++){
    const x=i*8
    for(const j of [0,7]){
      b('2453b',71,x+j,0,2)
    }
    for(const j of [1,5]){
      b('3245c',72,x+j,0,2)
      b('3245c',71,x+j,0,8)
      b(98283,i%2?71:72,x+j,0,14)
    }
    b(98283,72,x+3,0,2)
    b('glazed',i%2?70:0,x+3,0,5,2,true)
    b('3245c',71,x+3,0,11)
  }
  for(const x of [0,16,32]){
    b(92438,28,x,0,17)
    b(3027,71,x,8,17)
  }
  b(41539,72,48,0,17)
  b(3036,84,48,8,17)

  k.section('The high terrace')
  for(const x of [12,20,28])for(const z of [0,5,10]){
    for(const y of [18,21]) b(3007,71,x,z,y)
  }
  for(const x of [12,35])for(const z of [2,7])for(const y of [18,21])b(3622,71,x,z,y,1)
  for(const x of [12,24])for(const z of [0,6])b(3028,19,x,z,24)

  k.section('The waterfront')
  for(const x of [10,22,34]){
    for(const z of [14,19,20])b(6112,70,x,z,2)
    for(const j of [0,4,8]){
      b(15533,71,x+j,25,2)
    }
    for(const j of [0,5,11])for(const z of [15,21])b(3010,71,x+j,z,2,1)
    for(const z of [14,20])b(3028,19,x,z,5)
  }
  // The wide central stair rises two plates at each tread.
  for(let i=0;i<8;i++) {
    const z=19-i,start=z>=14?6:18,end=8+i*2
    let y=start
    while(y<end-3) { b(3010,71,26,z,y);y+=3 }
    while(y<end-1) b(3710,28,26,z,y++)
    b(2431,15,26,z,y)
  }
}
