"""Finit les images prises par portraits.js (fond en dégradé, 320 px) et les range dans assets/gens/ : python portraits.py <dossier de travail>"""
import glob, os, sys, numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/gens/')
for f in sorted(glob.glob(sys.argv[1] + '/portrait-*.png')):
    n = os.path.basename(f)[9:-4]; a = np.asarray(Image.open(f).convert('RGB')).astype(float); fond = np.array([a[4, 4], a[4, -5]]).mean(0); k = np.clip((np.abs(a - fond).max(2) - 3) / 6, 0, 1)[..., None]
    y, x = np.mgrid[0:640, 0:640] / 639.; g = np.clip(1.18 - .55 * np.hypot(x - .42, y - .30), .55, 1.2)[..., None] * np.array([150, 131, 106.])
    Image.fromarray(np.clip(a * k + g * (1 - k), 0, 255).astype(np.uint8)).resize((320, 320), Image.LANCZOS).save(f'{D}portrait-{"player" if n == "joueur" else n}.webp', quality=86, method=6); print(n)
if os.path.exists(sys.argv[1] + '/ecrits.png'): Image.open(sys.argv[1] + '/ecrits.png').convert('RGB').save(D + 'ecrits.webp', quality=82, method=6)
