from pathlib import Path
from rembg import new_session, remove

# Put the raw downloaded images in this subfolder
input_dir = Path("raw_assets")
# Output transparent PNGs directly into Remotion's public folder
output_dir = Path("public")
output_dir.mkdir(parents=True, exist_ok=True)

# Uses u2net by default; downloads the model on first run
session = new_session("u2net")

for img_path in input_dir.glob("*.png"):
  out_path = output_dir / img_path.name
  with open(img_path, "rb") as f_in:
    cutout = remove(f_in.read(), session=session)
  with open(out_path, "wb") as f_out:
    f_out.write(cutout)
  print(f"Saved: {out_path}")