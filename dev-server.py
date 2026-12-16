#!/usr/bin/env python3
"""Local static server that mirrors vercel.json: /admin -> index.html."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0].rstrip("/") == "/admin":
            self.path = "/index.html"
        super().do_GET()

    do_HEAD = do_GET

if __name__ == "__main__":
    ThreadingHTTPServer(("", int(__import__("sys").argv[1]) if len(__import__("sys").argv) > 1 else 8000), Handler).serve_forever()
