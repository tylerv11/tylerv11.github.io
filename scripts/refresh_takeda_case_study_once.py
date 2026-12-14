#!/usr/bin/env python3
"""Apply one-time portfolio appendix updates using byte-exact XML patches."""
from pathlib import Path
from zipfile import ZipFile
from tempfile import NamedTemporaryFile
import base64
import zlib
import hashlib
import os

ROOT = Path("scripts/portfolio-diagram-patches")
TARGET = Path("files/case-studies/Takeda-Manufacturing-Cycle-Time-Case-Study.pptx")
SHA256 = {
    "ppt/slides/slide11.xml": "48e31e9facb94e64ef3e799adce51d4c16a056bb865f58267f240e67fd143bcb",
    "ppt/slides/slide12.xml": "dbec0f4fb9f8b2fb80e2ef3d3d1b4bfd2c6f800b5350055a6f03579e881e7e00",
    "ppt/notesSlides/notesSlide11.xml": "473bed7348c06635ade76932534bd305638d90f404959335f122c32923b9c3ed",
    "ppt/notesSlides/notesSlide12.xml": "e41932ce7b5a44533035487118c59c24107ae2214d3f1a627e9bc05ebbeaa1ad",
}
replacements = {}
for path, expected in SHA256.items():
    encoded = (ROOT / (path.rsplit("/",1)[1]+".b64")).read_text().strip()
    content = zlib.decompress(base64.b64decode(encoded))
    actual = hashlib.sha256(content).hexdigest()
    if actual != expected:
        raise ValueError(f"Patch mismatch for {path}: {actual}")
    replacements[path] = content

with NamedTemporaryFile(dir=str(TARGET.parent), suffix=".pptx", delete=False) as temp:
    temporary_path = Path(temp.name)
try:
    with ZipFile(TARGET, "r") as zin, ZipFile(temporary_path, "w") as zout:
        if set(replacements) - set(zin.namelist()):
            raise ValueError("Deck structure does not contain expected appendix slide XML")
        for info in zin.infolist():
            data = replacements.get(info.filename)
            if data is None: data = zin.read(info.filename)
            zout.writestr(info, data)
    with ZipFile(temporary_path) as check:
        if check.testzip() is not None:
            raise ValueError("Updated PowerPoint ZIP validation failed")
        for path, expected in SHA256.items():
            if hashlib.sha256(check.read(path)).hexdigest() != expected:
                raise ValueError(f"Updated PowerPoint failed verification for {path}")
    os.replace(temporary_path, TARGET)
finally:
    if temporary_path.exists(): temporary_path.unlink()
print("Updated slide 11 and 12 plus speaker notes, preserving the original path.")
