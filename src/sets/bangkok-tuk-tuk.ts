import data from './bangkok-tuk-tuk-data.json' with { type: 'json' }
import { unpack,type Packed } from './packed.ts'

// A pedal tuk tuk on a Thai street, exported from Bricks Yard and packed by
// tools/pack-set.mjs.
export const tukTuk=()=>unpack(data as Packed)
