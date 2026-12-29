import { deliveryCurrency } from '../build/suppliers.ts'
import { number } from './controls.ts'

export function priceFormatter(market:string){
  const currency=deliveryCurrency(market)
  const formatter=new Intl.NumberFormat('en-IE',{style:'currency',currency,minimumFractionDigits:2})
  return (cents:number)=>formatter.format(cents/100)
}
// Brick Service prices everything in euros.
export const euro=priceFormatter('es-es')
export const pieces=(n:number)=>number(n)+(n===1?' piece':' pieces')
export const partCount=(n:number)=>number(n)+(n===1?' part':' parts')
export const clock=(time:number)=>new Date(time).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
