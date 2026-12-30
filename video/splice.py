"""Re-render only some frame ranges and splice them into build/<name>.mp4.  python splice.py showreel|showreel_tall|profile a:b [a:b ...]"""
import sys,subprocess as sp,pathlib
V=pathlib.Path(__file__).parent;n=sys.argv[1];src=V/f'build/{n}.mp4';tall=n.endswith('_tall');page='showreel.html?tall' if tall else n+'.html';segs=[tuple(map(int,a.split(':'))) for a in sys.argv[2:]]
inp=['-i',str(src)];f=[];lab='';cur=0;j=0
for i,(a,b) in enumerate(segs):
    o=V/f'build/{n}_{a}.mp4';sp.run([sys.executable,str(V/'cap.py'),page,str(o),f'{a}:{b}',*(['1080','1920'] if tall else [])],check=True);inp+=['-i',str(o)]
    if a>cur: f.append(f'[0:v]trim=start_frame={cur}:end_frame={a},setpts=PTS-STARTPTS[k{j}]');lab+=f'[k{j}]';j+=1
    f.append(f'[{i+1}:v]setpts=PTS-STARTPTS[s{i}]');lab+=f'[s{i}]';cur=b
if cur<900: f.append(f'[0:v]trim=start_frame={cur}:end_frame=900,setpts=PTS-STARTPTS[k{j}]');lab+=f'[k{j}]';j+=1
out=V/f'build/{n}_new.mp4';sp.run(['ffmpeg','-y','-v','error',*inp,'-filter_complex',';'.join(f)+f';{lab}concat=n={j+len(segs)}:v=1[v]','-map','[v]','-r','30','-c:v','libx264','-qp','8','-preset','veryfast','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv',str(out)],check=True);out.replace(src);print('spliced',n,segs)
