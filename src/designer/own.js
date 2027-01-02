// A loaded model moves on its own skeleton: every joint turns as the game's
// does, and sits where the model's own limbs put it. Nothing is stretched.
import * as T from 'three'

// `seats`: our bones' names → where each joint is in the fitted body at rest.
// `low`: its lowest point at rest. All in the bind space of `like`.
export class OwnSkeleton extends T.Skeleton {
  constructor(like,bind,index,seats,low) {
    super(like.bones,like.boneInverses)
    this.parents = like.bones.map(b=>like.bones.indexOf(b.parent))
    this.seats = like.bones.map((b,i)=>{
      const at = new T.Vector3().setFromMatrixPosition(bind[i])
      const own = seats.get(b.name)
      return own ? own.clone() : at
    })
    // Parents before their children, whatever order the file has.
    const order = [], seen = new Set()
    const visit = i => { if (i < 0 || seen.has(i)) return; seen.add(i); visit(this.parents[i]); order.push(i) }
    like.bones.forEach((_,i)=>visit(i))
    this.order = order
    this.turns = like.bones.map(()=>new T.Matrix4())
    this.rest = bind.map(m=>new T.Vector3().setFromMatrixPosition(m))
    this.ends = ['foot_l','foot_r','hand_l','hand_r'].map(n=>index[n])
    this.head = index.head
    this.soles = [0,1].map(k=>this.seats[this.ends[k]].y-low-this.rest[this.ends[k]].y)
  }
  update() {
    const {bones,boneInverses,boneMatrices,parents,seats,turns,rest,ends} = this
    for (const i of this.order) {
      const m = turns[i].multiplyMatrices(bones[i].matrixWorld,boneInverses[i]), p = parents[i]
      if (p < 0) continue
      // The joint goes where its parent carries it.
      a.copy(seats[i]).applyMatrix4(turns[p])
      b.copy(seats[i]).applyMatrix4(m)
      const e = m.elements
      e[12] += a.x-b.x; e[13] += a.y-b.y; e[14] += a.z-b.z
    }
    // Then the whole body moves so that its feet stand where ours do, or,
    // hanging by a raised hand, that hand holds where ours does.
    const top = c.setFromMatrixPosition(bones[this.head].matrixWorld).y
    shift.set(0,0,0)
    let all = 0
    ends.forEach((i,k)=>{
      const game = b.copy(rest[i]).applyMatrix4(d.multiplyMatrices(bones[i].matrixWorld,boneInverses[i]))
      const t = Math.min(1,Math.max(0,(game.y-top)/.3)), w = k < 2 ? 1 : 6*t*t*(3-2*t)
      if (!w) return
      a.copy(seats[i]).applyMatrix4(turns[i])
      if (k < 2) a.y -= this.soles[k]
      shift.addScaledVector(game.sub(a),w); all += w
    })
    shift.divideScalar(all)
    turns.forEach((m,i)=>{
      const e = m.elements
      e[12] += shift.x; e[13] += shift.y; e[14] += shift.z
      m.toArray(boneMatrices,16*i)
    })
    if (this.boneTexture) this.boneTexture.needsUpdate = true
  }
}
const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), d = new T.Matrix4(), shift = new T.Vector3()
