import { AssemblyError } from './modules.ts'

const perFile=3,most=12
// Sort the mistakes of a whole run into a short list. A missing color is certain. A placement
// can be wrong only because of an earlier mistake, so those come last and say so.
export class Survey {
  private colors=new Map<string,Set<string>>()
  private places=new Map<string,string[]>()
  private first:string
  constructor(first:AssemblyError){this.first=first.message}
  add(problem:AssemblyError,color:boolean){
    const {message,file='',line}=problem
    if(message===this.first)return
    if(color){
      const where=this.colors.get(message)??new Set()
      this.colors.set(message,where.add(file+(line?':'+line:'')))
    }else{
      const list=this.places.get(file)??[]
      this.places.set(file,list)
      list.push((line?line+' · ':'')+message)
    }
  }
  toString(){
    const out:string[]=[]
    const colors=[...this.colors]
    if(colors.length)out.push('Also not in stock:',...colors.slice(0,most).map(([m,where])=>'- '+[...where].slice(0,4).join(', ')+' · '+m.replace(/^Error: /,'').slice(0,330)))
    if(colors.length>most)out.push('- and '+(colors.length-most)+' more')
    const places=[...this.places]
    if(places.length)out.push('Other placements to check. Some may only follow from the mistakes above:')
    for(const [file,list] of places.slice(0,8)){
      out.push(...list.slice(0,perFile).map(m=>'- '+file+' · '+m.replace(/^Error: /,'').slice(0,260)))
      if(list.length>perFile)out.push('- '+file+' · and '+(list.length-perFile)+' more')
    }
    if(places.length>8)out.push('- and '+(places.length-8)+' more files')
    return out.join('\n')
  }
}
