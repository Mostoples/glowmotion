import sys,glob; from PIL import Image
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); fs=sum([sorted(glob.glob(a)) for a in sys.argv[4:]],[])
im=[Image.open(f).convert('RGB') for f in fs]; h=int(w*im[0].height/im[0].width); S=Image.new('RGB',(cols*w,-(-len(im)//cols)*h))
for i,m in enumerate(im): S.paste(m.resize((w,h),Image.LANCZOS),((i%cols)*w,(i//cols)*h))
S.save(out,quality=88)
