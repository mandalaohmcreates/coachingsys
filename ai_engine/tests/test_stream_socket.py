import http.server
import socketserver
import threading
import time
import cv2
import numpy as np

class StreamHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        auth = self.headers.get('Authorization')
        if not auth:
            self.send_response(401)
            self.send_header('WWW-Authenticate', 'Basic realm="CCTV"')
            self.end_headers()
            return
        self.send_response(200)
        self.send_header('Content-Type', 'multipart/x-mixed-replace; boundary=frame')
        self.end_headers()
        img = np.zeros((480, 640, 3), dtype=np.uint8)
        cv2.putText(img, 'CCTV TEST', (100, 100), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)
        _, jpeg = cv2.imencode('.jpg', img)
        for _ in range(5):
            self.wfile.write(b'--frame\r\nContent-Type: image/jpeg\r\n\r\n' + jpeg.tobytes() + b'\r\n')
            time.sleep(0.05)

server = socketserver.TCPServer(('127.0.0.1', 8899), StreamHandler)
t = threading.Thread(target=server.serve_forever, daemon=True)
t.start()
print('Server started on 8899')

cap = cv2.VideoCapture('http://admin:secret123@127.0.0.1:8899')
print('OpenCV isOpened:', cap.isOpened())
if cap.isOpened():
    ret, f = cap.read()
    print('Read frame:', ret, 'Shape:', f.shape if ret else None)
    cap.release()
server.shutdown()
print('Done!')
