# Makes a Mac disk image on any computer: the app, a link to Applications and
# the picture behind them (art.mjs).
#   dmg.py <Skyverse.app> <art folder> <out.dmg> <license>
# Needs mkfs.hfsplus, the `hfsplus` and `dmg` of github.com/mozilla/libdmg-hfsplus
# in DMGTOOLS, and pip's ds_store, mac_alias and pillow.
import sys,os,subprocess,shutil,struct,tempfile,datetime
from PIL import Image
from ds_store import DSStore
from mac_alias import Alias
from mac_alias.alias import VolumeInfo,TargetInfo
app,art,out,lic=[os.path.abspath(p) for p in sys.argv[1:5]]
hfs,dmg=[os.path.join(os.environ['DMGTOOLS'],t) for t in ('hfs/hfsplus','dmg/dmg')]
work=tempfile.mkdtemp(dir=os.path.dirname(out)); root=work+'/root'; image=work+'/image'
quiet=dict(check=True,stdout=subprocess.DEVNULL)
os.makedirs(root+'/.background')
# One picture with both sizes in it, so that it is sharp on every screen.
one,two=[Image.open(f'{art}/dmg{k}.png').convert('RGB') for k in (1,2)]
one.save(root+'/.background/window.tiff',save_all=True,append_images=[two],compression='tiff_lzw',dpi=(72,72))
from PIL import TiffImagePlugin
# (The larger one is drawn at the same size: 144 dots to the inch.)
frames=[]
for im,d in ((one,72),(two,144)):
    i=TiffImagePlugin.ImageFileDirectory_v2(); i[282]=float(d); i[283]=float(d); i[296]=2; im.encoderinfo={}; frames.append((im,i,d))
with TiffImagePlugin.AppendingTiffWriter(root+'/.background/window.tiff',True) as f:
    for im,i,d in frames: im.save(f,format='TIFF',compression='tiff_lzw',dpi=(d,d)); f.newFrame()
size=sum(os.lstat(os.path.join(d,f)).st_size for d,_,fs in os.walk(app) for f in fs)
with open(image,'wb') as f: f.truncate((size//2**20+60)*2**20)
subprocess.run(['mkfs.hfsplus','-v','Skyverse',image],**quiet)
header=open(image,'rb').read(1536)[1024:]
made=struct.unpack('>I',header[16:20])[0]; when=datetime.datetime(1904,1,1,tzinfo=datetime.timezone.utc)+datetime.timedelta(seconds=made)
# The picture goes in first, so its numbers are the first a new disk gives.
def call(*a): subprocess.run([hfs,image,*a],**quiet)
call('mkdir','.background'); call('add',root+'/.background/window.tiff','.background/window.tiff')
first=16
volume=VolumeInfo('Skyverse',when,b'H+',0,0,b'\0\0',posix_path='/Volumes/Skyverse')
target=TargetInfo(0,'window.tiff',first,first+1,when,b'\0\0\0\0',b'\0\0\0\0',folder_name='.background',cnid_path=[first],carbon_path='Skyverse:.background:\0window.tiff',posix_path='/.background/window.tiff')
with DSStore.open(root+'/.DS_Store','w+') as d:
    d['.']['vSrn']=('long',1)
    d['.']['bwsp']={'ShowStatusBar':False,'ContainerShowSidebar':False,'ShowPathbar':False,'ShowSidebar':False,'ShowTabView':False,'ShowToolbar':False,'SidebarWidth':0,'PreviewPaneVisibility':False,'WindowBounds':'{{240, 160}, {660, 448}}'}
    d['.']['icvp']={'viewOptionsVersion':1,'backgroundType':2,'backgroundImageAlias':Alias(volume=volume,target=target).to_bytes(),'backgroundColorRed':1.0,'backgroundColorGreen':1.0,'backgroundColorBlue':1.0,
      'gridOffsetX':0.0,'gridOffsetY':0.0,'gridSpacing':100.0,'arrangeBy':'none','showIconPreview':False,'showItemInfo':False,'labelOnBottom':True,'textSize':14.0,'iconSize':112.0,'scrollPositionX':0.0,'scrollPositionY':0.0}
    d['.']['icvl']=('type',b'icnv')
    for name,at in {'Skyverse.app':(170,196),'Applications':(490,196),'License.txt':(170,640),'.background':(490,640)}.items(): d[name]['Iloc']=at
call('add',root+'/.DS_Store','.DS_Store')
call('symlink','Applications','/Applications'); call('add',lic,'License.txt')
box=work+'/box'; os.makedirs(box); shutil.copytree(app,box+'/Skyverse.app',symlinks=True)
subprocess.run([hfs,image,'--symlinks','clone_link','addall',box],**quiet)
subprocess.run([dmg,'build',image,out],**quiet)
if os.environ.get('KEEP'): print(work)
else: shutil.rmtree(work)
print(os.path.basename(out),os.path.getsize(out)//2**20,'MB')
