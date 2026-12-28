import type { Design } from '../build/design.ts'

// A local preview link carries only the proposed instructions in its fragment.
// No server needs to receive or store a user's model, and file:// works too.
const maxBytes=5_000_000
export async function designFragment(design:Design){
  const plain=new Blob([JSON.stringify(design)])
  if(plain.size>maxBytes)throw Error('Use a design smaller than 5 MB.')
  const stream=plain.stream().pipeThrough(new CompressionStream('deflate'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  let base=''
  for(let n=0;n<bytes.length;n+=8192)base+=String.fromCharCode(...bytes.subarray(n,n+8192))
  const hash='#design='+btoa(base).replaceAll('+','-').replaceAll('/','_').replace(/=+$/g,'')
  if(hash.length>2_000_000)throw Error('Use a design file for a preview this large.')
  return hash
}
export async function readFragment(hash:string):Promise<unknown>{
  if(hash.length>2_000_000||!/^#design=[a-zA-Z0-9_-]+$/.test(hash))throw Error('Check the preview link or paste the design file.')
  const binary=atob(hash.slice(8).replaceAll('-','+').replaceAll('_','/'))
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0))
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  const reader=stream.getReader()
  const decoder=new TextDecoder('utf-8',{fatal:true})
  let length=0,raw=''
  for(;;){
    const chunk=await reader.read()
    if(chunk.done)break
    length+=chunk.value.byteLength
    if(length>maxBytes){
      await reader.cancel()
      throw Error('Use a design smaller than 5 MB.')
    }
    raw+=decoder.decode(chunk.value,{stream:true})
  }
  return JSON.parse(raw+decoder.decode())
}
