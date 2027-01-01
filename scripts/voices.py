# Records the story's lines with Kokoro (Apache-2.0), run on this computer.
#   python3 scripts/voices.py <folder of kokoro-en-v0_19> lines.json <which voices, 0 or 1> <out>
# One file for each part and voice, its lines one after another, and when
# each begins and ends.
import json,sys,subprocess,os
import numpy as np, sherpa_onnx as so
home,lines,which,out=sys.argv[1],json.load(open(sys.argv[2])),int(sys.argv[3]),sys.argv[4]
# af, bella, nicole, sarah, sky | adam, michael | emma, isabella | george, lewis
voice={'hero':[(5,1.0),(3,1.0)],'partner':[(6,1.06),(4,1.06)],'mentor':[(7,.94),(9,.94)],'toll':[(9,.92),(8,.95)],
  'lull':[(2,.95),(10,.9)],'cinder':[(5,.9),(1,.95)],'gale':[(1,1.0),(6,1.0)],'dredge':[(10,.86),(8,.9)]}
k=so.OfflineTtsKokoroModelConfig(model=home+'/model.onnx',voices=home+'/voices.bin',tokens=home+'/tokens.txt',data_dir=home+'/espeak-ng-data')
tts=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=k,num_threads=2)))
times={}
for part in voice:
    sid,speed=voice[part][which]; track=[np.zeros(6000,np.float32)]; at=6000
    for l in [l for l in lines if l['part']==part]:
        a=tts.generate(l['words'],sid=sid,speed=speed); s=np.array(a.samples,np.float32); assert a.sample_rate==24000
        loud=np.nonzero(np.abs(s)>.004)[0]; s=s[max(0,loud[0]-1200):loud[-1]+3600]
        s=s*(.11/max(.01,np.sqrt(np.mean(s**2)))); s=np.tanh(s*1.1)/1.1
        times[l['key']]=[round(at/24000,3),round(len(s)/24000,3)]; track+=[s,np.zeros(7200,np.float32)]; at+=len(s)+7200
    f=f'{out}/{part}{which}'; np.concatenate(track).tofile(f+'.f32')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar','24000','-ac','1','-i',f+'.f32','-b:a','40k',f+'.mp3'],check=True); os.remove(f+'.f32')
    print(part,which,flush=True)
json.dump(times,open(f'{out}/times{which}.json','w'))
