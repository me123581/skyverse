"""Build the player's model from free data alone, with no download by hand.

  python3 scripts/freerig.py MPFB_DATA out/scans/Carla.glb

An alternative to scripts/rig.py, which needs two archives from Renderpeople.
The body is MakeHuman's (MPFB 2 data, CC0 1.0), as in scripts/person.py. The
skeleton is made here: its limb lengths are those of the recorded poses in
src/crowd/poses.js, and its bind pose is the one the tailoring is cut for
(millimetres in src/player: eyes at 1615, arms down at 45 degrees). The walk
is a single still pose: the game asks for the clip but moves the figure itself.
The node keeps the name the pack looks for.
"""
import json, os, struct, sys, tempfile
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import person as P

ROOK = {
    'macro': {'gender': 0, 'age': .5, 'muscle': .55, 'weight': .42, 'height': .5, 'proportions': .7,
              'african': .3, 'asian': .25, 'caucasian': .45},
    'targets': {'head/head-oval': .4, 'neck/neck-scale-horiz-decr': .4, 'neck/neck-scale-depth-decr': .3},
    'girth': {'thigh': .95, 'calf': .92}, 'grey': 150}
DIGITS = ('thumb', 'index', 'middle', 'ring', 'pinky')
unit = P.unit

def skeleton(J):
    """Bones in order, parents first: (name, parent, 4x4 bind matrix) in metres, +Y up, +Z forward."""
    at, turn, parent, order = {}, {}, {}, []
    def bone(name, up, p, R=None):
        order.append(name); parent[name] = up
        at[name] = np.array(p, float); turn[name] = np.eye(3) if R is None else R
    bone('root', None, (0, 0, 0))
    bone('hip', 'root', (0, .974, -.018))
    bone('spine_01', 'hip', (0, 1.092, -.018))
    bone('spine_02', 'spine_01', (0, 1.210, -.020))
    bone('spine_03', 'spine_02', (0, 1.328, -.022))
    bone('neck', 'spine_03', (0, 1.4465, -.018))
    bone('head', 'neck', (0, 1.508, -.001))
    bone('head_end', 'head', (0, 1.695, -.001))
    for s, k in ((1, 'l'), (-1, 'r')):
        bone(f'eye_{k}', 'head', (s*.0315, 1.615, .086))
    for s, k in ((1, 'l'), (-1, 'r')):
        bone(f'shoulder_{k}', 'spine_03', (s*.028, 1.392, -.012))
        arm = np.array([s*.160, 1.380, -.022])
        down = unit(np.array([s, -1., 0]))
        bone(f'upperarm_{k}', f'shoulder_{k}', arm)
        elbow = arm+.2415*down
        bone(f'lowerarm_{k}', f'upperarm_{k}', elbow)
        # A relaxed elbow, bent a little forward.
        fore = unit(down+np.array([0, 0, .07]))
        wrist = elbow+(.2867 if s > 0 else .2779)*fore
        bone(f'hand_{k}', f'lowerarm_{k}', wrist)
        # MakeHuman's own finger joints, set on the wrist: the hand runs on
        # from the forearm, thumb forward and palm to the body.
        j = lambda n: J[n][0]
        H = j(f'hand_{k}')
        src = P.frame(j(f'middle_01_{k}')-H, j(f'index_01_{k}')-j(f'pinky_01_{k}'))
        ahead = np.array([0, 0, 1.])
        dst = P.frame(fore, ahead)
        size = .0805/np.linalg.norm(j(f'middle_01_{k}')-H)
        carry = lambda p: wrist+size*(dst@src.T@(p-H))
        out = unit(np.array([s, 1., 0]))
        for f in DIGITS:
            pts = [carry(j(f'{f}_0{i}_{k}')) for i in (1, 2, 3)]+[carry(J[f'{f}_03_{k}'][1])]
            # The axis a finger curls about: square to its bones, or, where
            # they run straight, to the line across the knuckles.
            across = carry(j(f'index_01_{k}'))-carry(j(f'pinky_01_{k}'))
            for i in range(4):
                a, b = (pts[i], pts[i+1]) if i < 3 else (pts[2], pts[3])
                x = unit(b-a)
                if f == 'thumb':
                    palm = -out*.35-ahead*.55+unit(np.cross(x, out))*0
                    palm = palm-x*palm.dot(x)
                else:
                    palm = np.cross(across, x)*s
                    if palm.dot(out) > 0: palm = -palm
                palm = unit(palm)
                # Left: x out along the finger, y to the palm. Right: both turned.
                X, Y = s*x, s*palm
                name = f'{f}_0{i+1}_{k}' if i < 3 else f'{f}_end_{k}'
                up = f'hand_{k}' if i == 0 else f'{f}_0{i}_{k}'
                bone(name, up, pts[i], np.stack([X, Y, np.cross(X, Y)], 1))
    for s, k, foot in ((1, 'l', .086), (-1, 'r', .097)):
        top = np.array([s*.1118, .974, -.018])
        up, low = (.4727, .3646) if s > 0 else (.4738, .3640)
        # The knee sits a little ahead of the line from hip to ankle.
        span = up+low-.0012
        dx = s*foot-top[0]; dz = -.004
        ankle = np.array([s*foot, top[1]-np.sqrt(span**2-dx**2-dz**2), top[2]+dz])
        line = unit(ankle-top)
        along = (up**2-low**2+span**2)/(2*span)
        ahead = np.array([0, 0, 1.]); ahead = unit(ahead-line*ahead.dot(line))
        knee = top+line*along+ahead*np.sqrt(max(0, up**2-along**2))
        bone(f'upperleg_{k}', 'hip', top)
        bone(f'lowerleg_{k}', f'upperleg_{k}', knee)
        bone(f'lowerleg_twist_{k}', f'lowerleg_{k}', knee+(ankle-knee)*.5)
        bone(f'foot_{k}', f'lowerleg_{k}', ankle)
        bone(f'ball_{k}', f'foot_{k}', ankle+np.array([s*.008, -.065, .129]))
        bone(f'foot_end_{k}', f'ball_{k}', ankle+np.array([s*.010, -.070, .200]))
    out = []
    for n in order:
        M = np.eye(4); M[:3, :3] = turn[n]; M[:3, 3] = at[n]
        out.append((n, parent[n], M))
    return out

