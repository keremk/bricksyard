// Trainset's project boundary: scene data stays ordinary, portable and independent of WebGL.
export const format = 'brickyard/project@1'
export const designFormat = 'brickyard/design@1'
export interface Piece {
  id: number
  item: string
  // Back left corner of the local footprint in studs. Height above the table in plates.
  x: number
  z: number
  y: number
  // Clockwise quarter turns, viewed from above.
  r: number
  stage: number
  // A simulated light is a display preference, not an electrical accessory.
  lit?: boolean
}
export interface Shot { name:string; center:V; offset:V }
export interface Project {
  format: typeof format
  id: string
  name: string
  target: number
  limit: boolean
  pieces: Piece[]
  stages: string[]
  revision: number
  shots?: Shot[]
}
export interface Preferences {
  country: string
  owned: Record<string,number>
}
export type V = [number,number,number]
// Day goes with the light theme and dusk with the dark one.
export type LightLevel = 'day' | 'dusk'
export const pitch = 0.4
export const workspace = 256
export const maximum = 10000
export const maximumArea = 500000
export function newId() {
  return 'set-' + [...crypto.getRandomValues(new Uint8Array(12))].map(n=>n.toString(16).padStart(2,'0')).join('')
}
export function blank(name='Untitled set',target=500):Project {
  return {format, id:newId(), name, target, limit:false, pieces:[], stages:['My build'], revision:0}
}
export const turn = (r:number) => (r%4+4)%4
