"""Local preview with correct MIME types (Windows often maps .js to text/plain). Usage: python web/tools/serve.py [port]"""
import sys, os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.json': 'application/json'}
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8801
ThreadingHTTPServer(('127.0.0.1', port), lambda *a: H(*a, directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))).serve_forever()
