import type { Order } from './shopping.ts'

export const inventoryLimit=5_000_000
export type Quantities=Record<string,number>

// A saved checklist can contain quoted names with commas or line breaks.
// Split only outside quotes. Do not recover from malformed lines by silently
// carrying a quantity over to the next element number.
export function* rows(text:string) {
  const header=text.split(/[\r\n]/,1)[0]
  const delimiter=header.includes('\t')?'\t':header.includes(';')?';':','
  let fields:string[]=[],value='',inQuote=false,closed=false
  for(let n=0;n<=text.length;n++){
    const c=text[n]??'\n'
    if(inQuote){
      if(c!=='"')value+=c
      else if(text[n+1]==='"'){value+='"';n++}
      else{inQuote=false;closed=true}
    }else if(c===delimiter||c==='\n'||c==='\r'){
      fields.push(value.trim())
      value=''
      closed=false
      if(fields.length>128)throw Error('Use a CSV with up to 128 columns.')
      if(c!==delimiter){
        if(c==='\r'&&text[n+1]==='\n')n++
        if(fields.some(Boolean))yield fields
        fields=[]
      }
    }else if(closed){
      if(c!==' '&&c!=='\t')throw Error('Unexpected text after a closing quote.')
    }else if(c==='"'){
      if(value.trim())throw Error('An opening quote must start a CSV field.')
      inQuote=true
    }else value+=c
    if(value.length>16384)throw Error('One of the CSV fields is too long.')
  }
  if(inQuote)throw Error('An entry is missing its closing quote.')
}

export function readInventory(input:string):Quantities{
  if(input.length>inventoryLimit)throw Error('Use a CSV smaller than 5 MB.')
  const list=rows(input.trimStart())
  const header=list.next().value?.map(s=>s.toLowerCase().replace(/[\s_-]/g,''))??[]
  if(header.some(k=>k.includes('error')))throw Error('This is a LEGO error report. Add it under Buy bricks → Order. It can’t be used as a list of bricks you own.')
  const code=header.indexOf('elementid')
  const qty=header.includes('owned')?'owned':'quantity'
  const column=header.indexOf(qty)
  if(code<0||column<0)throw Error('Use elementId and quantity columns, or fill in Owned on the full checklist.')
  if(header.lastIndexOf('elementid')!==code||header.lastIndexOf(qty)!==column)throw Error('Use just one element ID column and one quantity column.')
  let row=1
  const amounts:Quantities={}
  for(const record of list){
    row++
    const id=record[code],n=record[column]
    if(row>100001)throw Error('Use a CSV with up to 100,000 rows.')
    if(record.length!==header.length)throw Error('Check the number of columns in row '+row+'.')
    if(!/^[1-9]\d{0,11}$/.test(id))throw Error('Enter a numeric LEGO element ID in row '+row+'.')
    if(!/^\d{1,9}$/.test(n))throw Error('Enter a whole quantity of zero or more in row '+row+'.')
    amounts[id]=(amounts[id]??0)+Number(n)
  }
  if(row===1)throw Error('Add at least one brick to the CSV.')
  return amounts
}

export function matchInventory(order:Order,owned:Quantities,incoming:Quantities,replace:boolean){
  const next={...owned}
  let matched=0,surplus=0,covered=0,balance=0
  for(const {part,count,owned:already} of order.rows){
    const id=part.id
    if(id in incoming)matched++
    const available=(replace?0:already)+(incoming[id]??0)
    const used=Math.min(count,available)
    surplus+=available-used
    covered+=used
    balance+=(count-used)*part.cents
    if(used)next[id]=used
    else delete next[id]
  }
  return {next,matched,surplus,covered,balance,ignored:Object.keys(incoming).length-matched}
}
