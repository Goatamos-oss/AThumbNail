"""Build the offline search readings from Unicode 17.0.0, without querying a web service.
Usage: python tools/index-readings.py <path to downloaded Unihan.zip>
Source: https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip
"""
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
from sys import argv
from unicodedata import normalize
from zipfile import ZipFile

src = Path(argv[1])
if sha256(src.read_bytes()).hexdigest() != 'f7a48b2b545acfaa77b2d607ae28747404ce02baefee16396c5d2d7a8ef34b5e':
    raise SystemExit('Expected Unihan.zip from Unicode 17.0.0')
groups = defaultdict(str)
with ZipFile(src) as z:
    for raw in z.open('Unihan_Readings.txt'):
        line = raw.decode('utf-8')
        if '\tkMandarin\t' not in line:
            continue
        u, _, readings = line.split('\t')
        ch = chr(int(u[2:], 16))
        if not '\u3400' <= ch <= '\u9fff':
            continue
        letters = normalize('NFD', readings.split()[0]).replace('u\u0308', 'v')
        py = ''.join(c for c in letters if 'a' <= c <= 'z')
        if py:
            groups[py] += ch
target = Path(__file__).resolve().parents[1] / 'editor' / 'vendor' / 'readings.js'
header = '// Unicode 17.0 kMandarin, BMP Han, first reading, no tone. See Unicode-LICENSE.txt and tools/index-readings.py.\n'
script = 'window.CoverStudio.readings=' + json.dumps(groups, sort_keys=True, ensure_ascii=False, indent=1) + ';\n'
target.write_bytes((header + script).encode())
print(sum(map(len, groups.values())), 'Han characters,', len(groups), 'groups')
