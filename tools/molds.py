"""Prepare the table molds and optional inspection meshes from a local LDraw Parts Library.
python3 tools/molds.py /path/to/complete.zip
Mesh format is documented by the reader in src/render/molds.ts. Files carry no
store data or part-choice logic. Only this offline conversion needs the archive.
"""
import math
import re
import struct
import sys
import zipfile
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

MOLDS = """
98283 15533 30136 3633 2489 16577 15254 6182 3659 13965 88292 2577 76797
3039 3040b 3037 3045 3688 3678b 60481 3685 22388 3044c 54200 85984
3062b 59900 3941 87580 6141 85861 98138 6141 4032a 2420 2357 32064c 3700 3707
60592 38320 60593 60607 60596 60623 30044 30046 60601 2423 2417 32607 24866
3815b 3816c 3817c 973 3818 3819 3820 3626c 3844 11256 64807 88283 89520 92081 62810
4495b 30374 30367c 85080
87081 3185 19121 15332 6231 4865b 87552 87544 15207 14718 59349 60593 60601 60602 24246 25269 14769 2412b 99563 30357 30565 6003 60474 11213 24299 24307 43723 43722 41770 41769 78443 78444 30503 32059 2343 64644 30367c 30151b
"""
INSPECTION = """
3001 3003 3004 3005 3010 3009 3622 3002 2456 3008 3007 14716 3245c 2453b 6111 6112 2465
3020 3022 3023 3024 3021 3623 3710 78329 3666 3460 4477 60479 3795 3034 3832 2445 91988
4282 11212 3031 3032 3035 3030 3029 3958 3036 3033 3028 3027 41539 92438 91405
2431 3068b 3069b 3070b 63864 6636 4162 26603 87079 69729 1751 10202
"""
public = Path(__file__).resolve().parents[1] / "public"
lib = zipfile.ZipFile(sys.argv[1])
files = {p.lower(): p for p in lib.namelist()}
credit = {}
ident = (1,0,0, 0,1,0, 0,0,1)

def dot(a,b):
    return sum(i*j for i,j in zip(a,b))

def unit(a):
    s = math.sqrt(dot(a,a)) or 1
    return tuple(i/s for i in a)

def sub(a,b):
    return tuple(i-j for i,j in zip(a,b))

def cross(a,b):
    x,y,z = a
    u,v,w = b
    return (y*w-z*v, z*u-x*w, x*v-y*u)

def xf(m,t,p):
    return tuple(dot(m[3*i:3*i+3],p)+t[i] for i in range(3))

@lru_cache(maxsize=None)
def triangles(name):
    name=name.lower().replace('\\','/')
    src=next((files[k+name] for k in ('ldraw/parts/','ldraw/p/') if k+name in files), None)
    if not src:
        raise ValueError('Missing '+name)
    lines=lib.read(src).decode('utf-8-sig').splitlines()
    info=[line for line in lines if line.startswith(('0 Author:','0 !LICENSE','0 !HISTORY'))]
    if not any('!LICENSE' in line for line in info):
        raise ValueError('Unlicensed '+src)
    credit[src]=[lines[0],*info]
    result=[]
    invert=False
    clockwise=False
    for ln in lines:
        words=ln.split()
        if not words: continue
        if words[0]=='0':
            if 'BFC' in words:
                if 'INVERTNEXT' in words: invert=True
                if 'CCW' in words or 'CW' in words: clockwise='CW' in words
        elif words[0]=='1':
            v=list(map(float,words[2:14]))
            m=v[3:]
            mirrored=dot(cross(m[:3],m[3:6]),m[6:])<0
            flip=invert!=mirrored
            invert=False
            for tri in triangles(' '.join(words[14:])):
                fx=tuple(xf(m,v[:3],p) for p in tri)
                result.append(fx[::-1] if flip else fx)
        elif words[0] in ('3','4'):
            points=[tuple(map(float,words[i:i+3])) for i in range(2,len(words),3)]
            if clockwise: points.reverse()
            result.append(tuple(points[:3]))
            if len(points)==4: result.append((points[0],points[2],points[3]))
    return result

def compact(tris):
    # Smooth only small dihedral angles. Preserve the edge at each sharp seam.
    uses=defaultdict(set)
    faces=[]
    for tri in tris:
        pts=[tuple(round(n*100) for n in p) for p in tri]
        normal=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])))
        if dot(normal,normal)<.5:continue
        normal=tuple(round(n,5) for n in normal)
        for p in pts:uses[p].add(normal)
        faces.append((pts,normal))
    verts={}
    indices=[]
    for tri,n in faces:
        for p in tri:
            near=[v for v in uses[p] if dot(n,v)>.819]
            avg=unit(tuple(sum(nums) for nums in zip(*near)))
            key=(*p,*(round(i*127) for i in avg))
            if key not in verts:verts[key]=len(verts)
            indices.append(verts[key])
    return verts,indices

def write_meshes(names,output):
    molds=list(dict.fromkeys(names.split()))
    with open(output,'wb') as out:
        out.write(struct.pack('<I',len(molds)))
        for key in molds:
            vertices,idx=compact(triangles(key+'.dat'))
            assert vertices and len(vertices)<65536
            mins,maxs=([op(col)/100 for col in list(zip(*vertices))[:3]] for op in (min,max))
            print(key,len(idx)//3,mins,maxs)
            out.write(struct.pack('<12sII',key.encode(),len(vertices),len(idx)))
            for v in vertices:out.write(struct.pack('<3h3bx',*v))
            out.write(struct.pack('<%dH'%len(idx),*idx))
def build():
    write_meshes(MOLDS,public/'molds.bin')
    write_meshes(INSPECTION,public/'inspect.bin')
    with open(public/'ldraw-credits.txt','w') as f:
        print('Selected geometry derived from the LDraw.org Parts Library.\n'
              'Source archive https://library.ldraw.org/library/updates/complete.zip\n'
              'Changes by Brickyard include flattening references, triangulation, omission of lines,\n'
              'quantization, vertex normals, material replacement and assembly transforms.\n'
              'Creative Commons Attribution 4.0 https://creativecommons.org/licenses/by/4.0/\n'
              'For dual-licensed files see also https://creativecommons.org/licenses/by/2.0/\n'
              'CC0 https://creativecommons.org/publicdomain/zero/1.0/\n',file=f)
        print(lib.read('ldraw/CAreadme.txt').decode('utf-8-sig').replace('\r',''),file=f)
        for path,info in sorted(credit.items()):
            print('\nhttps://library.ldraw.org/library/official/'+path[6:],*info,sep='\n',file=f)

if __name__=='__main__':build()
