import { Board } from '../build/board.ts'
import { item, sku } from '../catalog/parts.ts'
import { blank, type Piece } from '../project/format.ts'

// All dimensions below are studs (x, z) and plates (y). Front faces south (+z).
// Authoring helpers only emit the same editable placements as the workbench.
export function alderwick(){
  const set=blank('Alderwick Castle',2500)
  const board=new Board()
  set.shots=[
    {name:'Village square',center:[28,4,24],offset:[-4,38,21]},
    {name:'At the gate',center:[28,6,43],offset:[12,10,37]},
    {name:'Royal lookout',center:[16,21,13],offset:[13,11,45]},
  ]
  set.stages=[]
  const step=(title:string)=>set.stages.push(title)
  const place=(id:string,x:number,z:number,y:number,r=0)=>{
    const p:Piece={id:set.pieces.length+1,item:id,x,z,y,r,stage:set.stages.length-1}
    const {error}=board.inspect(p)
    if(error)throw Error(`${set.stages.at(-1)} #${p.id} ${item(id).name} at ${x} ${z} ${y}: ${error}`)
    board.insert(p)
    set.pieces.push(p)
  }
  const b=(code:string,c:number,x:number,z:number,y:number,r=0)=>place(sku(code,c),x,z,y,r)
  const stone=71, slate=72, wood=70, roof=272, cream=19, forest=2, red=320
  const lines=['','3005','3004','3622','3010','','3009','','3008','','6111']
  const double=['','','3003','3002','3001','','2456','','3007']
  const deck=['','','3022','3021','3020','','3795','','3034','','3832','','2445']
  // Alternate running bonds on every course. Long runs leave enough studs on
  // both sides of each seam to fasten the next story.
  function run(length:number,c:number,x:number,z:number,y:number,r=0,type=lines) {
    b(type[length],c,x,z,y,r)
  }
  function kit(code:string,c:number,x:number,z:number,y:number,r=0){
    place(code+':'+c,x,z,y,r)
  }

  step('Interlocking base')
  for(const x of [0,16,32]){
    for(const z of [0,16,32])b('91405',stone,x,z,0)
    b('92438',slate,x,48,0)
    b('92438',slate,48,x,0,1)
  }
  b('41539',slate,48,48,0)
  for(const x of [4,20,36]){
    for(const z of [4,20])b('91405',forest,x,z,1)
    b('92438',forest,x,36,1)
  }
  for(const k of [0,12,24,36]){
    b('3029',321,k,0,1)
    for(const x of [0,52])b('3029',321,x,k+4,1,1)
  }
  for(const x of [48,52])for(const z of [0,2])b('3020',321,x,z,1)
  for(const x of [4,40])for(const z of [44,48,52])b('3029',321,x,z,1)
  for(const x of [16,32]){
    for(const dx of [0,4])b('3029',321,x+dx,44,1,1)
  }
  for(const x of [0,52])for(const z of [52,54])b('3020',321,x,z,1)

  step('Moat & drawbridge')
  // Currents run parallel to each bank. Scattered clear tiles and darker pools
  // break up reflections without filling the whole moat with single studs.
  function ripple(x:number,z:number,r:number,k:number){
    if((z===44&&(x===0||x===6||x===12||x===38||x===44||x===50))||
        (z===46&&(x===6||x===44))) {
      b('3795',28,x,z,2)
      return
    }
    if((z===44||z===46)&&(x===18||x===32)&&r===0){
      b('3795',slate,x,z,2)
      return
    }
    const t=(k*37+13)%17
    const off=(n:number,side=0)=>[x+(r?side:n),z+(r?n:side)] as const
    if(t===3||t===8||t===16){
      b('87079',272,...off(0),2,r)
      b('3068b',272,...off(4),2,r)
    }else if(t===4||t===9||t===0) {
      for(const row of [0,1]){
        b('2431',row===0?41:322,...off(row*2,row),2,r)
        b('3069b',row===1?41:3,...off((1-row)*4,row),2,r)
      }
    }else b('69729',321,x,z,2,r)
  }
  let wave=0
  for(const z of [0,2]){
    for(let x=0;x<54;x+=6)ripple(x,z,0,wave++)
    b('3068b',272,54,z,2)
  }
  for(const x of [0,2,52,54]){
    for(let z=4;z<40;z+=6)ripple(x,z,1,wave++)
    b('87079',272,x,40,2,1)
  }
  for(const z of [44,46,48,50,52,54])for(const x of [0,6,12,18,32,38,44,50])ripple(x,z,0,wave++)
  place('drawbridge',24,44,1)

  step('Gatehouse foundations')
  for(const y of [2,5]) {
    for(const x of [19,25,31])for(let n=0;n<6;n+=2)
      b('2456',y===2?slate:stone,x+(y===2?n:0),38+(y===2?0:n),y,y===2?1:0)
  }
  for(const x of [19,25,31])b('3958',slate,x,38,8)
  for(const x of [19,31])b('3958',slate,x,38,9)
  for(const x of [25,27,29])b('3795',wood,x,38,9,1)
  // Corbel the first row over the water. Leave a stud free for the hinge's swing.
  for(const x of [25,27,29]) {
    // final approach is added to the studded landing
    b('26603',wood,x,42,10,1)
  }
  // Seven stepped courses from the main street to the raised threshold.
  for(let n=0;n<7;n++) {
    let len=7-n
    const z=31+n
    if(len>=4)b('3032',stone,25,z,2+n)
    len%=4
    if(len>=2)b('3795',stone,25,38-len,2+n)
    if(len%2)b('3666',stone,25,37,2+n)
  }
  for(let n=0;n<7;n++)b('6636',n%2?stone:28,25,31+n,3+n)

  function pavilion(x:number,z:number,y:number,n:number,steep=true) {
    // Concentric hip slopes. The four studs at the apex are tied together
    // by a single cap. Each steeper hip bears on the preceding course.
    for(let d=n;d>=4;d-=2,x++,z++) {
      const high=d===4&&steep
      const end=d-2
      for(const [a,f,r] of [[0,0,2],[end,0,3],[0,end,1],[end,end,0]])
        b(high?'3685':'3045',roof,x+a,z+f,y,r)
      for(let j=2;j<end;j+=2){
        b('3039',roof,x+j,z,y,2)
        b('3039',roof,x+j,z+end,y)
        b('3039',roof,x,z+j,y,1)
        b('3039',roof,x+end,z+j,y,3)
      }
      y+=high?9:3
    }
    b('3022',roof,x,z,y)
    return y+1
  }
  function merlon(x:number,z:number,y:number,r=0){
    b('3004',stone,x,z,y,r)
    b('3023',slate,x,z,y+3,r)
  }
  function torch(x:number,z:number,y:number){
    b('3062b',0,x,z,y)
    b('6141',297,x,z,y+3)
    b('3005',47,x,z,y+4)
    b('59900',0,x,z,y+7)
    b('6141',297,x,z,y+10)
  }
  step('The king’s gate')
  for(const x of [19,31]){
    for(const y of [10,13,16,19]){
      const odd=y%2
      for(const i of [0,5]){
        run(odd?4:6,stone,x+odd,38+i,y)
        run(odd?6:4,stone,x+i,39-odd,y,1)
      }
    }
    for(const z of [38,43]){
      const left=x===19?x:x+1
      b('3245c',stone,left,z,22)
      kit('lattice',0,left+2,z,22)
      b('3005',stone,left+4,z,22)
      b('3005',stone,left+4,z,25)
    }
    for(const offset of [0,5])for(const y of [22,25])
      b(y===22?'15533':'3010',stone,x+offset,39,y,1)
    b('3958',slate,x,38,28)
    for(const z of [38,43]) {
      for(const j of [0,4])b('3245c',stone,x+j,z,29)
      kit('lattice',0,x+2,z,29)
    }
    for(const offset of [0,5])for(const y of [29,32])b('15533',stone,x+offset,39,y,1)
    b('3958',slate,x,38,35)
    const cap=pavilion(x,38,36,6)
    b('3688',roof,x+2,40,cap)
  }
  for(const z of [38,43])b('16577',stone,24,z,22)
  b('3958',slate,25,38,28)
  for(const z of [38,43]){
    b('3009',stone,25,z,29)
    b('3666',slate,25,z,32)
    for(const x of [25,29])merlon(x,z,33)
  }
  for(const z of [39,41])b('3795',stone,25,z,29)
  place('guard',27,40,30)

  step('Curtain walls')
  function wall(x:number,z:number,n:number,r:number){
    const shift=(k:number,t=0)=>[x+(r?t:k),z+(r?k:t)] as const
    for(let j=0;j<5;j++){
      const y=2+j*3
      let start=0
      while(start<n) {
        const len=n===5?(j%2?start?2:3:start?3:2):
          Math.min(n-start,j%2===1&&start===0?4:8)
        if(j%2===0&&n>5) {
          const face=r?Number(x>20):Number(z>20)
          run(len,stone,...shift(start,1-face),y,r)
          for(let offset=0;offset<len;){
            const width=len===8&&offset===2?4:2
            const c=width===4?stone:j===0||((offset+start)/2+j)%5===0?slate:stone
            b(width===4?'15533':'98283',c,...shift(start+offset,face),y,r)
            offset+=width
          }
        }else run(len,j===0&&len!==8?slate:stone,...shift(start),y,r,double)
        start+=len
      }
    }
    for(let k=0;k<n;k+=8) {
      if(n===5){
        b('3021',slate,...shift(0),17,r)
        b('3022',slate,...shift(3),17,r)
      }else run(Math.min(8,n-k),slate,...shift(k),17,r,deck)
    }
    const edge=r?Number(x>20):Number(z>20)
    let k=0
    while(k<n) {
      const len=n===5?(k?2:3):Math.min(4,n-k)
      b(len===4?'15533':len===2?'98283':'3622',stone,...shift(k,edge),18,r)
      k+=len
    }
    for(let a=0;a+1<n;a+=3)merlon(...shift(a,edge),21,r)
  }
  for(const x of [14,37])wall(x,40,5,0)
  wall(6,16,20,1)
  wall(48,14,22,1)
  wall(26,6,16,0)

  function round(x:number,z:number,y:number,n:number){
    for(let k=0;k<n;k++) {
      for(const [a,d,r] of [[0,0,2],[4,0,3],[0,4,1],[4,4,0]])
        b('2577',stone,x+a,z+d,y+3*k,r)
    }
    b('41539',slate,x,z,y+3*n)
    return y+3*n+1
  }
  function gallery(x:number,z:number,y:number){
    for(const offset of [0,7]) {
      for(const j of [0,6])b('3245c',stone,x+j,z+offset,y)
      for(const j of [2,4])kit('lattice',0,x+j,z+offset,y)
      for(const j of [1,5])b('3245c',stone,x+offset,z+j,y,1)
      kit('lattice',0,x+offset,z+3,y,1)
    }
    b('41539',slate,x,z,y+6)
    return y+7
  }
  step('Lookout & bell tower')
  for(const [x,z,n] of [[6,36,9],[42,36,8],[42,6,13]]){
    let h=round(x,z,2,n)
    if(x===42&&z===36) {
      for(const j of [0,7]) {
        b('3008',stone,x,z+j,h)
        b('3009',stone,x+j,z+1,h,1)
        for(const a of [0,3,6])merlon(x+a,z+j,h+3)
        for(const a of [2,5])merlon(x+j,z+a,h+3,1)
      }
      place('sentry',x+3,z+4,h)
      kit('flag',4,x+2,z+1,h)
    }else{
      h=gallery(x,z,h)
      h=pavilion(x,z,h,8)
      if(z===6){
        b('3688',roof,x+3,z+3,h)
      }else{
        b('3022',slate,x+3,z+3,h)
        kit('flag',4,x+4,z+4,h+1)
      }
    }
  }

  step('The great hall')
  function hallFloor(y:number){
    // The central five plates bridge the adjoining rooms at every story.
    for(const x of [6,8,20,22,24])b('3832',slate,x,6,y,1)
    for(let z=6;z<16;z+=2)b('3832',slate,10,z,y)
  }
  function keepRing(x:number,z:number,y:number,corner:boolean,weathered=false,shared=false){
    for(const j of [0,9]){
      const x0=x+Number(corner),z0=z+Number(!corner)
      const width=corner?8:10,depth=corner?10:8
      if(j===9&&weathered){
        b('98283',stone,x0,z+j,y)
        run(width-4,stone,x0+2,z+j,y)
        b('98283',stone,x0+width-2,z+j,y)
        b('15533',stone,x+j,z0,y,1)
        run(depth-4,stone,x+j,z0+4,y,1)
      }else{
        run(width,stone,x0,z+j,y)
        if(j===9&&shared){
          // Bond the two leaves of the partition with two 2 × 4 bricks.
          for(const offset of [0,4])b('3001',stone,x+j,z0+offset,y,1)
        }else run(depth,stone,x+j,z0,y,1)
      }
    }
  }
  function windows(x:number,z:number,y:number,c:number) {
    for(const offset of [0,9]){
      for(const j of [0,4,8])b('3245c',stone,x+j,z+offset,y)
      for(const j of [2,6])kit('lattice',c,x+j,z+offset,y)
      for(const j of [1,7])b('3245c',stone,x+offset,z+j,y,1)
      for(const j of [3,5]) kit('lattice',c,x+offset,z+j,y,1)
    }
  }
  for(let k=0;k<6;k++){
    const y=2+k*3,shared=k===2||k===4
    keepRing(6,6,y,!!(k%2),k%3===0,shared)
    if(k%2){
      // Take both sides through the corners, keeping the doorway clear.
      run(8,stone,17,6,y)
      for(const x of [16,25])run(10,stone,x,6,y,1)
      for(const x of [17,23])run(2,stone,x,15,y)
    }else{
      run(10,stone,16,6,y)
      if(!shared)run(8,stone,16,7,y,1)
      run(8,stone,25,7,y,1)
      for(const x of [16,23])run(3,stone,x,15,y)
    }
  }
  kit('door',wood,19,15,2)
  hallFloor(20)
  for(const x of [6,16]){
    keepRing(x,6,21,true,true)
    windows(x,6,24,wood)
    keepRing(x,6,30,false,true)
  }
  hallFloor(33)
  // Gate pillars, lamps, a stepped entry and prominent balcony.
  for(const x of [8,14,16,24]){
    for(const y of [2,5,8,11,14,17])b('3003',y===2||y===17?slate:stone,x,16,y)
    b('3039',slate,x,16,20)
    b('3004',stone,x,16,23)
    b('3004',stone,x,16,26)
    b('3004',stone,x,16,29)
    b('3023',stone,x,16,32)
  }
  for(const x of [6,16]){
    b('3832',slate,x,16,33)
    for(const y of [34,37])b('6111',stone,x,15,y)
    for(const a of [0,9])b('3005',stone,x+a,17,34)
    for(const a of [1,5])b('3633',0,x+a,17,34)
    for(const a of [0,9])b('6141',297,x+a,17,37)
  }
  // A pair of columns colors the recessed door.
  for(const x of [18,23]){
    for(const y of [2,5,8])b('3062b',slate,x,16,y)
    torch(x,16,11)
  }
  for(const x of [6,16]){
    for(const y of [34,37]){
      run(10,stone,x,6,y)
      for(const offset of [0,9])run(8,stone,x+offset,7,y,1)
    }
    windows(x,6,40,0)
    keepRing(x,6,46,true,true)
  }
  hallFloor(49)
  step('The royal spire')
  // High round turret and a lower battlement roof. The contrasting heights
  // keep sight lines open from the gate to the back of the courtyard.
  for(const offset of [0,9]){
    run(10,stone,16,6+offset,50)
    b('3008',stone,16+offset,7,50,1)
    for(const j of [0,4,8])merlon(16+j,6+offset,53)
    for(const j of [2,6])merlon(16+offset,6+j,53,1)
  }
  place('ranger',20,12,50)
  kit('flag',4,24,10,50)
  for(const j of [0,9]){
    for(const i of [1,4,7]){
      b('85984',slate,6+i,6+j,50,j?0:2)
      b('85984',slate,6+j,6+i,50,j?3:1)
    }
  }
  let h=round(7,7,50,4)
  h=gallery(7,7,h)
  h=pavilion(7,7,h,8)
  b('3022',slate,10,10,h)
  kit('flag',4,11,10,h+1)


  // A timber cottage has its own local frame so each entrance can face the
  // village square. Decorative panels sit between load-bearing posts.
  function cottage(ox:number,oz:number,angle:number,plaster:number,tint:number,tall=false) {
    function put(id:string,x:number,z:number,y:number,r=0) {
      const part=item(id)
      const w=r%2?part.d:part.w,d=r%2?part.w:part.d
      if(angle===1)place(id,ox+8-z-d,oz+x,y,(r+1)%4)
      else if(angle===3)place(id,ox+z,oz+10-x-w,y,(r+3)%4)
      else place(id,ox+x,oz+z,y,r)
    }
    const add=(code:string,c:number,x:number,z:number,y:number,r=0)=>put(sku(code,c),x,z,y,r)
    for(const x of [0,9]){
      for(const z of [0,7])for(const y of [2,11])add('14716',wood,x,z,y)
      for(const y of [2,5])add('3009',y===2?stone:plaster,x,1,y,1)
      for(const z of [1,5])for(const y of [8,11])add('3004',plaster,x,z,y,1)
      put('lattice:70',x,3,8,1)
      for(const y of [14,17])add('3009',y===17?wood:plaster,x,1,y,1)
    }
    // Keep the rear plaster between the timber posts bonded across its center.
    for(let n=0;n<6;n++){
      const color=n===0?stone:n===5?wood:plaster,left=n%2?4:6
      add(lines[left],color,1,0,2+n*3)
      add(lines[8-left],color,1+left,0,2+n*3)
    }
    for(const x of [1,7]){
      for(const y of [2,5])add(y===2?'98283':'3004',y===2?slate:plaster,x,7,y)
      put('lattice:70',x,7,8)
      for(const y of [14,17])add('3004',y===17?wood:plaster,x,7,y)
    }
    put('door:70',3,7,2)
    for(const z of [0,2,4,6])add('3832',wood,0,z,20)
    let eaves=21
    if(tall){
      for(const z of [0,7]){
        for(const x of [0,3,6,9])add('14716',wood,x,z,eaves)
        for(const x of [1,4,7]){
          add('3004',plaster,x,z,eaves)
          put('lattice:70',x,z,eaves+3)
        }
      }
      for(const x of [0,9])for(const y of [21,24,27])add('3009',plaster,x,1,y,1)
      for(const z of [0,2,4,6])add('3832',wood,0,z,30)
      eaves=31
    }
    for(let i=0;i<5;i++){
      const y=eaves+3*i
      for(let z=-1;z<=7;z+=2){
        add('3039',tint,i-1,z,y,1)
        if(z===1&&i===2){
          add('3003',stone,7,1,y)
          for(let k=1;k<4;k++)add('98283',k%3?slate:stone,8,1,y+3*k,1)
          add('3023',slate,8,1,y+12,1)
          for(const j of [1,2])add('3062b',slate,8,j,y+13)
        }else add('3039',tint,9-i,z,y,3)
      }
      if(i<4)for(const z of [0,7]) {
        const c=i===0||i===3?wood:plaster
        const n=8-i*2
        if(n===8)add('3008',0,i+1,z,y)
        else add(lines[n],c,i+1,z,y)
      }
    }
    for(let z=-1;z<=8;z++)add('3044c',slate,4,z,eaves+15,1)
  }
  step('The guildhouse')
  cottage(30,10,0,cream,red,true)
  step('Smithy & bakery')
  cottage(10,22,3,15,red)
  cottage(38,22,1,84,378)


  step('Market day')
  function stall(x:number,z:number,c:number) {
    for(const j of [0,5]){
      b('14716',wood,x+j,z,2)
      b('14716',wood,x+j,z+3,2)
      b('30136',wood,x+j,z+1,2,1)
    }
    for(const i of [1,3])b('30136',wood,x+i,z+3,2)
    b('3710',wood,x+1,z+3,5)
    for(let i=1;i<5;i++)b('6141',i%2?(c===4?4:14):27,x+i,z+3,6)
    b('3032',wood,x,z,11)
    for(const i of [0,2,4]){
      b('3039',i===2?15:c===4?red:c,x+i,z-1,12,2)
      b('3039',i===2?15:c===4?red:c,x+i,z+3,12)
      b('3003',i===2?15:c,x+i,z+1,12)
      b('87079',i===2?15:c===4?484:272,x+i,z,15,1)
    }
  }
  stall(19,19,4)
  stall(31,20,1)
  for(const [x,z,c] of [[18,31,wood],[20,33,308],[35,18,wood],[34,30,wood],[36,32,308],[16,34,84]])
    b('2489',c,x,z,2)
  for(const [role,x,z,r] of [
    ['merchant',21,25,0],['smith',19,28,3],['elder',34,26,1],['host',30,29,0],['visitor',26,19,0],
  ] as const){
    b('3023',28,x,z,2,r)
    place(role,x,z,3,r)
  }
  step('The village fountain')
  b('3958',slate,25,23,2)
  for(const j of [0,5]) {
    b('3666',stone,25,23+j,3)
    b('3710',stone,25+j,24,3,1)
    for(const k of [1,3]){
      b('3069b',stone,25+k,23+j,4)
      b('3069b',stone,25+j,23+k,4,1)
    }
    for(const k of [0,5]) b('6141',297,25+k,23+j,4)
  }
  for(const z of [24,27])b('2431',41,26,z,3)
  for(const x of [26,29])b('3069b',41,x,25,3,1)
  for(const y of [3,6])b('3941',47,27,25,y)
  b('3031',slate,26,24,9)
  for(const x of [26,29])b('2431',41,x,24,10,1)
  for(const z of [24,27])b('3069b',41,27,z,10)
  b('3941',47,27,25,10)
  b('4032a',14,27,25,13)
  for(const x of [27,28])for(const z of [25,26])b('6141',41,x,z,14)

  step('Approaches & ramparts')
  // Battered castle buttresses between the towers.
  for(const x of [15,39]){
    for(const y of [2,5,8,11])b('3003',y===2?slate:stone,x,42,y)
    b('3039',slate,x,42,14)
    b('98283',stone,x,42,17)
    b('85984',slate,x,42,20)
  }
  for(const x of [4,50]){
    for(const z of [16,24,32]){
      for(const y of [2,5,8,11])b('3003',y===2?slate:stone,x,z,y)
      b('3039',slate,x,z,14,x===50?3:1)
      b('98283',stone,x===50?50:5,z,17,1)
      b('85984',slate,x===50?50:5,z,20,x===50?3:1)
    }
  }
  for(const x of [22,33]) {
    for(const y of [3,6,9,12])b('3003',y===3?slate:stone,x,44,y)
    b('3039',slate,x,44,15)
    for(const y of [18,21,24])b('3004',y===21?14:4,x,44,y)
    b('3023',0,x,44,27)
    for(const a of [0,1])b('6141',297,x+a,44,28)
  }
  for(const x of [19,36]){
    b('3005',slate,x,44,3)
    torch(x,44,6)
  }


  step('Orchard & riverbank')
  function oak(x:number,z:number,y:number,n:number,autumn=false) {
    for(let i=0;i<n;i++)b('3062b',i<2?308:wood,x,z,y+i*3)
    const h=y+n*3
    for(let i=0;i<3;i++){
      const c=autumn?191:forest
      b('2417',c,x-2,z-(i%2?3:2),h+i*2,i%2?2:0)
      b('6141',wood,x,z,h+i*2+1)
    }
    const leaves=autumn?[25,14,25]:[10,2,288]
    for(const [j,k,r] of [[-2,-2,0],[1,-2,0],[-2,1,1],[1,1,0]]){
      const offset=k>0?1:0
      b('32607',leaves[offset],x+j,z+k,h+5,r)
    }
    b('2423',autumn?326:2,x-1,z-3,h+6,2)
    b('32607',leaves[2],x,z,h+7)
    b('24866',autumn?4:14,x,z,h+8)
  }
  oak(44,17,2,6)
  oak(9,47,3,4)
  oak(46,47,3,5,true)


  fir(27,12,2,7)
  oak(16,36,2,5,true)
  oak(39,36,2,6)
  function fir(x:number,z:number,y:number,n:number){
    for(let i=0;i<n;i++)b('3062b',wood,x,z,y+3*i)
    for(let i=0;i<5;i++){
      const level=y+3*n+i
      const r=i%4
      b('32607',i===4?10:i%2?2:288,x-Number(r===1||r===2),z-Number(r>1),level,r)
    }
    b('59900',2,x,z,y+3*n+5)
  }
  for(const [x,z,n] of [[4,9,3],[4,20,3],[4,28,4],[4,39,2],[51,19,3],[51,28,2],[51,39,4],[31,4,4],[12,19,3]])
    fir(x,z,2,n)
  function flower(x:number,z:number,y:number,c:number,r=0){
    b('32607',r%2?forest:10,x-Number(r===1||r===2),z-Number(r>=2),y,r)
    b('24866',c,x,z,y+1)
  }
  for(const x of [4,50])for(const z of [4,12,22,26,34,41])flower(x,z,2,z%5?4:14)
  for(const [x,z] of [[6,4],[10,4],[16,4],[20,4],[26,4],[34,4],[38,4],[42,4],[47,4],[15,19],[41,18],[36,28]])
    flower(x,z,2,x%3?14:15)
  for(const x of [4,6,10,12,16,38,40,44,47,50])flower(x,44,3,x%4?4:14)
  for(const [x,z,r] of [[0,44,1],[2,44,0],[6,46,1],[10,46,0],[14,44,0],[42,44,3],[48,46,0],[52,44,0],[54,44,3]]){
    b('3039',slate,x,z,3,r)
    b('85984',stone,x+Number(r===1),z,6,r)
  }


  step('Roads & cobblestones')
  let stoneIndex=0
  function pave(x:number,z:number,r=0) {
    const index=stoneIndex++*13%11
    const c=[28,19,28,71,84,28,19,72,28,71,19][index]
    const id=sku('3069b',c)
    const p={id:-1,item:id,x,z,r,y:2,stage:0}
    if(!board.inspect(p).error)place(id,x,z,2,r)
  }
  // Bind the main street across alternating seams with full-width tiles.
  for(const z of [18,20,21,22,30])b('2431',z%2?stone:cream,26,z,2)
  for(let z=18;z<31;z++)for(let x=18;x<38;x+=2)pave(x,z)
  for(const z of [16,17])for(let x=19;x<23;x+=2)pave(x,z)
  for(let x=20;x<25;x++)for(let z=31;z<37;z+=2)pave(x,z,1)
  for(let x=31;x<36;x++)for(let z=31;z<37;z+=2)pave(x,z,1)
  for(let x=26;x<30;x++)for(let z=12;z<18;z+=2)pave(x,z,1)
  for(const x of [25,31])for(let z=19;z<33;z+=2)pave(x,z,1)

  step('Stonework & standards')
  // Banners standing proud of the wall on battlement plinths.
  for(const [x,z,r] of [[4,16,1],[4,32,1],[50,16,3],[50,32,3]]){
    const a=x===4?x:x+1
    for(const y of [2,5,8,11]) {
      // The square base is already part of the buttress.
      b('3004',y===2?slate:stone,a,z-2,y,r)
    }
    for(const y of [14,17,20])b('3004',y===17?14:red,a,z-2,y,1)
    b('3023',0,a,z-2,23,1)
    for(const d of [1,2])b('6141',297,a,z-d,24)
  }
  for(const x of [4,50])for(const z of [6,10,36]){
    b('3039',slate,x,z,2,x===4?1:3)
    b('85984',stone,x+Number(x===4),z,5,x===4?1:3)
  }
  for(const x of [8,14,18,22,28,36,45]){
    b('3039',slate,x,4,2,2)
    b('85984',stone,x,5,5,2)
  }


  step('The gate watch')
  for(const x of [20,34]) {
    place('guard',x,47,3)
  }
  for(const x of [14,17,37,41]) {
    b('3004',slate,x,42,2,1)
    b('98283',stone,x,42,5,1)
    b('3040b',slate,x,42,8,0)
    b('3062b',slate,x,42,11)
    b('6141',297,x,42,14)
    b('59900',72,x,42,15)
  }
  for(const x of [18,37]){
    for(const z of [36,38]){
      b('3004',slate,x,z,2,1)
      b('98283',stone,x,z,5,1)
      b('3040b',slate,x,z,8)
    }
  }


  for(const x of [23,32])for(const z of [46,47]){
    b('3005',stone,x,z,3)
    b('6141',slate,x,z,6)
    b('6141',297,x,z,7)
  }
  for(const x of [8,13,17,24])torch(x,16,34)
  b('3062b',slate,27,43,33)
  b('6141',297,27,43,36)
  b('59900',14,27,43,37)

  return set
}
