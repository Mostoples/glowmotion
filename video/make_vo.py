"""Voiceover for the company profile. Public marketing copy only (edge-tts neural voice)."""
import asyncio, json, sys, edge_tts, subprocess, pathlib
A=pathlib.Path(__file__).parent/'audio'
VOICE=sys.argv[1] if len(sys.argv)>1 else 'en-US-AvaMultilingualNeural'; RATE=sys.argv[2] if len(sys.argv)>2 else '+0%'
LINES=[
"About one in three hundred people live with schizophrenia.",
"After a first episode, four in five relapsed within five years.",
"GlowMotion adds movement to care: swing the light stick controller to the beat.",
"A smartwatch tracks digital biomarkers, and the tempo follows.",
"With consent, Glimo, our AI, shares what differs from your usual.",
"Dignity, evidence, privacy, a human in the loop.",
"Today: a concept, two playable demos, and simulations.",
"Next: an ethics-approved pilot.",
"Move with us."]
async def one(i,t):
    c=edge_tts.Communicate(t,VOICE,rate=RATE,boundary='WordBoundary'); w=[]
    with open(A/f'vo{i}.mp3','wb') as f:
        async for ch in c.stream():
            if ch['type']=='audio': f.write(ch['data'])
            elif ch['type']=='WordBoundary': w.append([ch['offset']/1e7,(ch['offset']+ch['duration'])/1e7,ch['text']])
    subprocess.run(['ffmpeg','-y','-v','error','-i',str(A/f'vo{i}.mp3'),'-ar','48000','-ac','1',str(A/f'vo{i}.wav')],check=True)
    return dict(text=t,words=w)
ONLY=[int(x) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else range(len(LINES))   # optional: line numbers to redo, others stay as they are
old=json.load(open(A/'vo.json')) if len(sys.argv)>3 else None
r=[asyncio.run(one(i,t)) if i in ONLY else old[i] for i,t in enumerate(LINES)]
json.dump(r,open(A/'vo.json','w'),indent=1)
print('words',sum(len(t.replace(':','').split()) for t in LINES),'speech',sum(x['words'][-1][1]-x['words'][0][0] for x in r))
for x in r: print(round(x['words'][0][0],2),round(x['words'][-1][1],2),x['text'])
