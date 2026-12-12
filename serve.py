#!/usr/bin/env python3
"""
OmniBoard local server.

Serves the app as static files and exposes a local "network camera" stream:

  GET  /live.mjpg     multipart/x-mixed-replace MJPEG stream (OBS Media Source)
  GET  /live.jpg      latest single JPEG frame (snapshot / diagnostics)
  GET  /camera-status JSON health + frame counters
  POST /publish       the app posts each JPEG frame here

The MJPEG endpoint behaves like an IP camera, so OBS does not need Window
Capture: add a Media Source pointing at http://127.0.0.1:5500/live.mjpg
(or a Browser Source at /camera-view.html), and it keeps working even when
the OmniBoard window is minimized.

Usage:
    python serve.py                # 0.0.0.0:5500 (localhost + LAN)
    python serve.py --port 5500 --bind 127.0.0.1
"""

import argparse
import json
import os
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
BOUNDARY = b"omniboardframe"
MAX_FRAME_BYTES = 12 * 1024 * 1024  # 12 MB, generous for a 4K PNG-ish JPEG


class FrameHub:
    """Holds the newest published JPEG frame and wakes every viewer."""

    def __init__(self):
        self._cond = threading.Condition()
        self._frame = None
        self._seq = 0
        self._published = 0
        self._last_at = 0.0
        self._publisher = None
        self._publisher_at = 0.0

    def publish(self, frame, publisher=None):
        """Store a frame. Only one publisher may own the stream at a time."""
        with self._cond:
            now = time.time()
            if (
                self._publisher
                and publisher != self._publisher
                and now - self._publisher_at < 8.0
            ):
                return False
            if publisher:
                self._publisher = publisher
            self._publisher_at = now
            self._frame = frame
            self._seq += 1
            self._published += 1
            self._last_at = now
            self._cond.notify_all()
            return True

    def snapshot(self):
        with self._cond:
            return self._seq, self._frame, self._published, self._last_at, self._publisher

    def owner(self):
        with self._cond:
            return self._publisher

    def wait(self, last_seq, timeout):
        """Block until a frame newer than last_seq exists (or timeout)."""
        with self._cond:
            if self._seq == last_seq:
                self._cond.wait(timeout)
            return self._seq, self._frame


class CameraHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "OmniBoard/1.0"
    hub = None

    # ---- logging: keep frame traffic quiet ----
    def log_request(self, code="-", size="-"):
        path = getattr(self, "path", "") or ""
        if path.startswith("/publish") or path.startswith("/live.") or path.startswith("/camera-status"):
            return
        super().log_request(code, size)

    # ---- helpers ----
    def _plain(self, status, body=b"", content_type="text/plain; charset=utf-8", extra=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Access-Control-Allow-Origin", "*")
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD" and body:
            self.wfile.write(body)

    def _json(self, status, payload):
        data = json.dumps(payload).encode("utf-8")
        self._plain(status, data, "application/json; charset=utf-8")

    # ---- routing ----
    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, HEAD, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/live.mjpg", "/live.mjpeg", "/camera.mjpg"):
            return self._stream_mjpeg()
        if path in ("/live.jpg", "/camera.jpg"):
            return self._send_snapshot()
        if path == "/camera-status":
            return self._send_status()
        return super().do_GET()

    def do_HEAD(self):
        path = self.path.split("?", 1)[0]
        if path in ("/live.mjpg", "/live.mjpeg", "/camera.mjpg"):
            self.send_response(200)
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=%s" % BOUNDARY.decode())
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            self.send_header("Connection", "close")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            return
        return super().do_HEAD()

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path != "/publish":
            return self._plain(404, b"Not found")
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            return self._plain(411, b"Content-Length required")
        if length > MAX_FRAME_BYTES:
            return self._plain(413, b"Frame too large")
        data = self.rfile.read(length)
        if len(data) != length:
            return self._plain(400, b"Incomplete frame")
        if not data.startswith(b"\xff\xd8"):
            return self._plain(415, b"Expected a JPEG frame")
        publisher = (self.headers.get("X-Omni-Publisher") or "").strip()[:80]
        if not self.hub.publish(data, publisher):
            return self._plain(409, b"Another OmniBoard window is already streaming")
        return self._plain(204, b"")

    # ---- camera endpoints ----
    def _send_snapshot(self):
        seq, frame, published, _, _ = self.hub.snapshot()
        if frame is None:
            return self._plain(503, b"No frame published yet - press F7 in OmniBoard")
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Content-Length", str(len(frame)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("X-Frame-Sequence", str(seq))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(frame)

    def _send_status(self):
        seq, frame, published, last_at, publisher = self.hub.snapshot()
        self._json(200, {
            "streaming": frame is not None,
            "frameBytes": len(frame) if frame else 0,
            "sequence": seq,
            "published": published,
            "viewers": getattr(self.server, "viewer_count", 0),
            "publisher": publisher,
            "lastFrameAgeSeconds": round(time.time() - last_at, 2) if last_at else None,
        })

    def _stream_mjpeg(self):
        server = self.server
        seq, frame, published, last_at, publisher = self.hub.snapshot()
        if frame is None:
            # Nothing has been published yet: fail fast so players retry instead
            # of hanging on an open connection forever.
            return self._plain(503, b"No frame published yet - press F7 in OmniBoard")
        with server.viewer_lock:
            server.viewer_count += 1
        self.send_response(200)
        self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=%s" % BOUNDARY.decode())
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Connection", "close")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.close_connection = True

        last_seq = -1
        last_sent = 0.0
        try:
            while server.running:
                seq, frame = self.hub.wait(last_seq, 1.0)
                now = time.time()
                if frame is None:
                    continue
                # Re-send the last frame as a heartbeat so players never stall.
                fresh = seq != last_seq
                if not fresh and (now - last_sent) < 1.5:
                    continue
                last_seq = seq
                last_sent = now
                chunk = (
                    b"--" + BOUNDARY + b"\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    b"Content-Length: " + str(len(frame)).encode("ascii") + b"\r\n\r\n"
                    + frame + b"\r\n"
                )
                self.wfile.write(chunk)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError, OSError, ValueError):
            pass
        finally:
            with server.viewer_lock:
                server.viewer_count = max(0, server.viewer_count - 1)


class CameraServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, address, handler, root):
        self.running = True
        self.viewer_count = 0
        self.viewer_lock = threading.Lock()
        super().__init__(address, handler)


def lan_addresses():
    addrs = []
    try:
        import socket

        host = socket.gethostname()
        for info in socket.getaddrinfo(host, None, socket.AF_INET):
            ip = info[4][0]
            if ip.startswith("127.") or ip.startswith("169.254."):
                continue
            if ip not in addrs:
                addrs.append(ip)
    except OSError:
        pass
    return addrs


def main():
    parser = argparse.ArgumentParser(description="OmniBoard local server")
    parser.add_argument("--port", type=int, default=5500)
    parser.add_argument("--bind", default="0.0.0.0")
    args = parser.parse_args()

    hub = FrameHub()
    CameraHandler.hub = hub
    handler = partial(CameraHandler, directory=ROOT)
    httpd = CameraServer((args.bind, args.port), handler, ROOT)

    base_local = "http://localhost:%d" % args.port
    print("OmniBoard server running", flush=True)
    print("  App          %s/" % base_local, flush=True)
    for ip in lan_addresses():
        print("  LAN          http://%s:%d/" % (ip, args.port), flush=True)
    print("  Camera       %s/live.mjpg   (OBS Media Source)" % base_local, flush=True)
    print("  Camera page  %s/camera-view.html" % base_local, flush=True)
    print("  Status       %s/camera-status" % base_local, flush=True)
    print("Press Ctrl+C to stop.", flush=True)

    try:
        httpd.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        print("\nStopping OmniBoard server…", flush=True)
    finally:
        httpd.running = False
        httpd.server_close()


if __name__ == "__main__":
    sys.exit(main())
