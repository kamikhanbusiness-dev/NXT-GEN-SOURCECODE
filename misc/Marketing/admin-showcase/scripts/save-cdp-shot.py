"""Decodes the newest CDP Page.captureScreenshot dump into public/screens/<name>.png.

    python3 scripts/save-cdp-shot.py <name>
"""
import base64
import glob
import json
import os
import struct
import sys

logs = sorted(glob.glob(os.path.expanduser("~/.cursor/browser-logs/cdp-response-Page.captureScreenshot-*.json")), key=os.path.getmtime)
raw = json.load(open(logs[-1]))
data = raw.get("data") or raw.get("result", {}).get("data")
png = base64.b64decode(data)
out = os.path.join(os.path.dirname(__file__), "..", "public", "screens", f"{sys.argv[1]}.png")
open(out, "wb").write(png)
w, h = struct.unpack(">II", png[16:24])
print(f"{sys.argv[1]}.png {w}x{h}")
