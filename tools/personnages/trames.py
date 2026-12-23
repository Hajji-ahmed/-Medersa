"""Trame de l'étoffe (256², carreau sans couture) : rouge et vert = relief, bleu = éclat du fil. Sert à la laine et au coton, à des échelles différentes."""
import sys, numpy as np, cv2
from PIL import Image
S, N = 1024, 64; p = S // N; R = np.random.RandomState(5); y, x = np.mgrid[0:S, 0:S]; i, j = x // p, y // p; u, v = (x % p + .5) / p - .5, (y % p + .5) / p - .5; des = (i + j) % 2 == 0; l1, l2 = R.normal(0, 1, N), R.normal(0, 1, N); a1, a2 = R.normal(0, .06, N), R.normal(0, .06, N)
h1 = np.sqrt(np.clip(1 - ((u - a1[i]) / (.46 + .03 * l1[i])) ** 2, 0, 1)) * (.55 + .45 * np.cos(v * np.pi)); h2 = np.sqrt(np.clip(1 - ((v - a2[j]) / (.46 + .03 * l2[j])) ** 2, 0, 1)) * (.55 + .45 * np.cos(u * np.pi)); H = np.where(des, h1, h2)


def bruit(sx, sy, g):
    q = np.random.RandomState(g).randn(S, S).astype(np.float32); q = cv2.GaussianBlur(np.tile(q, (3, 3)), (0, 0), sigmaX=sx, sigmaY=sy)[S:2 * S, S:2 * S]; return q / q.std()


fib = np.where(des, bruit(.8, 7, 1), bruit(7, .8, 2)); H = H + .10 * fib + .07 * bruit(1.2, 1.2, 3) + .05 * bruit(14, 14, 4); A = .80 + .055 * np.where(des, l1[i], l2[j]) + .10 * (H - H.mean()) / H.std() * .6 + .035 * fib + .03 * bruit(40, 3, 6) + .03 * bruit(3, 40, 7)
red = lambda q: cv2.resize(q.astype(np.float32), (256, 256), interpolation=cv2.INTER_AREA); h = red(H); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 1.1; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 1.1; Image.fromarray((np.clip(np.stack([.5 - gx * .5, .5 + gy * .5, red(A) * .9 + .02], 2), 0, 1) * 255).astype(np.uint8)).save(sys.argv[1], quality=90, method=6)