def quat(R):
    """Unit quaternion (x, y, z, w) of a rotation matrix."""
    K = np.array([[R[0,0]-R[1,1]-R[2,2], 0, 0, 0], [R[0,1]+R[1,0], R[1,1]-R[0,0]-R[2,2], 0, 0],
                  [R[0,2]+R[2,0], R[1,2]+R[2,1], R[2,2]-R[0,0]-R[1,1], 0],
                  [R[2,1]-R[1,2], R[0,2]-R[2,0], R[1,0]-R[0,1], R[0,0]+R[1,1]+R[2,2]]])/3
    w, v = np.linalg.eigh(K)
    q = v[:, -1]
    return q if q[3] >= 0 else -q

def bare(bones, path):
    """The skeleton alone, as the glTF scripts/person.py reads its rig from."""
    index = {n: i+1 for i, (n, _, _) in enumerate(bones)}
    world = {n: M for n, _, M in bones}
    nodes = [dict(name='Carla', mesh=0, skin=0)]
    for n, up, M in bones:
        L = np.linalg.inv(world[up])@M if up else M
        node = dict(name=n, translation=L[:3, 3].tolist(), rotation=quat(L[:3, :3]).tolist())
        kids = [index[c] for c, p, _ in bones if p == n]
        if kids: node['children'] = kids
        nodes.append(node)
    ibm = np.array([np.linalg.inv(M).T for _, _, M in bones], np.float32)
    write_glb(path, dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[0, 1])], nodes=nodes,
        skins=[dict(skeleton=1, joints=list(range(1, len(nodes))), inverseBindMatrices=0)],
        accessors=[dict(bufferView=0, type='MAT4', count=len(bones), componentType=5126)],
        bufferViews=[dict(buffer=0, byteOffset=0, byteLength=ibm.nbytes)]), ibm.tobytes())

def write_glb(path, j, blob):
    blob += bytes(-len(blob) % 4)
    j['buffers'] = [dict(byteLength=len(blob))]
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' '*(-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28+len(js)+len(blob)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)+js+struct.pack('<II', len(blob), 0x004E4942)+blob)

def still(path):
    """Add the clip the pack asks for: the standing pose, held."""
    j, blob = P.read_glb(path)
    blob += bytes(-len(blob) % 4)
    def add(a, kind, **bounds):
        nonlocal blob
        j['bufferViews'].append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes))
        blob += a.tobytes()
        j['accessors'].append(dict(bufferView=len(j['bufferViews'])-1, type=kind, count=len(a), componentType=5126, **bounds))
        return len(j['accessors'])-1
    hip = next(i for i, n in enumerate(j['nodes']) if n['name'] == 'hip')
    time = add(np.array([0, 1], np.float32), 'SCALAR', min=[0], max=[1])
    # The least of movements, so the packer does not drop it as no movement.
    p = np.array([j['nodes'][hip]['translation']]*2, np.float32); p[1, 1] += .001
    j['animations'] = [dict(name='Walk', channels=[dict(sampler=0, target=dict(node=hip, path='translation'))],
        samplers=[dict(input=time, output=add(p, 'VEC3'), interpolation='LINEAR')])]
    write_glb(path, j, blob)

if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    P.DATA, out = sys.argv[1:]
    V, *_ = P.build(ROOK['macro'], ROOK['targets'].items())
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        rig, who = os.path.join(tmp, 'rig.glb'), os.path.join(tmp, 'rook.json')
        bare(skeleton(P.joints(V)), rig)
        json.dump(ROOK, open(who, 'w'))
        P.main(rig, who, out)
    still(out)
