"""Local server with correct JavaScript MIME types (plain http.server serves .js as text/plain on some Windows machines).
Usage: python web/run/tests/serve.py [port]   -> serves web/ at http://localhost:8157/run/"""
import functools, pathlib, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
H = SimpleHTTPRequestHandler
H.extensions_map = {**H.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".glb": "model/gltf-binary"}
H.log_message = lambda *a: None
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8157
ThreadingHTTPServer(("127.0.0.1", port), functools.partial(H, directory=str(pathlib.Path(__file__).resolve().parents[2]))).serve_forever()
