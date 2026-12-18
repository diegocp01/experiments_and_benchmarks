"""Build and check the Nightfall source archive without copying render caches."""
from hashlib import sha256
from pathlib import Path
import os
import re
import zipfile


root = Path(__file__).resolve().parents[1]
base = 'Vesper-Keep-Nightfall'
out = root / (base + '.zip')
inputs = {
    root / name for name in (
        'index.html', 'server.mjs', 'package.json', 'package-lock.json',
        'README.md', 'CREDITS.md', '.gitignore', 'review/REPORT.md',
    )
}
for pattern in ('src/*.js', 'src/*.css', 'audio/*.mp3', 'assets/*.jpg',
                'assets/*.bin', 'assets/*.bin.gz', 'assets/*.json',
                'vendor/*.js', 'vendor/*.txt', 'tools/*.mjs', 'tools/*.py',
                'tools/*.cpp', 'tools/*.h', 'tools/requirements.txt'):
    inputs.update(root.glob(pattern))

# Keep this list in sync with the file formats in server.mjs. Refuse to
# silently ship a project with missing or stale camera previews.
views = (root / 'src/vistas.js').read_text().split('export const gallery=[')[1].split('];')[0]
ids = set(re.findall(r"^\s*\['([a-z]+)',", views, re.M))
if not ids:
    raise ValueError('Missing view list')
required = ids | {'landscape', 'portrait'}
images = {p.stem[5:] for p in inputs if p.parent.name == 'assets' and p.name.startswith('view-')}
if images != required:
    raise ValueError('Unexpected or missing thumbnails ' + str(images ^ required))
for name in ('assets/lighting.json', 'assets/probes.bin.gz', 'assets/ambient.bin.gz',
             'assets/lamps.bin.gz', 'assets/head.bin.gz', 'assets/steed.bin.gz',
             'assets/silk.bin.gz', 'assets/wares.bin', 'assets/spume.bin.gz',
             'assets/water.bin.gz', 'assets/hearth.bin.gz', 'assets/blast.bin.gz',
             'src/views.css', 'vendor/three.LICENSE.txt'):
    if root / name not in inputs:
        raise FileNotFoundError(name)
if sum(p.parent.name == 'audio' for p in inputs) != 10:
    raise ValueError('Expected the ten sound effects')
temporary = out.with_suffix('.zip.part-' + str(os.getpid()))
digests = {}
with zipfile.ZipFile(temporary, 'w') as archive:
    for path in sorted(inputs):
        if path.is_symlink() or not path.is_file():
            raise ValueError(f'Expected a regular file at {path}')
        entry = zipfile.ZipInfo(base + '/' + path.relative_to(root).as_posix())
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        packed = path.suffix in {'.mp3', '.jpg', '.gz'}
        content = path.read_bytes()
        digests[entry.filename] = sha256(content).digest()
        archive.writestr(entry, content, zipfile.ZIP_STORED if packed else zipfile.ZIP_DEFLATED,
                         compresslevel=None if packed else 9)
with zipfile.ZipFile(temporary) as archive:
    if archive.namelist() != list(digests):
        raise ValueError('Unexpected archive directory')
    for name, expected in digests.items():
        if sha256(archive.read(name)).digest() != expected:
            raise ValueError(f'Mismatched bytes in {name}')
os.replace(temporary, out)
print(out.name, len(inputs), 'verified files,', len(ids), 'views,', out.stat().st_size, 'bytes')
