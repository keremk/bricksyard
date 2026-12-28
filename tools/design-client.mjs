import { Client,StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

export async function connect(endpoint='http://127.0.0.1:5193/mcp') {
  const client=new Client({name:'bricks-yard-check',version:'1.0'})
  await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)))
  async function call(name,args={},allow=false){
    const result=await client.callTool({name,arguments:args},undefined,{timeout:85000})
    const content=result.content.find(t=>t.type==='text')?.text??''
    const image=result.content.find(t=>t.type==='image')
    const redact=t=>t.replace(/([a-z0-9-]{10,})\.[\w-]{25,}/gi,'[private]')
    if(result.isError&&!allow)throw Error(name+' · '+redact(content).slice(0,2000))
    let value
    try{value=JSON.parse(content)}catch{value=content}
    return {value,image,error:!!result.isError}
  }
  async function picture(file,result){
    assert.ok(result.image?.mimeType==='image/jpeg','Expected an inspection image')
    await writeFile(file,Buffer.from(result.image.data,'base64'))
  }
  return {client,call,picture,close:()=>client.close()}
}
