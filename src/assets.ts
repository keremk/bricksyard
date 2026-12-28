// Like Trainset, the cacheable site and the file:// edition use the same
// project, shader and renderer code. Only the source of the assets changes.
export function asset(filename:string) {
  const local=(globalThis as {brickyardAssets?:Record<string,string>}).brickyardAssets
  return local?.[filename]??(import.meta.env?.BASE_URL??'./')+filename
}
