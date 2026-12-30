"""Places the voice lines, writes the subtitle cues (from the real word timings) and the SRT."""
import json,pathlib,re
A=pathlib.Path(__file__).parent/'audio';vo=json.load(open(A/'vo.json'))
AT=[.40,3.35,7.10,11.45,15.25,18.75,21.58,25.52,28.05]; out=[]
for a,x in zip(AT,vo):
    w0,w1=x['words'][0][0],x['words'][-1][1]; at=a-w0; out.append(dict(at=at,start=a,end=at+w1,text=x['text'],words=[[at+p,at+q,t] for p,q,t in x['words']]))
cues=[]
for x in out:
    tok=x['text'].split(); W=x['words']; assert len(tok)==len(W) or print('tok mismatch',tok,[w[2] for w in W])
    # break long lines at punctuation nearest the middle
    cut=None
    if len(x['text'])>62:
        c=[i+1 for i,t in enumerate(tok[:-1]) if t[-1] in ',:.']; cut=min(c,key=lambda i:abs(len(' '.join(tok[:i]))-len(x['text'])/2)) if c else None
    parts=[(0,cut),(cut,len(tok))] if cut else [(0,len(tok))]
    for a,b in parts: cues.append([W[a][0],W[min(b,len(W))-1][1],' '.join(tok[a:b])])
for i,c in enumerate(cues):
    nxt=cues[i+1][0] if i+1<len(cues) else 30; c[0]=max(0,c[0]-.05); c[1]=min(c[1]+.35,nxt-.09)
for i,x in enumerate(out): print(round(x['start'],2),round(x['end'],2),'gap',round((out[i+1]['start'] if i+1<len(out) else 30)-x['end'],2),x['text'])
json.dump(out,open(A/'vo_schedule.json','w'),indent=1); json.dump(cues,open(A.parent/'src/assets/cues.json','w'))
f=lambda t:'00:00:%02d,%03d'%(int(t),round(t%1*1000)%1000)
import sys
open(sys.argv[1] if len(sys.argv)>1 else A.parent/'GlowMotion_CompanyProfile.srt','w',encoding='utf8').write('\n'.join(f'{i+1}\n{f(a)} --> {f(b)}\n{t}\n' for i,(a,b,t) in enumerate(cues)))
for c in cues: print('%.2f %.2f %d cps'%(c[0],c[1],len(c[2])/(c[1]-c[0])),c[2])
