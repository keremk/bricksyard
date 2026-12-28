"""Write a local triangle test fixture from an LDraw library and LDR file.
This includes the real underside of each rectangular brick and the studs.
No generated data is redistributed. Run from the repository root.
"""
from pathlib import Path
import struct
import sys
import molds

ldr=Path(sys.argv[2])
refs={line.split()[-1].lower() for line in ldr.read_text().splitlines() if line.startswith('1 ')}
with open(ldr.with_suffix('.solids'),'wb') as out:
    for ref in sorted(refs):
        tris=molds.triangles(ref)
        out.write(struct.pack('<20sI',ref.encode(),len(tris)))
        for t in tris:
            out.write(struct.pack('<9f',*(c for pt in t for c in pt)))
print(len(refs),'part files for geometry check')
