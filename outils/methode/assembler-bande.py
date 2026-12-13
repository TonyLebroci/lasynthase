"""Assemble la bande du matin de Bob pour le téléphone du haut de « La méthode » (2026-12-13).
Entrée : le dossier écrit par outils/methode/capturer-bande.mjs. Sortie : public/images/methode-bande.webp (l'app de haut en bas)
et public/images/methode-onglets-matin.webp (la barre d'onglets, posée par-dessus, transparente autour).
Usage : python3 outils/methode/assembler-bande.py /tmp/demo-methode/bande
"""
import json, os, shutil, sys
from PIL import Image, ImageDraw

src = sys.argv[1]
E = 2  # densité des captures
meta = json.load(open(f"{src}/decoupes.json"))
morceaux = [Image.open(f"{src}/ecran-accueil.png").convert("RGB")]
for i, d in enumerate(meta["decoupes"]):
    im = Image.open(f"{src}/contenu-{i:02d}.png").convert("RGB")
    morceaux.append(im.crop((0, d["haut"] * E, im.width, (d["haut"] + d["hauteur"]) * E)))
L = morceaux[0].width
bande = Image.new("RGB", (L, sum(m.height for m in morceaux)))
y = 0
for m in morceaux:
    bande.paste(m, (0, y)); y += m.height
os.makedirs("medias-sources/methode", exist_ok=True)
bande.save("medias-sources/methode/methode-bande.png")
bande.save("public/images/methode-bande.webp", "WEBP", quality=80, method=6)

# Barre d'onglets de l'app (CSS de l'app : marges .8rem côtés, .7rem bas, coins 1.5rem ; haut mesuré à 1540 px sur 1688).
ecran = Image.open(f"{src}/onglets.png").convert("RGBA")
# Haut de la barre : premier pixel sombre au milieu de l'écran, en remontant du bas (écran clair au-dessus).
haut = next(y for y in range(ecran.height - 60, ecran.height - 220, -1) if sum(ecran.getpixel((L // 2, y))[:3]) > 300)  + 1
barre = ecran.crop((0, haut, L, ecran.height))
masque = Image.new("L", barre.size, 0)
ImageDraw.Draw(masque).rounded_rectangle((round(12.8 * E), 0, L - round(12.8 * E) - 1, barre.height - round(11.2 * E) - 1), radius=24 * E, fill=255)
barre.putalpha(masque)
barre.save("medias-sources/methode/methode-onglets-matin.png")
barre.save("public/images/methode-onglets-matin.webp", "WEBP", quality=90, method=6)
print(f"bande {bande.width}×{bande.height}, {os.path.getsize('public/images/methode-bande.webp') // 1024} Ko ; onglets {barre.width}×{barre.height}")
