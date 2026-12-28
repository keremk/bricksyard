import data from './porto-data.json' with { type: 'json' }
import { unpack,type Packed } from './packed.ts'

// These are the catalog placements downloaded from the MCP preview, packed by
// tools/pack-village.mjs.
export const porto=()=>unpack(data as unknown as Packed)
