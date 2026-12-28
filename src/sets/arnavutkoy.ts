import data from './arnavutkoy-data.json' with { type: 'json' }
import { unpack,type Packed } from './packed.ts'

// Two waterfront houses in Istanbul, built in a conversation through the MCP
// connector and packed from the downloaded project by tools/pack-set.mjs.
export const arnavutkoy=()=>unpack(data as Packed)
