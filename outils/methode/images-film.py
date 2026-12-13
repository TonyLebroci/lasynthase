"""Film du matin → suite d'images pour la page « La méthode » (2026-12-12).
La vidéo se déplaçait par sauts au défilement (le navigateur doit décoder depuis une image clé à chaque saut) ;
des images déjà décodées, dessinées sur un canevas, suivent le doigt sans saccade.
Usage : python3 outils/methode/images-film.py medias-sources/methode/methode-matin.mp4
"""
import glob, os, shutil, subprocess, sys, tempfile
from PIL import Image

CADENCE, LARGEUR, QUALITE = 16, 520, 72
SORTIE = "public/images/methode-film"

source = sys.argv[1]
tmp = tempfile.mkdtemp()
subprocess.run(["ffmpeg", "-loglevel", "error", "-i", source, "-vf", f"fps={CADENCE},scale={LARGEUR}:-2:flags=lanczos", f"{tmp}/%03d.png"], check=True)
shutil.rmtree(SORTIE, ignore_errors=True)
os.makedirs(SORTIE)
total = 0
fichiers = sorted(glob.glob(f"{tmp}/*.png"))
for i, f in enumerate(fichiers, 1):
    im = Image.open(f).convert("RGB")
    sortie = f"{SORTIE}/{i:03d}.webp"
    im.save(sortie, "WEBP", quality=QUALITE, method=6)
    total += os.path.getsize(sortie)
shutil.rmtree(tmp)
print(f"{len(fichiers)} images {im.size[0]}×{im.size[1]}, {total // 1024} Ko → data-nombre=\"{len(fichiers)}\" width=\"{im.size[0]}\" height=\"{im.size[1]}\"")
