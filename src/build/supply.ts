import type { Line } from './shopping.ts'
import { exclusion,isPrint,type Match } from './brick-quote.ts'
import type { Issue,Listings } from './lego-check.ts'

// What one store can do about one line of the order. The table, the model
// view and the order all read this, so a part never gets two different answers.
export interface Supply {
  state:'unchecked'|'ok'|'partial'|'none'|'unknown'
  count:number
  // For the pieces counted above, never for the ones that are left.
  cents?:number
  label:string
  detail:string
}
export interface Rejection extends Issue {requested:number;imported:number}
export interface ServiceLines {
  matches:ReadonlyMap<string,Match>
  skip:ReadonlySet<string>
  blocked?:string
}

const none=(label:string,detail:string):Supply=>({state:'none',count:0,label,detail})
const unchecked:Supply={state:'unchecked',count:0,label:'Not checked',detail:'Not checked yet'}

// LEGO rejected a quantity, not the part itself. A smaller request is still open.
export const rejected=(line:Line,issue?:Rejection)=>!!issue&&line.need>=issue.requested

export function legoSupply(line:Line,listings?:Listings,prices?:ReadonlyMap<string,number>,issue?:Rejection):Supply{
  const id=line.part.id,unit=prices?.get(id)
  if(rejected(line,issue))return none('Rejected','LEGO rejected '+issue!.quantity+': '+issue!.error)
  switch(listings?.get(id)){
    case 'available':return {state:'ok',count:line.need,cents:unit&&unit*line.need,label:unit?'':'No price',detail:unit?'':'Listed without a price'}
    case 'soldOut':return none('Out of stock','Out of stock')
    case 'unmatched':return none('Not listed','No listing for this part and color')
    case 'unknown':return {state:'unknown',count:0,label:'Not checked',detail:'LEGO didn’t answer for this part'}
    default:return unchecked
  }
}

export function serviceSupply(line:Line,quote?:ServiceLines):Supply{
  const {part,need}=line
  if(isPrint(part))return none('Not sold','Doesn’t sell printed parts')
  if(exclusion(part))return none('No exact match','Can’t match this exact part')
  if(!quote)return unchecked
  if(quote.blocked)return none('No quote',quote.blocked)
  const match=quote.matches.get(part.id)
  if(match?.alternative||!match&&quote.skip.has(part.id))return none('Not sold','Only offers a different part')
  // A changed quantity needs a new price. An unchanged line keeps the one it has.
  if(!match||match.qty!==need)return unchecked
  if(match.priced===need)return {state:'ok',count:need,cents:match.cents,label:match.cents?'':'Quoted',detail:''}
  if(match.priced)return {state:'partial',count:match.priced,cents:match.cents,label:match.priced+' of '+need,detail:'Can supply '+match.priced+' of '+need}
  switch(match.reason){
    case 'unknown_part':return none('Not sold','Doesn’t sell this part')
    case 'colour_does_not_exist':return none('Not sold','Doesn’t sell this color')
    case 'more_than_we_can_supply':return none('Too few','Can’t supply '+need)
    default:return none('No price','No price for this part and color')
  }
}

export const settled=(s:Supply)=>s.state!=='unchecked'&&s.state!=='unknown'
export const short=(s:Supply)=>s.state==='none'||s.state==='partial'

// Sort lines by where they can be bought. Leave out a store that gave no answer:
// a failed check says nothing about a part.
export type Reach='open'|'neither'|'short'|'service'|'lego'|'both'
export function reach(lego?:Supply,service?:Supply):Reach{
  const stores=[lego,service].filter(s=>!!s)
  if(!stores.length||stores.some(s=>!settled(s)))return 'open'
  if(stores.every(s=>s.state==='ok'))return 'both'
  if(lego?.state==='ok')return 'lego'
  if(service?.state==='ok')return 'service'
  return stores.some(s=>s.state==='partial')?'short':'neither'
}
