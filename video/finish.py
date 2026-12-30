"""Mux, web versions, posters, and technical QA. python finish.py"""
import subprocess as sp,pathlib,json,re,sys,numpy as np
V=pathlib.Path(__file__).parent; OUT=V/'build/out'; OUT.mkdir(parents=True,exist_ok=True)  # new files land here; swap them in after the checks
J=dict(showreel=('GlowMotion_Showreel',29.3),showreel_tall=('GlowMotion_Showreel_Vertical',29.3),profile=('GlowMotion_CompanyProfile',29.6))
C=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv']
run=lambda *a:sp.run(['ffmpeg','-y','-v','error',*map(str,a)],check=True)
LUM='--lum' in sys.argv; sys.argv=[a for a in sys.argv if a!='--lum']
for k,(n,pt) in J.items():
    if sys.argv[1:] and k not in sys.argv[1:]: continue
    src,wav=V/f'build/{k}.mp4',V/f"audio/{k.split('_')[0]}_mix.wav"; out=OUT/f'{n}.mp4'; web=OUT/f'{n}_web.mp4'
    if not LUM: run('-i',src,'-i',wav,'-map','0:v','-map','1:a','-frames:v',900,'-c:v','libx264','-preset','slow','-crf',17,'-pix_fmt','yuv420p','-r',30,*C,'-c:a','aac','-b:a','320k','-ar',48000,'-t','30','-movflags','+faststart',out)
    if not LUM: run('-i',src,'-i',wav,'-map','0:v','-map','1:a','-frames:v',900,'-c:v','libx264','-preset','slow','-crf',22,'-maxrate','2800k','-bufsize','5600k','-pix_fmt','yuv420p','-r',30,*C,'-c:a','aac','-b:a','192k','-ar',48000,'-t','30','-movflags','+faststart',web)
    if LUM: out=src
    else: run('-ss',pt,'-i',out,'-frames:v',1,'-q:v',2,OUT/f'{n}_poster.jpg')
    for f in(() if LUM else (out,web)):
        p=json.loads(sp.run(['ffprobe','-v','error','-count_frames','-show_format','-show_streams','-of','json',str(f)],capture_output=True,text=True).stdout)
        v,a=p['streams'];e=sp.run(['ffmpeg','-hide_banner','-nostats','-i',str(f),'-af','ebur128=peak=true','-vf','blackdetect=d=0.05:pix_th=0.03,freezedetect=n=-70dB:d=0.3','-f','null','-'],capture_output=True,text=True).stderr
        s=e[e.rindex('Summary'):]
        print(f.name,'%.1f MB'%(f.stat().st_size/1e6),'fmt',p['format']['duration'],'v',v['duration'],v['nb_read_frames'],v['codec_name'],v['pix_fmt'],v['width'],v['height'],v['r_frame_rate'],'a',a['codec_name'],a['sample_rate'],a['duration'],'|',re.search(r'I:\s+\S+ LUFS',s)[0],re.search(r'Peak:\s+\S+ dBFS',s)[0],'| black/freeze',re.findall(r'(black_start:\S+|freeze_start: \S+)',e))
    # luminance safety: WCAG-style general flash = pair of opposing changes >=10% relative luminance (darker <0.8) on 25%+ of the frame, max per 1 s window
    w,h=(54,96) if 'tall' in k else (96,54);d=np.frombuffer(sp.run(['ffmpeg','-v','error','-i',str(out),'-vf',f'scale={w}:{h}:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'],capture_output=True).stdout,np.uint8).reshape(-1,h,w,3)/255.
    lin=np.where(d<=.04045,d/12.92,((d+.055)/1.055)**2.4); Y=lin@[.2126,.7152,.0722]; m=Y.mean((1,2))
    def swings(x,thr):   # times of successive opposing excursions >= thr
        ev=[];lo=hi=x[0];dr=0
        for i,q in enumerate(x):
            lo=min(lo,q);hi=max(hi,q)
            if q-lo>=thr and dr!=1 and lo<.8: ev.append(i);dr=1;hi=q;lo=q
            elif hi-q>=thr and dr!=-1 and q<.8: ev.append(i);dr=-1;lo=q;hi=q
            elif dr==1: lo=q if q>hi-1e-9 else lo
            elif dr==-1: hi=q if q<lo+1e-9 else hi
        return ev
    ev=swings(m,.10); mx=max([sum(1 for b in ev if a<=b<a+30) for a in ev] or [0])
    ec=np.zeros((900,h,w),bool)
    for y in range(h):
        for x in range(w):
            for i in swings(Y[:,y,x],.10): ec[i,y,x]=1
    c=np.cumsum(np.concatenate([np.zeros((1,h,w)),ec]),0); area=[((c[min(i+30,900)]-c[i])>=4).mean() for i in range(900)]   # 4 transitions = 2 flashes
    a3=[((c[min(i+30,900)]-c[i])>=6).mean() for i in range(900)]
    print('  luminance: mean %.3f max %.3f'%(m.mean(),m.max()),'| large mean changes at',[round(i/30,2) for i in ev],'max per s',mx,'| seconds with >=2 flashes on >25%% of the frame: %s'%sorted({round(i/30,1) for i in range(0,900,3) if area[i]>.25}),'| area with >=2 flashes/s: %.1f%% (t=%.1f), >=3: %.1f%% (t=%.1f, over 25%% at %s)'%(100*max(area),np.argmax(area)/30,100*max(a3),np.argmax(a3)/30,sorted({round(i/30,1) for i in range(900) if a3[i]>.25})))
