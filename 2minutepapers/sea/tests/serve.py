# Local static server that never lets the browser reuse an old shader module.
import functools,http.server,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
    def log_message(self,*args):pass
http.server.ThreadingHTTPServer(('127.0.0.1',8012),functools.partial(Handler,directory=root)).serve_forever()
