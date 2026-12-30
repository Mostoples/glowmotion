"""Launch Blender with GetLogicalDrives() -> only C:, in this child process only
(workaround: volume E: hangs GetVolumeInformation and blocks Blender start-up)."""
import ctypes as C, ctypes.wintypes as W, subprocess, sys, time, os
BL=r"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"
k=C.WinDLL('kernel32',use_last_error=True)
k.GetModuleHandleW.restype=C.c_void_p;k.GetProcAddress.restype=C.c_void_p;k.GetProcAddress.argtypes=[C.c_void_p,C.c_char_p]
adr=[a for a in (k.GetProcAddress(k.GetModuleHandleW(m),b'GetLogicalDrives') for m in ('kernelbase.dll','kernel32.dll')) if a]
p=subprocess.Popen([BL,'-noaudio','-b','--factory-startup',*sys.argv[1:]])
h=C.c_void_p(int(p._handle)); code=b'\xb8\x04\x00\x00\x00\xc3'
for f in (k.WriteProcessMemory,k.ReadProcessMemory): f.argtypes=[C.c_void_p,C.c_void_p,C.c_char_p,C.c_size_t,C.c_void_p]
k.VirtualProtectEx.argtypes=[C.c_void_p,C.c_void_p,C.c_size_t,W.DWORD,C.c_void_p]
t=time.time(); done=set()
while time.time()-t<5 and len(done)<len(adr):
    for a in adr:
        b=C.create_string_buffer(6)
        if a not in done and k.ReadProcessMemory(h,a,b,6,None):
            old=W.DWORD()
            if k.VirtualProtectEx(h,a,6,0x40,C.byref(old)) and k.WriteProcessMemory(h,a,code,6,None): done.add(a)
ok=len(done)==len(adr)
if not ok: print('patch failed',file=sys.stderr)
try: sys.exit(p.wait())
except KeyboardInterrupt: p.kill()
