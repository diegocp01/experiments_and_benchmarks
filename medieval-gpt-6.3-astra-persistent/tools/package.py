"""Build an offline source distribution, with no renders or installed packages."""
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parents[1]
files = [root / name for name in [
    'index.html', 'server.mjs', 'package.json', 'package-lock.json',
    'README.md', '.gitignore', 'review/REPORT.md'
]]
for glob in ('src/*.js', 'audio/*.mp3', 'vendor/*.js', 'vendor/*.txt', 'tools/*.mjs', 'tools/*.py'):
    files.extend(root.glob(glob))

out = root / 'Vesper-Keep-Valley.zip'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for path in sorted(files):
        entry = zipfile.ZipInfo('Vesper-Keep-Valley/' + path.relative_to(root).as_posix())
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, path.read_bytes(), zipfile.ZIP_DEFLATED, compresslevel=9)

with zipfile.ZipFile(out) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == len(files)
print(out.name, len(files), 'files,', out.stat().st_size, 'bytes')
