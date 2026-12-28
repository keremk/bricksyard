export default function piazza(k){
  const b=k.part
  function lamp(x,z,y) {
    b(6141,0,x,z,y)
    for(let i=0;i<3;i++)b('3062b',0,x,z,y+1+3*i)
    b(6141,297,x,z,y+10)
    b(3005,47,x,z,y+11,0,true)
    b(22388,70,x,z,y+14)
  }
  k.section('Scalinata dei Fiori')
  for(const x of [24,30]){
    for(let i=0;i<3;i++) {
      const z=18-2*i,y=12+3*i
      for(let j=0;j<2+i;j++)b(3003,j%2?71:72,x,z,6+j*3)
      b(3022,28,x,z,y)
      b(3023,2,x,z+1,y+1)
      b(24866,i%2?4:29,x,z+1,y+2)
      b(24866,i%2?15:4,x+1,z+1,y+2)
      if(!i)lamp(x,z,y+1)
      else b('3069b',15,x,z,y+1,0)
    }
  }
  // Mooring posts, paving and terrace fencing
  for(const x of [20,32,41]){
    b('3062b',0,x,25,6)
    b(6141,297,x,25,9)
  }
  for(const x of [20,24,28,34,38]){
    if(k.can(k.id(2431,84),x,25,6))b(2431,84,x,25,6)
  }
  for(const x of [24,28])b(2431,15,x,24,6)
  b(2489,84,40,22,6)
  b(2489,70,12,23,6)

  k.section('An afternoon in the piazza')
  k.person('person:6047056:6152679:6384051:6006514',26,22,6,3)
  k.person('person:4541496:6219621:6419094:4654944',30,22,6,1)
  k.person('person:9339:6468371:6256543:6240205',20,23,6)
  k.person('person:6172566:6219621:6223923:6194410',21,10,25)
  // Low rails stop short of the green front door.
  for(const x of [15,23])b(3633,0,x,11,25)
  b(3633,0,31,13,18)
  b(3633,0,47,26,12)
  b(3633,0,51,26,12)
  lamp(47,25,12)
}
