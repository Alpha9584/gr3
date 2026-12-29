#!/usr/bin/env python3
"""Print the data inside the Ctrl + H reports. python3 tools/report.py [file.png ...]; without files: the newest 5 in ~/Downloads."""
import glob, json, os, struct, sys
for f in sys.argv[1:] or sorted(glob.glob(os.path.expanduser('~/Downloads/gr3-report-*.png')))[-5:]:
    b = open(f, 'rb').read(); i = 8
    while i < len(b):
        n, k = struct.unpack('>I4s', b[i:i + 8]); d = b[i + 8:i + 8 + n]; i += n + 12
        if k == b'tEXt' and d.startswith(b'gr3\0'): print(f); print(json.dumps(json.loads(d[4:]), indent=1, ensure_ascii=False))
