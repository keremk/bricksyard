import data from './arnavutkoy-data.json' with { type: 'json' }
import { unpack,type Packed } from './packed.ts'

// Two waterfront houses in Istanbul, built in a conversation through the MCP
// connector. The packed project includes revised floor plates, stair treads,
// attic piers, bay windows and dormer corners at the original footprint and piece count.
export const arnavutkoy=()=>unpack(data as Packed)
