"""Refait les personnages du jeu : vêtements simulés, assemblage, images communes, copie dans assets/gens/.

  python tools/personnages/atelier.py <dossier de travail> [noms…]

Sans nom : tous. Une étoffe déjà simulée (sim-<nom>*.npz) est gardée ; l'effacer pour la refaire. Quatre calculs à la fois.
"""
import glob, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
ICI = os.path.dirname(os.path.abspath(__file__)); DEPOT = os.path.dirname(os.path.dirname(ICI)); sys.path.insert(0, ICI)
os.environ.update({k: os.path.abspath(os.environ[k]) + '/' for k in ('MPFB', 'MAKEHUMAN', 'PEAUX') if k in os.environ})
os.makedirs(sys.argv[1] + '/gens', exist_ok=True); os.chdir(sys.argv[1])
import gens  # noqa: E402 (après le choix du dossier : les sources y sont cherchées)


def lancer(*a):
    r = subprocess.run([sys.executable, *a], capture_output=True, text=True); utile = [l for l in r.stdout.split('\n') if 'sommets' in l or 'octets' in l]
    if r.returncode: raise SystemExit(' '.join(a) + '\n' + r.stderr[-2000:])
    print(' '.join(os.path.basename(x) for x in a[:2]), '|', (utile or [''])[-1][:160], flush=True)


def etoffes(nom):
    p = gens.P[nom]
    if not os.path.exists(f'sim-{nom}.npz'): lancer(f'{ICI}/etoffe.py', nom)
    for q in ('capuche', 'manteau'):
        if q in p and not os.path.exists(f'sim-{nom}-{q}.npz'): lancer(f'{ICI}/{q}.py', nom)


def communs(d):
    """Images partagées : iris et blanc de l'œil, mèches de poils, trame de l'étoffe."""
    import numpy as np
    from PIL import Image
    import corps as C, tete
    im = Image.open(C.MH + 'eyes/materials/brown_eye.png').convert('RGB'); w = im.size[0]; T = C.yeux_ref()[4]; u = T[(T[:, 0] < .57) & (T[:, 1] < .57)]; a, b = u.min(0), u.max(0)
    im.crop((round(a[0] * w), round((1 - b[1]) * w), round(b[0] * w), round((1 - a[1]) * w))).resize((512, 512), Image.LANCZOS).save(f'{d}/oeil.webp', quality=90)
    tete.image_poils('poils.png'); Image.open('poils.png').save(f'{d}/poils.webp', quality=80, method=6, alpha_quality=80); lancer(f'{ICI}/trames.py', f'{d}/trame.webp')
    if os.path.exists(f'{DEPOT}/assets/gens/ecrits.webp'): shutil.copy(f'{DEPOT}/assets/gens/ecrits.webp', d)          # refaite par portraits.js … ecrits


if __name__ == '__main__':
    noms = sys.argv[2:] or list(gens.P)
    with ThreadPoolExecutor(4) as e: list(e.map(etoffes, noms)); list(e.map(lambda n: lancer(f'{ICI}/assembler.py', n, 'gens'), noms))
    communs('gens'); D = f'{DEPOT}/assets/gens'; os.makedirs(D, exist_ok=True)
    for f in glob.glob('gens/*'):
        if not os.path.basename(f).startswith('joueur'): shutil.copy(f, D)          # du joueur, on ne voit que le portrait
