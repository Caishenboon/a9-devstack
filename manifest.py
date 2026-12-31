"""Regenerate from the prior allowlist only. Review list changes separately."""
from pathlib import Path
import hashlib,sys
root=Path(sys.argv[1])
manifest=root/'SHA256SUMS'
names=[line.split('  ',1)[1] for line in manifest.read_text().splitlines()]
assert names==sorted(set(names)) and names
out=[]
for name in names:
 f=root/name
 assert not Path(name).is_absolute() and '..' not in Path(name).parts and f.is_file() and not f.is_symlink()
 assert f.resolve().is_relative_to(root.resolve())
 out.append(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+name+'\n')
manifest.write_bytes(''.join(out).encode())
