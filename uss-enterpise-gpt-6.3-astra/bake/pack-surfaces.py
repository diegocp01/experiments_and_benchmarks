"""Pack linear GPU surface channels for the embedded, offline renderer."""

from pathlib import Path
from PIL import Image, ImageFile

ImageFile.MAXBLOCK = 2**26
import numpy as np

folder = Path(".qa/materialGPU/out")
dest = Path("assets/materials")
for k in ["epoxy", "touchdown", "cotton", "strake", "lacquer", "spume"]:
    size = (8192, 1536) if k == "touchdown" else (2048, 2048)
    a = np.fromfile(folder / (k + ".raw"), dtype="u1").reshape(*size, -1)
    if k == "spume":
        previous = np.fromfile(".qa/flowGPU/out/bubbles.r8", dtype="u1").reshape(
            *size, 1
        )
        a = np.concatenate((previous, a), axis=2)
    assert np.all(a.std((0, 1)) > 2.0)
    im = Image.fromarray(a.squeeze())
    # Retain chroma resolution for the independent data channels.
    output = dest / (k + ".jpg")
    im.save(
        output, quality=85 if k != "touchdown" else 94, subsampling=0, optimize=True
    )
    print(k, a.mean((0, 1)).round(2), a.std((0, 1)).round(2), output.stat().st_size)
