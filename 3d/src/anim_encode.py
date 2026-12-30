"""anim_encode.py <rawdir> <outdir> <clip> [...]: bloom (post.py) on every frame, then 1080p30 H.264. Needs ffmpeg on PATH."""
import sys, os, glob, subprocess, post
raw, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
for n in sys.argv[3:]:
    fr = sorted(glob.glob(f'{raw}/{n}/*__g.png')); t = f'{out}/{n}.tmp.mp4'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '1920x1080', '-r', '30', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
        '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', t], stdin=subprocess.PIPE)
    for f in fr: p.stdin.write(post.run(raw, f'{n}/{os.path.basename(f)[:4]}', .8 if 'glimo' in n else 1.).tobytes())
    p.stdin.close(); assert p.wait() == 0; os.replace(t, f'{out}/{n}.mp4'); print(n, len(fr), 'frames', flush=True)
