"""Higgsfield で生成したデモの子の写真を取り込む。

入力: label,url の CSV（label は docs/demo-dogs-prompt.md の形式。例 shiba/base, shiba/baby/eat）
出力: assets/dogs/<dog>/<group>-<scene>.jpg（768x1024 の JPEG）と src/media/dogs.generated.ts

使い方: python3 scripts/import_demo_dogs.py urls.csv
"""
import csv
import io
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "dogs"
GEN = ROOT / "src" / "media" / "dogs.generated.ts"
W, H = 768, 1024
SCENES = {"base", "idle", "happy", "eat", "sleep", "sleepy", "play", "bath", "sad", "pet", "walk"}
GROUPS = {"baby", "young", "adult"}


def parse(label: str):
    parts = label.strip().split("/")
    if len(parts) == 2 and parts[1] == "base":
        return parts[0], "baby", "base"
    if len(parts) == 3 and parts[1] in GROUPS and parts[2] in SCENES:
        return parts[0], parts[1], parts[2]
    raise ValueError(f"unknown label: {label}")


def main(csv_path: str):
    rows = list(csv.DictReader(open(csv_path, encoding="utf-8")))
    for row in rows:
        url = row["url"].strip()
        if not url.startswith("https://"):
            print("skip", row["label"], url)
            continue
        dog, group, scene = parse(row["label"])
        if not dog.isalnum():
            raise ValueError(f"bad dog id: {dog}")
        data = urllib.request.urlopen(url, timeout=120).read()
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
        img = ImageOps.fit(img, (W, H), Image.LANCZOS, centering=(0.5, 0.45))
        dest = OUT / dog / f"{group}-{scene}.jpg"
        dest.parent.mkdir(parents=True, exist_ok=True)
        img.save(dest, "JPEG", quality=82, optimize=True, progressive=True)
        print("ok", row["label"], dest.relative_to(ROOT), dest.stat().st_size // 1024, "KB")
    write_manifest()


def write_manifest():
    lines = [
        "// scripts/import_demo_dogs.py が自動生成する。手で編集しない。",
        'import type { DogImages } from "./catalog";',
        "",
        "export const DOG_IMAGES: Record<string, DogImages> = {",
    ]
    for dog_dir in sorted(p for p in OUT.iterdir() if p.is_dir()):
        lines.append(f"  {dog_dir.name}: {{")
        for group in ("baby", "young", "adult"):
            files = sorted(dog_dir.glob(f"{group}-*.jpg"))
            if not files:
                continue
            lines.append(f"    {group}: {{")
            for f in files:
                scene = f.stem.split("-", 1)[1]
                lines.append(f'      {scene}: require("../../assets/dogs/{dog_dir.name}/{f.name}"),')
            lines.append("    },")
        lines.append("  },")
    lines.append("};")
    GEN.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("wrote", GEN.relative_to(ROOT))


if __name__ == "__main__":
    main(sys.argv[1])
