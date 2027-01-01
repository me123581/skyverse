# Records the story's lines with Kokoro 1.0 (Apache-2.0), run on this computer:
# nothing is sent anywhere. pip install kokoro-onnx, and the two model files
# from https://github.com/thewh1teagle/kokoro-onnx/releases
#   python3 scripts/voices.py <folder of the model> lines.json <which voices, 0 or 1> <out>
# One file for each part and voice, its lines one after another, and when
# each begins and ends.
import json,sys,subprocess,os
import numpy as np
from kokoro_onnx import Kokoro
home,lines,which,out=sys.argv[1],json.load(open(sys.argv[2])),int(sys.argv[3]),sys.argv[4]
k=Kokoro(home+'/full.onnx',home+'/voices-v1.0.bin')
# Each is a blend of two voices, {name: share}, and a pace; `uk` reads British.
voice={
 'hero':[({'am_michael':.7,'am_puck':.3},1.06),({'af_heart':.75,'af_bella':.25},1.04)],
 'partner':[({'am_puck':.75,'am_echo':.25},1.12),({'af_bella':.7,'af_nova':.3},1.1)],
 'mentor':[({'bf_emma':.8,'bf_isabella':.2},.95),({'bm_george':.8,'bm_lewis':.2},.95)],
 'toll':[({'bm_lewis':.6,'am_onyx':.4},.95),({'bf_isabella':.6,'af_kore':.4},.98)],
 'lull':[({'af_nicole':1},1.05),({'bm_daniel':.6,'bm_fable':.4},.9)],
 'cinder':[({'am_fenrir':.8,'am_adam':.2},.98),({'af_kore':.5,'af_sarah':.5},1.0)],
 'gale':[({'af_aoede':.6,'af_sky':.4},1.08),({'am_liam':.6,'am_fenrir':.4},1.05)],
 'dredge':[({'am_onyx':.7,'bm_lewis':.3},.9),({'af_alloy':.6,'bf_alice':.4},.92)]}
# The finish: no rumble, a little warmth and air, levels held even. It adds no
# delay, so the times below stay true.
finish='highpass=f=75,equalizer=f=190:t=q:w=1:g=1.5,equalizer=f=3200:t=q:w=1.2:g=2,equalizer=f=8500:t=q:w=1:g=1.5,acompressor=threshold=-20dB:ratio=2.6:attack=6:release=140:makeup=1.6,alimiter=limit=.95:level=0:latency=1'
times={}
for part in voice:
    blend,pace=voice[part][which]
    style=sum(k.get_voice_style(n)*w for n,w in blend.items()).astype(np.float32)
    lang='en-gb' if next(iter(blend))[0]=='b' else 'en-us'
    track=[np.zeros(6000,np.float32)]; at=6000
    for l in [l for l in lines if l['part']==part]:
        words=l['words']
        # Said the way it is meant: shouts quicker, questions and short answers slower.
        speed=pace*(1.06 if words.endswith('!') else .97 if words.endswith('?') or len(words)<28 else 1)
        s,rate=k.create(words,voice=style,speed=speed,lang=lang); assert rate==24000
        s=np.asarray(s,np.float32); loud=np.nonzero(np.abs(s)>.004)[0]; s=s[max(0,loud[0]-1200):loud[-1]+3600]
        s=s*(.1/max(.01,np.sqrt(np.mean(s**2)))); s=np.tanh(s*1.05)/1.05
        times[l['key']]=[round(at/24000,3),round(len(s)/24000,3)]; track+=[s,np.zeros(7200,np.float32)]; at+=len(s)+7200
    f=f'{out}/{part}{which}'; np.concatenate(track).tofile(f+'.f32')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar','24000','-ac','1','-i',f+'.f32','-af',finish,'-ar','24000','-b:a','56k',f+'.mp3'],check=True); os.remove(f+'.f32')
    print(part,which,flush=True)
json.dump(times,open(f'{out}/times{which}.json','w'))
