"""Uvodne slike: posnetki iz igre (tools/t.py, kakovost ultra) z barvno obdelavo in snežnim prahom. Uporaba: key_art.py mapa_s_posnetki"""
import sys, os, numpy as np, cv2
D = sys.argv[1]; O = 'static/intro/'
def grade(im, glow=(1.0, 0.02), k=1.0):
    a = im.astype(np.float32) / 255; h, w = a.shape[:2]
    a = a[:, :, ::-1]; Y = a @ np.float32([.3, .59, .11])
    hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV); hsv[..., 1] = np.clip(hsv[..., 1] * (1 + .32 * k), 0, 1); a = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB)
    a = np.clip((a - .015) * (1 + .1 * k), 0, None); a = np.where(a > .78, .78 + (1 - np.exp(-(a - .78) / .22)) * .22, a)          # svetlejši sneg brez izgorelih ploskev
    a = a + (a - a * a) * (a - .5) * .75 * k                                                                             # kontrast
    s = np.clip(Y, 0, 1)[..., None]; a = a * (1 + (np.float32([.985, 1.0, 1.045]) - 1) * (1 - s)) * (1 + (np.float32([1.012, 1.002, .99]) - 1) * s)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r = np.hypot((xx / w - glow[0]) * w / h, yy / h - glow[1]); g = np.exp(-(r / .42) ** 2)[..., None]
    a = 1 - (1 - np.clip(a, 0, 1)) * (1 - g * np.float32([.20, .16, .10]) * k)
    sky = np.clip(1 - yy / h / .42, 0, 1)[..., None] * np.clip((a[..., 2:3] - a[..., :1]) * 5, 0, 1); a = a * (1 - sky * np.float32([.34, .22, .05]) * k)   # globlje modro nebo
    d = cv2.GaussianBlur(a, (0, 0), w / 90); a = a + (a - d) * .55 * k                                                      # relief snega
    b = cv2.GaussianBlur(np.clip(a - .84, 0, 1), (0, 0), w / 70); return np.clip(a + b * .5, 0, 1)
def powder(a, src, rng, n, spread, size, up=1.0):
    h, w = a.shape[:2]; q = 2; M = np.zeros((h // q, w // q), np.float32); F = np.zeros((h, w), np.float32)
    for x0, y0, vx, vy, amt in src:
        for _ in range(int(n * amt)):
            t = rng.random() ** .7; sp = spread * (.35 + rng.random()); ang = rng.normal(0, .42)
            dx, dy = vx * sp * t, (vy - up * .55 * rng.random()) * sp * t + .55 * spread * t * t; x = (x0 + dx - ang * dy * .5) * w; y = (y0 + dy + ang * .03) * h
            s = size * w * (.25 + rng.random() ** 3 * 2.2) * (.5 + t); al = (1 - t) ** .8 * (.25 + .6 * rng.random())
            if s > w * .003: cv2.circle(M, (int(x / q), int(y / q)), max(1, int(s / q)), float(min(1, M[int(np.clip(y / q, 0, h // q - 1)), int(np.clip(x / q, 0, w // q - 1))] + al * .2)), -1, cv2.LINE_AA)
            else: cv2.circle(F, (int(x), int(y)), max(1, int(s)), float(al), -1, cv2.LINE_AA)
    M = cv2.resize(cv2.GaussianBlur(M, (0, 0), w / 260), (w, h)); F = cv2.GaussianBlur(F, (0, 0), w / 2600)
    k = np.clip(M * .95 + F, 0, 1)[..., None]; return a * (1 - k) + np.float32([1, .995, .985]) * k
def flakes(a, rng, n):
    h, w = a.shape[:2]; L = np.zeros((h, w), np.float32)
    for _ in range(n):
        x, y, s = rng.random() * w, rng.random() * h, w * (.0006 + rng.random() ** 5 * .006); T = np.zeros_like(L[max(0, int(y - s * 5)):int(y + s * 5) + 2, max(0, int(x - s * 5)):int(x + s * 5) + 2])
        if not T.size: continue
        cv2.circle(T, (min(int(x), int(s * 5)), min(int(y), int(s * 5))), max(1, int(s)), .3 + .5 * float(rng.random()), -1, cv2.LINE_AA); T = cv2.GaussianBlur(T, (0, 0), max(.6, s * .45)); L[max(0, int(y - s * 5)):int(y + s * 5) + 2, max(0, int(x - s * 5)):int(x + s * 5) + 2] += T
    k = np.clip(L, 0, .9)[..., None]; return a * (1 - k) + k
def save(a, name, w, q, rng):
    a = cv2.resize(a.astype(np.float32), (w, round(a.shape[0] * w / a.shape[1])), interpolation=cv2.INTER_AREA)
    b = cv2.GaussianBlur(a, (0, 0), 1); a = a + (a - b) * .35 + rng.normal(0, .0055, a.shape[:2])[..., None]                # ostrina in drobno zrno proti pasovom na nebu
    cv2.imwrite(O + name, (np.clip(a, 0, 1)[:, :, ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); print(name, a.shape, os.path.getsize(O + name) // 1024, 'k')
if __name__ == '__main__':
    r = np.random.default_rng(7)
    a = grade(cv2.imread(D + '/HP.png'), k=.42); a = powder(a, [(.30, .690, -.26, -.05, 1), (.38, .690, -.24, -.04, .8), (.36, .685, .16, -.03, .3)], r, 1500, .55, .0042); a = flakes(a, r, 230); save(a, 'hero-p.webp', 1200, 84, r)
    a = grade(cv2.imread(D + '/HL.png'), (1.0, .0), .42); a = powder(a, [(.335, .475, .17, -.05, 1), (.375, .475, .19, -.04, .9), (.33, .46, -.10, -.03, .3)], r, 1500, .5, .0026); a = flakes(a, r, 260); save(a, 'hero-l.webp', 1920, 82, r)
    for f, n in (('s_b1', 'build'), ('s_s6', 'ski'), ('s_p0', 'plaza')):
        im = cv2.imread(f'{D}/{f}.jpg'); h, w = im.shape[:2]; save(grade(im[int(h * .1):int(h * .9)], (1.0, 0), .3 if n == 'ski' else .7), n + '.webp', 960, 80, r)
