import { library, type Item } from '../catalog/parts.ts'

// For a shell the shorter row stops one stud before each corner. Treat
// the perpendicular wall ends as fixed one-stud segments in that row.
type Inset=0|1|undefined
interface Step {
  seams:number
  count:number
  narrow:number
  price:number
  row?:number
  part?:Item
  next?:Step
}
const stock=new Map<number,Item[]>()
for(const shape of library){
  if(shape.kind!=='brick'||shape.d!==1||shape.h!==3)continue
  for(const part of shape.variants){
    if(!stock.has(part.color))stock.set(part.color,[])
    stock.get(part.color)!.push(part)
  }
}

// A pair of rows is determined by the two positions reached so far.
// Always extend the shorter one. An equal interior position is exactly
// a repeated joint, even when the two rows use different brick lengths.
export function courses(color:number,span:number,rows:number,inset:Inset,
  below:(number|undefined)[],budget:number){
  const parts=stock.get(color)??[]
  if(!parts.length)return
  const supports=[0]
  for(const id of below)supports.push(supports.at(-1)!+Number(id!==undefined))
  const aligned=(i:number)=>i>0&&i<span&&below[i]!==undefined&&below[i-1]!==undefined&&below[i]!==below[i-1]
  const end:Step={count:0,seams:0,narrow:0,price:0}
  function solve(fewest:boolean){
    const memo=new Map<number,Step|undefined>()
    function extend(a:number,b:number):Step|undefined {
      if(a===span&&b===span)return end
      const key=a*(span+1)+b
      if(memo.has(key))return memo.get(key)
      const row=a<=b?0:1,from=Math.min(a,b),other=Math.max(a,b)
      const short=row===inset
      const corner=short&&(from===0||from===span-1)
      const copies=row?Math.floor(rows/2):Math.ceil(rows/2)
      let best:Step|undefined
      for(const part of corner?[undefined]:parts){
        const to=from+(part?.w??1)
        if(to>span||short&&!corner&&to===span)continue
        if(!row&&part&&below.length&&supports[to]===supports[from])continue
        const next=row?extend(a,to):extend(to,b)
        if(!next)continue
        const shared=to===other&&to<span
        const seams=next.seams+Number(shared)*(rows-1)+Number(!row&&aligned(to))
        const narrow=next.narrow+Number(to<span&&other>0&&other<span&&Math.abs(to-other)===1)
        const count=next.count+(part?copies:0),price=next.price+(part?.cents??0)*copies
        // Prefer at least two studs of overlap between interior joints.
        // Under a tight budget, find the best minimum-count alternative.
        if(best){
          const order=(fewest?count-best.count:0)||seams-best.seams||count-best.count||
            narrow-best.narrow||price-best.price
          if(order>=0)continue
        }
        best={row,part,next,seams,narrow,count,price}
      }
      memo.set(key,best)
      return best
    }
    return extend(0,rows===1?span:0)
  }
  let step=solve(false)
  if(!step)return
  if(step.count>budget)step=solve(true)!
  const pair:Item[][]=[[],[]]
  for(;step;step=step.next)if(step.part)pair[step.row!].push(step.part)
  return pair
}
