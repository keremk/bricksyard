import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod/v4'
import { design,designSchema,searchParts,personOptions,beacon,facts,directions } from '../src/build/design.ts'
import { shopping } from '../src/build/shopping.ts'
import { designFragment } from '../src/project/proposal.ts'
import { checked } from '../src/catalog/stock.ts'

const say=data=>({content:[{type:'text',text:JSON.stringify(data)}]})
const features={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}

export function connector(){
  const server=new McpServer({name:'brickyard',version:'0.1.0'})
  server.registerTool('design_guide',{
    description:'Read the Brickyard design format, directions, optional figure choices and a valid example. Use before proposing a set.',
    inputSchema:z.strictObject({figures:z.boolean().optional()}),annotations:features
  },({figures})=>say({directions,example:beacon(),...(figures?{figureSlots:personOptions}:{})}))
  server.registerTool('search_bricks',{
    description:'Search the local US catalog by name, shape, color or element ID. Returns exact usable item strings and physical components. Prices in cents are estimates.',
    inputSchema:z.strictObject({query:z.string().max(120),offset:z.int().min(0).optional(),limit:z.int().min(1).max(80).optional()}),
    annotations:features
  },({query,offset=0,limit=20})=>{
    const found=searchParts(query)
    return say({checked,total:found.length,offset,choices:found.slice(offset,offset+limit)})
  })
  server.registerTool('propose_set',{
    description:'Validate an original complete design. Returns totals and an editable local preview link. No files are read or changed. Only the user decides to keep a preview. Return the URL as-is in a Markdown link. Do not promise stock or physical performance.',
    inputSchema:z.strictObject({design:designSchema,includeParts:z.boolean().optional()}),annotations:features,
  },async({design:input,includeParts})=>{
    try{
      const model=design(input)
      const stats=facts(model)
      const url='http://127.0.0.1:5191/'+await designFragment(input)
      const order=includeParts?shopping(model).rows.map(r=>[r.part.id,r.count]):undefined
      return say({
        ...stats,localPreview:url,
        note:'The link contains the proposed design. Open on the computer running Brickyard. Review clearance, support and exact local stock before ordering.',
        ...(includeParts?{elementIdAndQuantity:order}:{}),
      })
    }catch(error){return {...say({issue:error.message}),isError:true}}
  })
  return server
}
