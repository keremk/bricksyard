import type { Item } from '../catalog/parts.ts'

export interface KitStep {
  title:string
  description:string
  add:number[]
  // The deck is built separately before the axle joins it to the base.
  separate?:number
  underside?:boolean
}
const range=(start:number,end:number)=>Array.from({length:end-start+1},(_,i)=>i+start)
const bridge:KitStep[]=[
  {title:'Lay the two base plates',add:[0,1],
    description:'Build this unit on a flat table before installing it in your set. Meet the 8-stud edges to make an 8 × 12 rectangle. Count rows from the hinge end.'},
  {title:'Connect the plates',add:range(2,7),
    description:'Bridge the seam with four dark blue tiles running lengthwise across rows 5–8. Add two transparent tiles across row 9.'},
  {title:'Build the two piers',add:range(8,11),
    description:'On rows 3–4, place a dark gray brick along each outer edge. Add the cross-hole bricks on top with both holes facing across the base.'},
  {title:'Build up the landing',add:[12,17,13,18,14,19],
    description:'Place two bricks side by side across rows 10–11. Add two layers of plates. Leave the last row of studs free.'},
  {title:'Tile the landing',add:[15,16,20,21],
    description:'Cover the landing with four smooth tiles. The end of the moving deck will rest on this surface.'},
  {title:'Attach the two bearings',add:[22,23,24],separate:22,underside:true,
    description:'Set the base aside. Turn the 6 × 8 deck plate upside down. Attach one round-hole brick to each outside edge at the hinge end. Align the holes across the width.'},
  {title:'Finish the deck',add:range(25,36),separate:22,
    description:'Turn the deck upright. Make six parallel lines of two brown tiles on top, running the length of the deck.'},
  {title:'Slide in the axle',add:[37],
    description:'Fit the deck between the piers, resting its tip on the landing. Line up all four holes and slide the axle through from the side. Lift by hand to test the swing. Hold the deck when raised.'},
]
const figure:KitStep[]=[
  {title:'Connect the torso and legs',add:[0,1],
    description:'The legs and torso each come assembled. Align the front of the torso with the toes and press the waist onto the hips.'},
  {title:'Fit the head and headwear',add:[2,3],
    description:'Press the head onto the neck and add the hair or helmet on top. Turn the head to face forward. Use the element numbers for the exact prints.'},
]
const glass:KitStep[]=[
  {title:'Fit the lattice',add:[0,1],description:'Align the lattice with the opening and press the insert into the frame before mounting it on the wall.'},
]
const glazed:KitStep[]=[
  {title:'Fit the clear pane',add:[0,1],description:'Align the pins with the openings in the frame and fit the clear pane before mounting the window.'},
]
const door:KitStep[]=[
  {title:'Fit the door',add:[0,1],description:'Set the lower door pin into the frame, then gently engage the top pin. Check the swing before installing the frame.'},
]
const flag:KitStep[]=[
  {title:'Make the pole',add:[0,1],description:'Stand the round brick on its base. Insert the black bar into the opening in the top stud.'},
  {title:'Raise the flag',add:[2,3],description:'Clip the flag onto the bar, leaving room at the top for the gold cap. Fit the open stud over the end of the bar.'},
]
export function instructions(i:Item):KitStep[] {
  if(i.kind==='glass'&&i.code!=='lattice')return glazed
  return ({bridge,figure,glass,door,flag} as Partial<Record<Item['kind'],KitStep[]>>)[i.kind]??[]
}
export function kitStep(i:Item,index:number){
  const steps=instructions(i)
  const step=steps[index]
  const added=new Set(step.add)
  const previous=new Set(steps.slice(0,index).flatMap(s=>s.add).filter(j=>j>=(step.separate??0)))
  const counts=new Map<string,number>()
  for(const n of step.add){
    const id=i.components[n].id
    counts.set(id,(counts.get(id)??0)+1)
  }
  return {...step,previous,added,counts}
}
