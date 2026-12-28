import test from 'node:test'
import assert from 'node:assert/strict'
import { blank } from '../src/project/format.ts'
import { portablePage,attachModel } from '../src/project/portable.ts'
const base=portablePage('const tag="</script>";','button{}','data:image/svg+xml;base64,YQ==')
test('an offline guide embeds one independent set and safely displays arbitrary project names',()=>{
  const example=blank('Milo </script> & Company $&')
  example.stages=['<opening> $&']
  example.pieces=[{id:1,item:'300121',x:0,z:0,y:0,r:0,stage:0}]
  example.privateNote='EXCLUDE FROM GUIDE'
  const output=attachModel(base,example)
  assert.ok(!output.includes('EXCLUDE FROM GUIDE'))
  assert.ok(!output.includes('Milo </script>'))
  assert.equal(output.match(/<\/script>/g).length,2)
  const data=JSON.parse(output.match(/type="application\/json">([^<]+)<\/script>/)[1])
  assert.notEqual(data.id,example.id)
  assert.deepEqual(data.pieces,example.pieces)
  assert.deepEqual(data.stages,example.stages)
  assert.equal(data.name,example.name)
  assert.throws(()=>attachModel(output,example))
  assert.throws(()=>attachModel('<html>oops</html>',example))
})
