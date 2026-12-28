export default function tide(k) {
  k.section('Ripples in the harbor')
  const b=k.part
  // A continuous deep-blue lip, then staggered stretches of aquamarine
  // and transparent caps. Break up the reflection around hulls and rocks.
  for(let x=0;x<56;x+=8)b(4162,272,x,39,2)
  for(const [x,z,r] of [[0,33,1],[55,33,1],[19,27,0],[24,28,2],[5,30,0],
    [24,36,2],[41,36,2],[29,34,2],[29,31,3],[47,34,0],[11,29,1],[48,37,2]]){
    if(k.can(k.id(25269,15),x,z,2,r))b(25269,15,x,z,2,r)
  }
  for(const [x,z] of [[1,32],[3,30],[4,32],[5,31],[7,32],[9,31],[11,30],
    [13,35],[11,37],[17,36],[23,28],[23,36],[27,35],[30,31],[31,34],[34,30],[46,34],
    [44,35],[45,31],[47,32],[50,32],[52,33],[54,33],[46,30],[2,28],[6,29]]){
    if(k.can(k.id(6141,15),x,z,2))b(6141,15,x,z,2)
  }
  const choices=[
    [69729,321],[2431,322],[2431,41],['3069b',41],['3069b',3],[2431,41],[2431,322],[6636,272]
  ]
  for(let z=26;z<39;z++){
    for(let x=0;x<56;){
      const key=(x*31+z*13+x*z*17)%47
      if(k.top(x,z)>2||key%9===0){x++;continue}
      const i=key%choices.length
      let span=1
      for(const j of [i,key%2?2:1,3+(key%3===0?1:0)]){
        const [code,c]=choices[j]
        if(c===272&&z<35||code===69729&&z===38)continue
        const id=k.id(code,c),{w}=k.info(id)
        if(x+w>56||!k.can(id,x,z,2))continue
        k.put(id,x,z,2)
        span=w
        break
      }
      x+=span
    }
  }
}
