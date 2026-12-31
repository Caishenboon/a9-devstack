"""Build a deterministic ZIP from the verified manifest. Python 3.9+, trusted tree only."""
import hashlib,zipfile,sys,re
from pathlib import Path
root=Path(__file__).resolve().parent
version=(root/'VERSION').read_text().strip()
assert re.fullmatch(r'[0-9]+[.][0-9]+[.][0-9]+(-rc[.][0-9]+)?',version)
assert len(sys.argv)==1
allowed=sorted((root/'DISTRIBUTION.txt').read_text().splitlines())
entries={}
for line in (root/'SHA256SUMS').read_text().splitlines():
 h,name=line.split('  ',1)
 assert re.fullmatch(r'(docs/|[.]github/workflows/)?[.a-zA-Z0-9_-]+',name) and name not in entries
 p=root/name
 assert p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(root)
 data=p.read_bytes()
 assert hashlib.sha256(data).hexdigest()==h
 entries[name]=data
assert sorted(entries)==allowed and len(set(allowed))==len(allowed)
entries['SHA256SUMS']=(root/'SHA256SUMS').read_bytes()
stem='A9-DevStack-'+version
dst=Path(stem+'.zip')
with zipfile.ZipFile(dst,'x') as z:
 for name,data in sorted(entries.items()):
  info=zipfile.ZipInfo(stem+'/'+name,(2027,1,1,0,0,0))
  info.external_attr=0o100644<<16
  z.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED)
print(hashlib.sha256(dst.read_bytes()).hexdigest(),dst,dst.stat().st_size,len(entries))
