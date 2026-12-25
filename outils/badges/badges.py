"""Modélise les badges et rend leurs images, dans le style de la tortue.

    blender -b --factory-startup -P outils/badges/badges.py -- SORTIE [nom ...]

Un badge est fait de deux images posées l'une sur l'autre : une écaille, dont la matière dit le niveau,
et un objet, toujours le même. Sans nom, tout est rendu.
"""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Vector
import numpy as np

ICI = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(ICI.parent / "mascotte"))
import mascotte as m  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
SORTIE, NOMS = Path(ARGS[0]), ARGS[1:]
TAILLE = 384

VIOLET, NUIT, BLANC, OR, VERT, CORAIL = "#5546E0", "#2B2160", "#FFFFFF", "#FFC52E", "#1FC7B6", "#FF7B66"
ROUGE, BOIS, BOIS_FONCE, SABLE, CREME = "#E8483C", "#B9733A", "#8A4F25", "#F4C27A", "#FFF1D6"
FEUILLE, FEUILLE_FONCEE, EAU, PIERRE, PIERRE_FONCEE = "#3DB85C", "#23874A", "#4FB4F0", "#D8D3E6", "#A9A2C4"
ENCRE, ORANGE, OR_FONCE = "#251E4A", "#F39A3C", "#D99A12"

# Du premier niveau au dernier : le bord, puis deux teintes pour les facettes du fond.
MATIERES = {
    "bronze": ("#C9793F", "#A65C2B", "#B46832"),
    "argent": ("#CBD2E0", "#A9B3C9", "#BCC5D8"),
    "or": ("#FFC02E", "#F09A1A", "#F8AC2E"),
    "emeraude": ("#43CF87", "#17A567", "#28BA7A"),
    "saphir": ("#5A9DF8", "#2C68DE", "#4180EE"),
    "rubis": ("#FF7C8E", "#C81E43", "#DC3155"),
    "amethyste": ("#D09BFF", "#8636D0", "#9849E0"),
    "obsidienne": ("#6A6488", "#262038", "#352E4C"),
    "opale": ("#F6B8DC", "#F9CBE6", "#B5EAE3"),
    "diamant": ("#9ADBF5", "#A9E4F8", "#D9F6FE"),
}


def pose(o, lieu, rot):
    o.location = lieu
    o.rotation_euler = Euler([math.radians(a) for a in rot])
    return o


def B(p, lieu, ech, couleur, rot=(0, 0, 0), fin=2, relief=0.02, brillant=False):
    ech = (ech,) * 3 if isinstance(ech, (int, float)) else ech
    return m.boule("b", lieu, ech, couleur, p, fin, relief, rot, brillant, graine=len(bpy.data.objects))


def tour(p, profil, couleurs, lieu=(0, 0, 0), rot=(0, 0, 0), cotes=10):
    """Un profil (rayon, hauteur) qui tourne autour de l'axe vertical. Une couleur, ou une par étage."""
    bm = bmesh.new()
    couleurs = [couleurs] if isinstance(couleurs, str) else couleurs
    uniques = list(dict.fromkeys(couleurs))
    anneaux = [[bm.verts.new((r * math.cos(2 * math.pi * (k + 0.5) / cotes), r * math.sin(2 * math.pi * (k + 0.5) / cotes), z)) for k in range(cotes)]
               for r, z in ((max(r, 0.002), z) for r, z in profil)]
    for i, (a, b) in enumerate(zip(anneaux, anneaux[1:])):
        for k in range(cotes):
            f = bm.faces.new((a[k], a[(k + 1) % cotes], b[(k + 1) % cotes], b[k]))
            f.material_index = uniques.index(couleurs[min(i, len(couleurs) - 1)])
    bm.faces.new(list(reversed(anneaux[0])))
    bm.faces.new(anneaux[-1]).material_index = uniques.index(couleurs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return pose(m.objet("t", bm, [m.matiere(c) for c in uniques], p), lieu, rot)


def C(p, lieu, r1, r2, h, couleur, rot=(0, 0, 0), cotes=8):
    return tour(p, [(r1, -h / 2), (r2, h / 2)], couleur, lieu, rot, cotes)


def K(p, lieu, dims, couleur, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * dims[0], v.co.y * dims[1], v.co.z * dims[2]))
    return pose(m.objet("k", bm, [m.matiere(couleur)], p), lieu, rot)


def P(p, points, epaisseur, couleur, lieu=(0, 0, 0), rot=(0, 0, 0)):
    """Une forme plate dessinée de face, puis épaissie."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, -epaisseur / 2, z)) for x, z in points])
    haut = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in haut["geom"]:
        if isinstance(v, bmesh.types.BMVert):
            v.co.y += epaisseur
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return pose(m.objet("p", bm, [m.matiere(couleur)], p), lieu, rot)


def T(p, points, rayon, couleur, cotes=6):
    return m.tube("l", points, rayon, couleur, p, cotes)


def anneau(p, lieu, rayon, epais, couleur, rot=(0, 0, 0), n=16, cotes=6):
    """Un anneau debout, face à nous."""
    bm = bmesh.new()
    cercles = []
    for i in range(n):
        a = 2 * math.pi * i / n
        cercles.append([bm.verts.new(((rayon + epais * math.cos(b)) * math.cos(a), epais * math.sin(b), (rayon + epais * math.cos(b)) * math.sin(a)))
                        for b in (2 * math.pi * k / cotes for k in range(cotes))])
    for i in range(n):
        a, b = cercles[i], cercles[(i + 1) % n]
        for k in range(cotes):
            bm.faces.new((a[k], a[(k + 1) % cotes], b[(k + 1) % cotes], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return pose(m.objet("a", bm, [m.matiere(couleur)], p), lieu, rot)


def G(p, lieu=(0, 0, 0), rot=(0, 0, 0), echelle=1.0):
    """Un groupe, pour tourner ou réduire plusieurs formes ensemble."""
    g = m.vide("g", lieu, p)
    g.rotation_euler = Euler([math.radians(a) for a in rot])
    g.scale = (echelle,) * 3
    return g


def etoile(p, lieu, r, couleur, epaisseur=0.12, rot=(0, 0, 0)):
    pts = [((r if k % 2 == 0 else r * 0.45) * math.sin(math.pi * k / 5), (r if k % 2 == 0 else r * 0.45) * math.cos(math.pi * k / 5)) for k in range(10)]
    return P(p, pts, epaisseur, couleur, lieu, rot)


def drapeau(p, lieu, couleurs, largeur=0.8, hauteur=0.5, mat=1.5, rot=(0, 0, 0)):
    """Un drapeau de fantaisie qui flotte : jamais celui d'un vrai pays."""
    g = G(p, lieu, rot)
    C(g, (0, 0, mat / 2), 0.04, 0.035, mat, BOIS_FONCE, cotes=6)
    B(g, (0, 0, mat + 0.03), 0.075, OR, fin=1, relief=0)
    n, bandes = 6, len(couleurs)
    bm = bmesh.new()
    y = lambda i: 0.09 * math.sin(i * 1.25)  # noqa: E731
    z = lambda i, j: mat - 0.04 - hauteur * j / bandes + 0.04 * math.sin(i * 0.9)  # noqa: E731
    for e in (-0.02, 0.02):
        pts = [[bm.verts.new((0.03 + largeur * i / n, y(i) + e, z(i, j))) for j in range(bandes + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(bandes):
                bm.faces.new((pts[i][j], pts[i + 1][j], pts[i + 1][j + 1], pts[i][j + 1])).material_index = j
    m.objet("toile", bm, [m.matiere(c) for c in couleurs], g)


def globe(p, lieu, r, rot=(0, 0, 0)):
    """La carapace de la tortue, en globe entier."""
    import json
    d = json.loads((ICI.parent / "mascotte" / "terres.json").read_text())
    pas, lignes = d["pas"], d["lignes"]
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r)
    alea = random.Random(7)
    for f in bm.faces:
        n = f.calc_center_median().normalized()
        lat, lon = math.degrees(math.asin(n.z)), math.degrees(math.atan2(n.y, n.x))
        i = min(len(lignes) - 1, max(0, int((90 - lat) / pas)))
        f.material_index = 2 if lignes[i][int(((lon + 180) % 360) / pas) % len(lignes[0])] == "#" else alea.choice([0, 0, 1])
    return pose(m.objet("globe", bm, [m.matiere(m.MER), m.matiere(m.MER_CLAIRE), m.matiere(BLANC)], p), lieu, rot)


def tortue(p, lieu, echelle, rot, humeur="contente"):
    g = G(p, lieu, rot, echelle)
    corps = m.vide("corps", (0, 0, -1), g)
    m.carapace(corps, humeur == "fete")
    m.tete(corps, humeur)
    for n, (x, y, av) in enumerate(((0.68, -0.72, True), (-0.68, -0.72, True), (0.66, 0.72, False), (-0.66, 0.72, False))):
        m.patte(f"p{n}", (x, y, 0.52), corps, (0, 0, 0), avant=av, graine=21 + n)
    return g


def oeil(p, lieu, r=0.07):
    B(p, lieu, (r, r * 0.6, r * 1.2), ENCRE, relief=0, brillant=True)
    B(p, (lieu[0] - r * 0.3, lieu[1] - r * 0.55, lieu[2] + r * 0.45), r * 0.32, BLANC, fin=1, relief=0)


def montagne(p, lieu, r, h, couleur, neige=True, cotes=7):
    if neige:
        tour(p, [(r, 0), (r * 0.42, h * 0.62), (0, h)], [couleur, BLANC], lieu, (0, 0, 13), cotes)
    else:
        tour(p, [(r, 0), (0, h)], couleur, lieu, (0, 0, 13), cotes)


def palmier(p, lieu, h=1.1):
    g = G(p, lieu)
    pts = [(0.22 * (t ** 2), 0, h * t) for t in (0, 0.25, 0.5, 0.75, 1)]
    T(g, pts, 0.075, BOIS)
    for k in range(7):
        a = 2 * math.pi * k / 7 + 0.3
        q = G(g, (0.22, 0, h), (0, 0, math.degrees(a)))
        P(q, [(0, 0.05), (0.3, 0.17), (0.62, 0.02), (0.74, -0.2), (0.5, -0.04), (0.28, 0.03)], 0.13, FEUILLE if k % 2 else FEUILLE_FONCEE)
    for x, y in ((0.14, -0.1), (0.3, -0.11)):
        B(g, (x, y, h - 0.08), 0.085, BOIS_FONCE, fin=1)


# --- Au fil des jours ---
def serie(p):
    tour(p, [(0.2, -0.95), (0.62, -0.62), (0.72, -0.4)], [BOIS_FONCE, BOIS], cotes=8).scale = (1.25, 0.6, 1)
    C(p, (0.03, 0, 0.25), 0.045, 0.035, 1.5, BOIS_FONCE, cotes=6)
    P(p, [(0.1, -0.25), (0.85, -0.25), (0.62, 0.3), (0.1, 0.98)], 0.07, BLANC, (0, -0.05, 0), (0, 0, 14))
    P(p, [(-0.06, -0.25), (-0.72, -0.25), (-0.06, 0.8)], 0.07, CORAIL, (0, 0.03, 0), (0, 0, -10))
    P(p, [(0.03, 1.0), (0.36, 1.1), (0.03, 1.2)], 0.05, OR)
    for x, z in ((-0.7, -0.88), (0, -0.98), (0.7, -0.88)):
        B(p, (x, -0.25, z), (0.46, 0.4, 0.17), EAU, relief=0.05)


def journee(p):
    B(p, (0, 0, -0.1), (0.62, 0.42, 0.82), VERT, relief=0.015)
    B(p, (0, -0.32, -0.38), (0.44, 0.25, 0.34), "#159C93", relief=0.01)
    B(p, (0, -0.16, 0.42), (0.6, 0.42, 0.32), "#159C93", relief=0.01)
    for s in (-1, 1):
        B(p, (s * 0.62, 0, -0.38), (0.2, 0.26, 0.34), "#159C93", relief=0.01)
        K(p, (s * 0.26, -0.55, 0.22), (0.1, 0.06, 0.42), CREME)
        K(p, (s * 0.26, -0.585, 0.1), (0.16, 0.05, 0.12), OR)
    C(p, (0, -0.04, 0.88), 0.21, 0.21, 1.35, VIOLET, (0, 90, 0), 9)
    for s in (-1, 1):
        C(p, (s * 0.38, -0.04, 0.88), 0.225, 0.225, 0.1, CREME, (0, 90, 0), 9)
        C(p, (s * 0.68, -0.04, 0.88), 0.11, 0.11, 0.03, CREME, (0, 90, 0), 9)


def lecons(p):
    globe(p, (0, 0, 0.18), 0.74, (12, -15, 200))
    g = G(p, (0, 0, 0.18), (0, 20, 0))
    T(g, [(0.88 * math.sin(math.radians(a)), 0, 0.88 * math.cos(math.radians(a))) for a in range(0, 181, 15)], 0.055, OR)
    for s in (-1, 1):
        B(g, (0, 0, s * 0.88), 0.09, OR_FONCE, fin=1, relief=0)
    tour(p, [(0.5, -1.05), (0.46, -0.95), (0.12, -0.88), (0.08, -0.7)], [BOIS_FONCE, BOIS, OR], cotes=10)


def xp(p):
    g = G(p, (0, 0, 0.12), (0, -26, -24))
    C(g, (-0.62, 0, 0), 0.24, 0.24, 0.62, BOIS, (0, 90, 0), 12)
    C(g, (-0.05, 0, 0), 0.31, 0.31, 0.6, BOIS_FONCE, (0, 90, 0), 12)
    C(g, (0.52, 0, 0), 0.38, 0.38, 0.6, BOIS, (0, 90, 0), 12)
    for x, r in ((-0.95, 0.28), (-0.34, 0.35), (0.24, 0.42), (0.84, 0.43)):
        C(g, (x, 0, 0), r, r, 0.12, OR, (0, 90, 0), 12)
    C(g, (0.91, 0, 0), 0.33, 0.33, 0.04, EAU, (0, 90, 0), 12)
    for a in (-24, 0, 24):
        C(p, (0.02 + 0.35 * math.sin(math.radians(a)), 0.18 * math.cos(a), -0.6), 0.05, 0.04, 0.95, BOIS_FONCE, (0, -a, 0), 6)
    B(p, (0.02, 0, -0.16), 0.13, OR_FONCE, fin=1, relief=0)


# --- Conquête ---
def pays(p):
    montagne(p, (0, 0, -0.95), 0.98, 1.28, VIOLET)
    montagne(p, (-0.55, -0.2, -0.95), 0.52, 0.62, m.MER_CLAIRE, False)
    montagne(p, (0.62, -0.22, -0.95), 0.44, 0.48, m.MER_CLAIRE, False)
    drapeau(p, (0, 0, 0.18), (CORAIL, CORAIL, CORAIL), 0.72, 0.46, 0.92)


def continents(p):
    g = G(p, (0.1, 0, -0.1), (0, 0, 0))
    P(g, [(-0.5, -0.55), (0.62, -0.55), (0.72, -0.3), (0.55, -0.1), (0.16, 0.06), (0.1, 0.85), (-0.5, 0.92), (-0.56, 0.1)], 0.52, BOIS)
    B(g, (0.42, 0, -0.33), (0.36, 0.33, 0.27), BOIS, relief=0.01)
    P(g, [(-0.6, -0.76), (0.78, -0.76), (0.82, -0.52), (-0.6, -0.52)], 0.62, ENCRE)
    for x in (-0.48, -0.2, 0.08, 0.36, 0.64):
        K(g, (x, 0, -0.8), (0.15, 0.62, 0.12), ENCRE)
    tour(g, [(0.34, -0.1), (0.4, 0), (0.34, 0.1)], CREME, (-0.2, 0, 0.92), cotes=10)
    for k in range(4):
        T(g, [(0.12 - 0.02 * k, -0.27, 0.66 - 0.2 * k), (0.24 + 0.03 * k * k * 0.4, 0, 0.7 - 0.2 * k), (0.12 - 0.02 * k, 0.27, 0.66 - 0.2 * k)], 0.045, OR)
    P(g, [(-0.36, 0.2), (-0.1, 0.2), (-0.1, 0.5), (-0.36, 0.5)], 0.56, CORAIL)


def tout(p):
    tortue(p, (0.08, 0, -0.1), 0.64, (0, 0, 0), "fete")
    g = G(p, (-0.02, 0, 0.72), (0, 6, 0), 0.8)
    tour(g, [(0.36, 0), (0.38, 0.2)], OR, cotes=10)
    for k in range(5):
        a = 2 * math.pi * k / 5 - math.pi / 2
        C(g, (0.35 * math.cos(a), 0.35 * math.sin(a), 0.34), 0.14, 0.0, 0.34, OR, cotes=4)
        B(g, (0.36 * math.cos(a), 0.36 * math.sin(a), 0.53), 0.06, ROUGE, fin=1, relief=0)


# --- Drapeaux ---
def drapeau_afrique(p):
    for couche, (n, r, l, c) in enumerate(((13, 0.72, 0.42, "#A8501F"), (11, 0.6, 0.36, "#CF6E26"))):
        for k in range(n):
            a = 2 * math.pi * (k + 0.5 * couche) / n
            q = G(p, (math.cos(a) * r, 0.16 - couche * 0.14, math.sin(a) * r), (0, -math.degrees(a) + 90 + 8, 0))
            C(q, (0, 0, 0.05), 0.25, 0.02, l * 1.5, c, cotes=5)
    B(p, (0, 0.08, 0), (0.72, 0.3, 0.72), "#A8501F")
    B(p, (0, -0.16, 0), (0.54, 0.42, 0.54), SABLE)
    B(p, (0, -0.5, -0.17), (0.3, 0.2, 0.2), CREME)
    B(p, (0, -0.68, -0.06), (0.12, 0.07, 0.08), ENCRE, fin=1, relief=0)
    T(p, [(-0.14, -0.66, -0.24), (-0.06, -0.7, -0.27), (0, -0.71, -0.19), (0.06, -0.7, -0.27), (0.14, -0.66, -0.24)], 0.02, ENCRE)
    for s in (-1, 1):
        oeil(p, (s * 0.21, -0.54, 0.12), 0.075)
        B(p, (s * 0.42, -0.1, 0.46), (0.16, 0.1, 0.16), SABLE)


def drapeau_amerique_nord(p):
    tour(p, [(0.62, -0.95), (0.56, -0.5), (0.4, -0.1)], ["#5B3A25", "#744A2E"], (0.12, 0.06, 0), cotes=9)
    B(p, (0.05, 0, 0.2), (0.5, 0.48, 0.5), BLANC)
    for k in range(9):
        a = 2 * math.pi * k / 9
        C(p, (0.1 + 0.42 * math.cos(a), 0.05 + 0.4 * math.sin(a), -0.26), 0.02, 0.19, 0.5, BLANC, (0, 0, 0), 5)
    P(p, [(-0.32, 0.36), (-0.62, 0.32), (-0.88, 0.1), (-0.9, -0.16), (-0.72, 0.0), (-0.34, 0.0)], 0.26, OR)
    oeil(p, (-0.24, -0.4, 0.32), 0.075)
    K(p, (-0.24, -0.42, 0.45), (0.3, 0.08, 0.06), PIERRE_FONCEE, (0, -20, 0))
    etoile(p, (0.62, -0.42, 0.78), 0.3, BLANC)
    etoile(p, (-0.68, -0.3, 0.86), 0.2, BLANC)


def drapeau_amerique_sud(p):
    B(p, (0.22, 0, -0.18), (0.62, 0.36, 0.38), CREME, relief=0.05)
    for x in (-0.14, 0.58):
        for y in (-0.18, 0.18):
            C(p, (x, y, -0.68), 0.09, 0.13, 0.6, CREME, cotes=6)
            C(p, (x, y, -0.95), 0.1, 0.1, 0.1, ENCRE, cotes=6)
    C(p, (-0.36, 0, 0.3), 0.23, 0.17, 0.95, CREME, (0, -8, 0), 8)
    B(p, (-0.52, 0, 0.8), (0.33, 0.22, 0.22), CREME, relief=0.03)
    B(p, (-0.76, 0, 0.74), (0.15, 0.15, 0.12), SABLE)
    for y in (-0.12, 0.12):
        C(p, (-0.36, y, 1.05), 0.075, 0.02, 0.32, CREME, (0, 8, 0), 5)
    oeil(p, (-0.58, -0.2, 0.86), 0.055)
    for i, c in enumerate((ROUGE, OR, VERT, OR, ROUGE)):
        C(p, (0.0 + 0.12 * i, 0, -0.14), 0.42, 0.42, 0.12, c, (0, 90, 0), 12)
    for i, c in enumerate((ROUGE, VERT, OR)):
        C(p, (-0.32 - 0.012 * i, 0, 0.12 + 0.1 * i), 0.235 - 0.008 * i, 0.232 - 0.008 * i, 0.09, c, (0, -8, 0), 8)
    B(p, (0.84, 0, 0.0), 0.15, CREME, relief=0.05)


def drapeau_asie(p):
    B(p, (0.12, 0.08, 0.02), (0.56, 0.46, 0.5), ROUGE)
    P(p, [(-0.1, 0.14), (-0.86, 0.02), (-0.98, -0.12), (-0.9, -0.24), (-0.1, -0.26)], 0.5, ROUGE)
    P(p, [(-0.1, -0.34), (-0.8, -0.4), (-0.74, -0.56), (-0.1, -0.62)], 0.42, "#C2342B")
    P(p, [(-0.1, -0.26), (-0.84, -0.27), (-0.78, -0.39), (-0.1, -0.36)], 0.34, ENCRE)
    for x in (-0.8, -0.6, -0.4):
        for y in (-0.21, 0.21):
            C(p, (x, y, -0.3), 0.0, 0.05, 0.14, BLANC, cotes=4)
    for y in (-0.17, 0.17):
        B(p, (-0.86, y, 0.03), (0.13, 0.1, 0.1), "#C2342B")
        T(p, [(-0.88, y, -0.04), (-1.1, y * 1.8, 0.1), (-1.08, y * 2.4, 0.38), (-0.92, y * 2.6, 0.5)], 0.035, OR)
        T(p, [(0.12, y * 1.4, 0.4), (0.3, y * 1.9, 0.72), (0.58, y * 2.1, 0.86), (0.62, y * 2.2, 1.06)], 0.075, OR)
        B(p, (-0.2, y * 2.1, 0.26), (0.2, 0.12, 0.17), "#C2342B")
        B(p, (-0.27, y * 2.55, 0.23), (0.12, 0.05, 0.12), OR, fin=2, relief=0)
        B(p, (-0.29, y * 2.8, 0.23), (0.05, 0.03, 0.09), ENCRE, fin=1, relief=0)
    for k in range(6):
        a = math.radians(-60 + 32 * k)
        q = G(p, (0.42 + 0.3 * math.cos(a), 0.1, 0.02 + 0.45 * math.sin(a)), (0, 90 - math.degrees(a), 0))
        C(q, (0, 0, 0.12), 0.17, 0.0, 0.55, OR if k % 2 else ORANGE, cotes=4)


def drapeau_europe(p):
    contour = [(-0.8, 0.85), (0, 0.98), (0.8, 0.85), (0.78, 0.05), (0.5, -0.6), (0, -1.02), (-0.5, -0.6), (-0.78, 0.05)]
    P(p, contour, 0.3, OR)
    P(p, [(x * 0.87, z * 0.87) for x, z in contour], 0.38, BLANC)
    def dedans(points):  # noqa: E306
        return [(x * 0.87, z * 0.87) for x, z in points]
    P(p, dedans([(-0.8, 0.85), (-0.17, 0.95), (-0.17, 0.27), (-0.79, 0.27)]), 0.44, VIOLET)
    P(p, dedans([(0.17, 0.95), (0.8, 0.85), (0.79, 0.27), (0.17, 0.27)]), 0.44, VERT)
    P(p, dedans([(-0.78, -0.07), (-0.17, -0.07), (-0.17, -0.88), (-0.5, -0.6), (-0.76, 0.0)]), 0.44, VERT)
    P(p, dedans([(0.17, -0.07), (0.78, -0.07), (0.5, -0.6), (0.17, -0.88)]), 0.44, VIOLET)
    B(p, (0, -0.2, 0.08), (0.2, 0.16, 0.2), OR, fin=1, relief=0)


def drapeau_oceanie(p):
    for y, r, c in ((-0.1, 1, BOIS), (-0.62, 0.6, BOIS_FONCE)):
        T(p, [(-0.95 * r, y, -0.52), (-0.5 * r, y, -0.68), (0, y, -0.72), (0.5 * r, y, -0.68), (0.95 * r, y, -0.52)], 0.15 * (0.6 + 0.4 * r), c, 7)
    for x in (-0.3, 0.3):
        T(p, [(x, 0, -0.52), (x, -0.36, -0.46), (x, -0.62, -0.62)], 0.035, SABLE)
    C(p, (-0.12, 0.05, 0.1), 0.04, 0.035, 1.4, BOIS_FONCE, (0, 8, 0), 6)
    # La voile en pince de crabe : trois bandes entre deux vergues courbes.
    gauche, droite = [(-0.16, -0.5), (-0.42, 0.0), (-0.5, 0.45), (-0.4, 0.95)], [(-0.1, -0.5), (0.42, 0.0), (0.7, 0.45), (0.82, 0.95)]
    for i, c in enumerate((ORANGE, CREME, CORAIL)):
        haut = [droite[i + 1], (0.17, 0.72), gauche[i + 1]] if i == 2 else [droite[i + 1], gauche[i + 1]]
        P(p, [gauche[i], droite[i], *haut], 0.06, c, (0, -0.02, 0))
    for bord in (gauche, droite):
        T(p, [(x, -0.04, z) for x, z in bord], 0.035, BOIS_FONCE)
    for x, z in ((-0.72, -0.92), (0.05, -1.0), (0.76, -0.9)):
        B(p, (x, -0.35, z), (0.5, 0.42, 0.16), EAU, relief=0.05)


def drapeau_monde(p):
    drapeau(p, (-0.05, 0.1, -0.75), (VERT, VIOLET, VERT), 0.7, 0.5, 1.6, (0, 30, 0))
    drapeau(p, (0.0, 0.0, -0.75), (CORAIL, VIOLET, OR), 0.7, 0.5, 1.7, (0, 0, 0))
    drapeau(p, (-0.02, 0.05, -0.75), (VIOLET, OR, VIOLET), 0.66, 0.48, 1.55, (0, -32, 0))
    globe(p, (0, -0.25, -0.55), 0.46, (12, 0, 205))


# --- Capitales ---
def sosies(p):
    """Un lynx : deux yeux perçants, des favoris, et des pinceaux noirs au bout des oreilles."""
    B(p, (0, 0.06, 0.02), (0.68, 0.46, 0.62), "#C98A4B")
    for s in (-1, 1):
        # Les favoris, en deux touffes.
        C(p, (s * 0.56, 0.0, -0.36), 0.24, 0.02, 0.62, CREME, (0, s * 142, 0), 5)
        C(p, (s * 0.36, -0.06, -0.52), 0.2, 0.02, 0.56, "#E3B580", (0, s * 160, 0), 5)
        C(p, (s * 0.44, 0.04, 0.64), 0.23, 0.05, 0.58, "#A96C34", (0, s * 16, 0), 5)
        C(p, (s * 0.43, -0.08, 0.6), 0.13, 0.03, 0.4, CREME, (0, s * 16, 0), 5)
        C(p, (s * 0.555, 0.04, 1.04), 0.055, 0.008, 0.34, ENCRE, (0, s * 16, 0), 5)
        # L'œil jaune, fendu : c'est lui qui voit la différence.
        B(p, (s * 0.26, -0.36, 0.14), (0.19, 0.1, 0.15), OR, (0, s * -14, 0), relief=0, brillant=True)
        B(p, (s * 0.25, -0.45, 0.14), (0.055, 0.04, 0.12), ENCRE, relief=0, brillant=True)
        B(p, (s * 0.25 - 0.04, -0.485, 0.2), 0.028, BLANC, fin=1, relief=0)
        K(p, (s * 0.28, -0.4, 0.35), (0.3, 0.1, 0.055), "#8A5527", (0, s * 10, 0))
        B(p, (s * 0.13, -0.46, -0.22), (0.19, 0.16, 0.14), CREME)
        for z in (0.36, 0.5):
            B(p, (s * 0.2, -0.3 + (z - 0.36) * 0.9, z), (0.05, 0.05, 0.05), "#8A5527", fin=1, relief=0)
    C(p, (0, -0.4, 0.02), 0.14, 0.09, 0.34, "#E3B580", (12, 0, 0), 6)
    B(p, (0, -0.62, -0.12), (0.09, 0.06, 0.065), "#B4524A", fin=1, relief=0)
    T(p, [(-0.13, -0.6, -0.27), (-0.05, -0.64, -0.3), (0, -0.64, -0.23), (0.05, -0.64, -0.3), (0.13, -0.6, -0.27)], 0.018, ENCRE)


def capitale_afrique(p):
    B(p, (0.1, 0.35, 0.42), (0.55, 0.08, 0.55), OR, relief=0)
    K(p, (0, 0, -0.62), (1.6, 0.5, 0.66), "#DB9A55")
    for x, h, r in ((-0.55, 1.35, 0.25), (0, 1.75, 0.29), (0.55, 1.35, 0.25)):
        tour(p, [(r, -0.95), (r * 0.72, -0.95 + h * 0.86), (0, -0.95 + h)], ["#E8AC66", "#C98542"], (x, -0.16, 0), cotes=6)
        for k in range(3):
            for s in (-1, 1):
                C(p, (x + s * r * 0.8, -0.24, -0.42 + 0.3 * k), 0.025, 0.02, 0.24, BOIS_FONCE, (0, s * 90, 0), 5)
    P(p, [(-0.13, -0.95), (0.13, -0.95), (0.13, -0.6), (0, -0.46), (-0.13, -0.6)], 0.1, BOIS_FONCE, (0, -0.42, 0))


def capitale_amerique_nord(p):
    def immeuble(x, y, l, h, c, vitre):
        K(p, (x, y, -0.95 + h / 2), (l, l, h), c)
        n = max(2, int(h / 0.24))
        for k in range(n):
            for d in (-0.25, 0.25):
                K(p, (x + d * l, y - l / 2, -0.95 + h * (k + 0.6) / n), (l * 0.26, 0.04, 0.11), vitre)
                K(p, (x - l / 2, y + d * l, -0.95 + h * (k + 0.6) / n), (0.04, l * 0.26, 0.11), vitre)
    immeuble(-0.6, 0.05, 0.42, 1.05, CORAIL, CREME)
    immeuble(0.6, 0.0, 0.44, 1.25, VERT, CREME)
    immeuble(0, 0.1, 0.52, 1.5, "#8B80F5", OR)
    K(p, (0, 0.1, 0.65), (0.38, 0.38, 0.24), "#8B80F5")
    C(p, (0, 0.1, 0.87), 0.17, 0.08, 0.24, "#8B80F5", (0, 0, 45), 4)
    C(p, (0, 0.1, 1.14), 0.035, 0.01, 0.4, OR, cotes=5)
    immeuble(-0.24, -0.45, 0.34, 0.62, OR, NUIT)
    immeuble(0.3, -0.42, 0.32, 0.45, EAU, BLANC)


def capitale_amerique_sud(p):
    montagne(p, (0.05, 0.3, -0.95), 1.08, 2.0, "#6E8F7A")
    alea = random.Random(5)
    couleurs = [CORAIL, OR, VERT, EAU, "#B07BE8", CREME, ORANGE]
    k = 0
    for rang, (z, y, xs) in enumerate(((-0.86, -0.72, (-0.66, -0.24, 0.2, 0.62)), (-0.56, -0.42, (-0.44, 0.0, 0.44)), (-0.25, -0.16, (-0.22, 0.22)))):
        for x in xs:
            h = 0.36 + alea.uniform(-0.04, 0.05)
            K(p, (x, y, z + h / 2 - 0.1), (0.36, 0.34, h), couleurs[k % 7])
            P(p, [(-0.23, 0), (0.23, 0), (0, 0.2)], 0.42, "#B4492F", (x, y, z + h - 0.1))
            K(p, (x - 0.05, y - 0.18, z + 0.08), (0.11, 0.03, 0.13), NUIT)
            k += 1


def capitale_asie(p):
    tour(p, [(0.3, -0.62), (0.62, -0.34), (0.72, 0.02), (0.62, 0.38), (0.3, 0.66)], [ROUGE, "#F05A48", "#F05A48", ROUGE], cotes=12)
    for k in range(6):
        a = 2 * math.pi * (k + 0.25) / 6
        T(p, [(r * math.cos(a), r * math.sin(a), z) for r, z in ((0.32, -0.62), (0.65, -0.34), (0.75, 0.02), (0.65, 0.38), (0.32, 0.66))], 0.03, OR)
    for z in (0.7, -0.68):
        C(p, (0, 0, z), 0.34, 0.34, 0.13, OR, cotes=12)
    T(p, [(-0.22, 0, 0.74), (-0.16, 0, 0.98), (0, 0, 1.08), (0.16, 0, 0.98), (0.22, 0, 0.74)], 0.04, OR_FONCE)
    B(p, (0, 0, -0.8), 0.09, OR, fin=1, relief=0)
    for k in range(5):
        C(p, (-0.1 + 0.05 * k, 0, -1.0), 0.02, 0.025, 0.34, OR, cotes=5)


def capitale_europe(p):
    for i, l in enumerate((1.9, 1.72)):
        K(p, (0, 0, -0.9 + 0.14 * i), (l, 0.95 - 0.12 * i, 0.14), PIERRE)
    K(p, (0, 0.18, -0.2), (1.25, 0.4, 1.1), PIERRE_FONCEE)
    for x in (-0.66, -0.22, 0.22, 0.66):
        C(p, (x, -0.24, -0.18), 0.12, 0.1, 1.0, BLANC, cotes=9)
        K(p, (x, -0.24, 0.35), (0.28, 0.28, 0.08), PIERRE)
        K(p, (x, -0.24, -0.66), (0.28, 0.28, 0.08), PIERRE)
    K(p, (0, 0, 0.47), (1.74, 0.8, 0.17), PIERRE)
    P(p, [(-0.98, 0.56), (0.98, 0.56), (0, 1.02)], 0.86, CREME)
    P(p, [(-0.62, 0.63), (0.62, 0.63), (0, 0.9)], 0.9, CORAIL)


def capitale_oceanie(p):
    for x, y, z, r in ((0, 0.05, -0.82, 0.62), (-0.5, -0.1, -0.88, 0.36), (0.5, -0.15, -0.9, 0.36)):
        B(p, (x, y, z), (r, r * 0.8, r * 0.52), PIERRE_FONCEE, fin=1, relief=0.08)
    rayons = [0.34 - 0.026 * k for k in range(6)]
    tour(p, [(r, -0.62 + 0.23 * k) for k, r in enumerate(rayons)], [ROUGE, BLANC, ROUGE, BLANC, ROUGE], cotes=10)
    C(p, (0, 0, 0.57), 0.3, 0.3, 0.08, NUIT, cotes=10)
    C(p, (0, 0, 0.74), 0.17, 0.17, 0.28, OR, cotes=8)
    C(p, (0, 0, 0.98), 0.26, 0.02, 0.24, ROUGE, cotes=10)
    for s in (-1, 1):
        P(p, [(s * 0.2, 0.7), (s * 1.05, 0.52), (s * 1.05, 0.96), (s * 0.2, 0.78)], 0.05, "#FFE59A")
    for x, z in ((-0.72, -1.02), (0.05, -1.08), (0.74, -1.02)):
        B(p, (x, -0.4, z), (0.44, 0.36, 0.13), EAU, relief=0.05)


def capitale_monde(p):
    g = G(p, (0, 0, 0), (0, -8, 0))
    K(g, (0.04, 0.02, 0), (1.18, 0.26, 1.62), CREME)
    for y in (-0.16, 0.18):
        K(g, (0, y, 0), (1.3, 0.07, 1.76), VIOLET)
    K(g, (-0.64, 0.01, 0), (0.1, 0.41, 1.76), NUIT)
    etoile(g, (0.05, -0.23, 0.22), 0.4, OR, 0.09)
    K(g, (0.05, -0.21, -0.42), (0.66, 0.05, 0.1), BLANC)
    K(g, (0.05, -0.21, -0.6), (0.42, 0.05, 0.08), BLANC)
    for i, c in enumerate((CORAIL, OR, VERT)):
        K(g, (0.7, 0.02, 0.5 - 0.38 * i), (0.2, 0.05, 0.28), c)


# --- Localisation ---
def localisation_afrique(p):
    for x, y, z, e in ((-0.55, 0.1, -0.95, (0.72, 0.5, 0.3)), (0.55, -0.1, -0.98, (0.8, 0.5, 0.26))):
        B(p, (x, y, z), e, ORANGE, relief=0.03)
    c, f = "#D99A5B", "#B87840"
    B(p, (0.14, 0, 0.0), (0.58, 0.32, 0.34), c)
    B(p, (0.16, 0, 0.32), (0.28, 0.24, 0.32), f)
    for x in (-0.22, 0.48):
        for y in (-0.16, 0.16):
            C(p, (x, y, -0.45), 0.06, 0.1, 0.76, c, cotes=6)
            B(p, (x - 0.03, y, -0.83), (0.11, 0.1, 0.06), f, fin=1)
    T(p, [(-0.26, 0, 0.0), (-0.52, 0, 0.0), (-0.7, 0, 0.24), (-0.7, 0, 0.62)], 0.13, c, 8)
    B(p, (-0.82, 0, 0.72), (0.25, 0.15, 0.15), c)
    B(p, (-1.0, 0, 0.67), (0.1, 0.12, 0.1), f)
    oeil(p, (-0.82, -0.14, 0.78), 0.045)
    for y in (-0.1, 0.1):
        B(p, (-0.64, y, 0.86), (0.05, 0.04, 0.08), f, fin=1)
    P(p, [(-0.1, 0.02), (0.42, 0.02), (0.36, 0.42), (-0.04, 0.42)], 0.56, CORAIL, (0, 0, 0))
    P(p, [(-0.12, -0.02), (0.44, -0.02), (0.44, 0.06), (-0.12, 0.06)], 0.66, OR)
    T(p, [(0.7, 0, 0.1), (0.82, 0, -0.1), (0.8, 0, -0.32)], 0.04, f)


def localisation_amerique_nord(p):
    B(p, (0, -0.15, -0.86), (1.12, 0.72, 0.18), EAU, relief=0.03)
    for x, y, h in ((-0.62, 0.35, 1.5), (0.62, 0.4, 1.75), (0.08, 0.55, 1.35)):
        C(p, (x, y, -0.68), 0.09, 0.08, 0.36, BOIS_FONCE, cotes=6)
        for k in range(3):
            C(p, (x, y, -0.5 + h * (0.2 + 0.24 * k)), 0.44 - 0.11 * k, 0.02, h * 0.42, (FEUILLE_FONCEE, FEUILLE, FEUILLE_FONCEE)[k], (0, 0, 20 * k), 7)
    T(p, [(-0.92, -0.5, -0.4), (-0.72, -0.5, -0.62), (0, -0.5, -0.68), (0.72, -0.5, -0.62), (0.92, -0.5, -0.4)], 0.2, ROUGE, 8)
    B(p, (0, -0.5, -0.5), (0.6, 0.12, 0.05), BOIS_FONCE, relief=0)
    q = G(p, (0.2, -0.62, -0.3), (0, 52, 0))
    C(q, (0, 0, 0), 0.03, 0.03, 1.0, SABLE, cotes=6)
    B(q, (0, 0, -0.55), (0.1, 0.04, 0.2), SABLE, fin=1)


def localisation_amerique_sud(p):
    T(p, [(-0.9, 0.1, -0.72), (0, 0.05, -0.66), (0.95, 0.1, -0.76)], 0.1, BOIS, 7)
    for x, a in ((-0.72, 30), (0.72, -24)):
        P(p, [(0, 0), (0.16, 0.24), (0, 0.6), (-0.16, 0.24)], 0.06, FEUILLE, (x, 0, -0.68), (0, a, 0))
    B(p, (0.18, 0, -0.12), (0.42, 0.38, 0.62), ENCRE, (0, 18, 0))
    B(p, (-0.02, -0.12, 0.12), (0.34, 0.3, 0.4), BLANC, (0, 14, 0))
    B(p, (0.02, 0, 0.52), (0.36, 0.33, 0.34), ENCRE)
    P(p, [(-0.22, 0.7), (-0.6, 0.76), (-0.94, 0.6), (-1.06, 0.28), (-0.9, 0.36), (-0.22, 0.36)], 0.26, ORANGE)
    P(p, [(-0.95, 0.56), (-1.07, 0.27), (-0.88, 0.37)], 0.28, ENCRE)
    P(p, [(-0.22, 0.38), (-0.84, 0.38), (-0.22, 0.24)], 0.2, ROUGE)
    B(p, (-0.12, -0.24, 0.58), (0.14, 0.1, 0.15), EAU, relief=0)
    oeil(p, (-0.14, -0.33, 0.58), 0.065)
    P(p, [(0.3, -0.4), (0.55, -0.4), (0.78, -1.05), (0.5, -1.02)], 0.2, ENCRE)
    B(p, (0.42, -0.24, -0.16), (0.24, 0.14, 0.5), "#3A3168", (0, 22, 0))
    for x in (-0.02, 0.2):
        B(p, (x, -0.08, -0.6), (0.08, 0.14, 0.08), ORANGE, fin=1)


def localisation_asie(p):
    tour(p, [(0.36, -0.72), (0.62, -0.42), (0.7, -0.08), (0.52, 0.28), (0.34, 0.4)], [VERT, VERT, BLANC, VERT], cotes=12)
    tour(p, [(0.4, 0.38), (0.36, 0.48), (0.1, 0.6)], OR, cotes=12)
    B(p, (0, 0, 0.68), 0.1, ROUGE, fin=1, relief=0)
    T(p, [(-0.52, 0, -0.28), (-0.82, 0, -0.14), (-0.9, 0, 0.16), (-1.06, 0, 0.36)], 0.12, VERT, 8)
    T(p, [(0.5, 0, 0.26), (0.86, 0, 0.3), (0.98, 0, 0.0), (0.84, 0, -0.32), (0.58, 0, -0.36)], 0.075, OR, 7)
    C(p, (0, 0, -0.78), 0.44, 0.38, 0.12, OR, cotes=12)
    P(p, [(-1.0, -0.98), (1.0, -0.98), (0.86, -0.84), (-0.86, -0.84)], 0.9, CORAIL)


def localisation_europe(p):
    n = 10
    bm = bmesh.new()
    profil = [(0.14, -0.38), (0.42, -0.08), (0.68, 0.3), (0.72, 0.6), (0.52, 0.92), (0.2, 1.08), (0.01, 1.1)]
    couleurs = [CORAIL, BLANC, VIOLET, BLANC, OR]
    anneaux = [[bm.verts.new((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z)) for k in range(n)] for r, z in profil]
    for a, b in zip(anneaux, anneaux[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])).material_index = (k // 1) % 5
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    m.objet("ballon", bm, [m.matiere(c) for c in couleurs], p)
    for k in range(4):
        a = math.pi / 4 + math.pi / 2 * k
        T(p, [(0.18 * math.cos(a), 0.18 * math.sin(a), -0.34), (0.2 * math.cos(a), 0.2 * math.sin(a), -0.72)], 0.02, BOIS_FONCE)
    C(p, (0, 0, -0.86), 0.2, 0.26, 0.32, BOIS, (0, 0, 0), 8)
    C(p, (0, 0, -0.7), 0.29, 0.29, 0.07, BOIS_FONCE, (0, 0, 0), 8)
    for x, z, e in ((-0.72, -0.5, 1), (0.74, -0.32, 0.8)):
        for dx, r in ((-0.18, 0.15), (0, 0.21), (0.2, 0.14)):
            B(p, (x + dx * e, -0.1, z), r * e, BLANC)


def localisation_oceanie(p):
    B(p, (0, 0, -0.9), (1.1, 0.8, 0.16), EAU, relief=0.03)
    B(p, (0, 0, -0.78), (0.72, 0.52, 0.24), SABLE, relief=0.02)
    B(p, (0.12, 0.08, -0.62), (0.4, 0.3, 0.16), FEUILLE, relief=0.04)
    palmier(p, (-0.12, 0, -0.62), 1.3)
    etoile(p, (0.38, -0.42, -0.6), 0.16, CORAIL, 0.06, (-60, 0, 15))
    B(p, (0.86, 0.1, -0.76), (0.22, 0.18, 0.13), SABLE)
    C(p, (0.86, 0.1, -0.5), 0.13, 0.0, 0.34, FEUILLE_FONCEE, cotes=6)


def localisation_monde(p):
    C(p, (0, 0, 0), 0.92, 0.92, 0.26, OR_FONCE, (90, 0, 0), 16)
    anneau(p, (0, -0.14, 0), 0.86, 0.1, OR)
    C(p, (0, -0.12, 0), 0.78, 0.78, 0.06, CREME, (90, 0, 0), 16)
    for k in range(8):
        a = math.pi / 4 * k
        K(p, (0.64 * math.sin(a), -0.17, 0.64 * math.cos(a)), (0.06, 0.04, 0.2 if k % 2 == 0 else 0.1), NUIT, (0, math.degrees(a), 0))
    g = G(p, (0, -0.24, 0), (0, 32, 0))
    P(g, [(-0.15, 0), (0.15, 0), (0, 0.6)], 0.1, CORAIL)
    P(g, [(-0.15, 0), (0, -0.6), (0.15, 0)], 0.1, VIOLET)
    B(p, (0, -0.32, 0), 0.09, OR, fin=1, relief=0)
    C(p, (0, 0, 1.0), 0.09, 0.09, 0.18, OR_FONCE, cotes=8)
    anneau(p, (0, 0, 1.14), 0.12, 0.04, OR, n=10)


# --- Entre amis ---
def compte(p):
    g = G(p, (0, 0, 0), (0, 8, 0))
    K(g, (0.03, 0.03, 0), (1.12, 0.18, 1.56), CREME)
    for y in (-0.1, 0.16):
        K(g, (0, y, 0), (1.24, 0.07, 1.7), "#B3263C" if y > 0 else "#D9364E")
    for r in ((0, 0, 0), (0, 0, 0)):
        anneau(g, (0, -0.16, 0.14), 0.36, 0.035, OR, r, 18)
    for sx in (0.45, 1.0):
        bpy.data.objects[anneau(g, (0, -0.16, 0.14), 0.36, 0.03, OR, n=18).name].scale = (sx, 1, 1)
    K(g, (0, -0.16, 0.14), (0.7, 0.05, 0.05), OR)
    for l, z in ((0.72, 0.64), (0.62, -0.44), (0.4, -0.58)):
        K(g, (0, -0.15, z), (l, 0.05, 0.085), OR)


def amis(p):
    tortue(p, (0.42, 0.5, 0.2), 0.56, (0, 0, 14))
    tortue(p, (-0.36, -0.62, -0.36), 0.44, (0, 0, -6), "neutre")


def premier(p):
    tour(p, [(0.14, -0.32), (0.4, -0.14), (0.58, 0.3), (0.62, 0.78), (0.66, 0.84), (0.55, 0.84), (0.48, 0.5)], [OR_FONCE, OR, OR, "#FFDC78", OR, OR_FONCE], cotes=12)
    for s in (-1, 1):
        T(p, [(s * 0.58, 0, 0.66), (s * 0.9, 0, 0.66), (s * 0.94, 0, 0.36), (s * 0.72, 0, 0.08), (s * 0.44, 0, -0.02)], 0.065, OR, 7)
    C(p, (0, 0, -0.46), 0.1, 0.1, 0.34, OR_FONCE, cotes=8)
    C(p, (0, 0, -0.66), 0.32, 0.2, 0.14, OR, cotes=10)
    C(p, (0, 0, -0.86), 0.5, 0.46, 0.28, VIOLET, cotes=10)
    etoile(p, (0, -0.6, 0.34), 0.28, BLANC, 0.1, (-14, 0, 0))


# Le nom de chaque image est l'identifiant du badge. L'angle montre l'objet de trois quarts.
OBJETS = {
    "serie": (serie, -16), "journee": (journee, -22), "lecons": (lecons, -8), "xp": (xp, 0),
    "pays": (pays, -10), "continents": (continents, 24), "tout": (tout, -28),
    "drapeau-afrique": (drapeau_afrique, -16), "drapeau-amerique-nord": (drapeau_amerique_nord, 14), "drapeau-amerique-sud": (drapeau_amerique_sud, 20),
    "drapeau-asie": (drapeau_asie, 26), "drapeau-europe": (drapeau_europe, -20), "drapeau-oceanie": (drapeau_oceanie, -14), "drapeau-monde": (drapeau_monde, 0),
    "sosies": (sosies, -14),
    "capitale-afrique": (capitale_afrique, -14), "capitale-amerique-nord": (capitale_amerique_nord, 26), "capitale-amerique-sud": (capitale_amerique_sud, -8),
    "capitale-asie": (capitale_asie, 0), "capitale-europe": (capitale_europe, -20), "capitale-oceanie": (capitale_oceanie, 0), "capitale-monde": (capitale_monde, -24),
    "localisation-afrique": (localisation_afrique, 16), "localisation-amerique-nord": (localisation_amerique_nord, 0), "localisation-amerique-sud": (localisation_amerique_sud, 18),
    "localisation-asie": (localisation_asie, -10), "localisation-europe": (localisation_europe, 0), "localisation-oceanie": (localisation_oceanie, 0), "localisation-monde": (localisation_monde, -20),
    "compte": (compte, 22), "amis": (amis, -26), "premier": (premier, 0),
}


def ecaille(matiere):
    bord, fond, fond2 = (m.matiere(c) for c in MATIERES[matiere])
    # Le bord : un hexagone épais, taillé en biseau. Les gemmes ont une arête de plus au milieu de chaque côté.
    gemme = matiere not in ("bronze", "argent", "or")
    bm = bmesh.new()
    n = 12 if gemme else 6

    def contour(r, y, creux):
        pts = []
        for k in range(n):
            milieu = gemme and k % 2
            a = 2 * math.pi * k / n
            d = r * math.cos(math.pi / 6) if milieu else r
            pts.append(bm.verts.new((d * math.cos(a), y - (creux if milieu else 0), d * math.sin(a))))
        return pts

    tours = [contour(*t) for t in ((1.42, 0.4, 0), (1.52, 0.2, 0), (1.5, 0.04, 0.03), (1.38, -0.1, 0.07), (1.27, -0.08, 0.05), (1.19, 0.04, 0))]
    for a, b in zip(tours, tours[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    m.objet("bord", bm, [bord])
    # Le fond : des facettes, comme la carapace.
    bm = bmesh.new()
    alea = random.Random(3)
    n = 4
    pts = {}
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            if abs(i + j) <= n:
                x, z = 1.2 / n * (i + j / 2), 1.2 / n * j * math.sqrt(3) / 2
                auBord = max(abs(i), abs(j), abs(i + j)) == n
                d = 0 if auBord else alea.uniform(-0.05, 0.05)
                pts[i, j] = bm.verts.new((x + d, 0.06 + (0 if auBord else alea.uniform(-0.07, 0.07)), z + d))
    for (i, j), v in list(pts.items()):
        for a, b in (((i + 1, j), (i, j + 1)), ((i, j + 1), (i - 1, j + 1))):
            if a in pts and b in pts:
                bm.faces.new((v, pts[a], pts[b])).material_index = alea.choice([0, 0, 1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    m.objet("fond", bm, [fond, fond2])
    for mat in (bord, fond, fond2):
        b = mat.node_tree.nodes["Principled BSDF"]
        b.inputs["Roughness"].default_value = 0.35


def preparer():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("camera")
    cam.type = "ORTHO"
    cam.ortho_scale = 3.2
    oc = bpy.data.objects.new("camera", cam)
    sc.collection.objects.link(oc)
    cible = Vector((0, 0, 0.02))
    oc.location = cible + Vector((0, -10, 1.9))
    oc.rotation_euler = (cible - oc.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = oc
    for nom, energie, rotation, couleur, angle in (("principale", 3.0, (48, -30, -18), (1, 0.97, 0.92), 9), ("contre", 0.9, (66, 44, 30), (0.82, 0.86, 1), 25)):
        l = bpy.data.lights.new(nom, "SUN")
        l.energy, l.angle, l.color = energie, math.radians(angle), couleur
        o = bpy.data.objects.new(nom, l)
        o.rotation_euler = Euler([math.radians(a) for a in rotation])
        sc.collection.objects.link(o)
    monde = bpy.data.worlds.new("monde")
    monde.use_nodes = True
    monde.node_tree.nodes["Background"].inputs[0].default_value = (0.80, 0.82, 1, 1)
    monde.node_tree.nodes["Background"].inputs[1].default_value = 0.62
    sc.world = monde
    r = sc.render
    r.engine = "CYCLES"
    sc.cycles.samples = 96
    sc.cycles.use_denoising = True
    r.film_transparent = True
    r.resolution_x = r.resolution_y = TAILLE
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    for option in ("date", "time", "render_time", "frame", "scene", "camera", "filename", "hostname", "memory"):
        setattr(r, f"use_stamp_{option}", False)
    return sc


def rendre(sc, nom):
    sc.render.filepath = str(SORTIE / f"{nom}.png")
    bpy.ops.render.render(write_still=True)


def ombrer(chemin):
    """Pose sous l'objet une ombre douce et colorée, qui s'arrête au bord de l'écaille."""
    img = bpy.data.images.load(str(chemin))
    img.alpha_mode = "STRAIGHT"
    px = np.empty(TAILLE * TAILLE * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(TAILLE, TAILLE, 4)
    # Vers le bas à droite : la lumière vient d'en haut à gauche.
    ombre = np.roll(px[..., 3], (-14, 12), (0, 1))
    noyau = np.ones(13) / 13
    for _ in range(3):
        ombre = np.apply_along_axis(np.convolve, 0, ombre, noyau, "same")
        ombre = np.apply_along_axis(np.convolve, 1, ombre, noyau, "same")
    z, x = np.mgrid[0:TAILLE, 0:TAILLE]
    x, z = (np.abs((v + 0.5) / TAILLE - 0.5) * 3.2 for v in (x, z))
    dedans = np.maximum(z / math.cos(math.pi / 6), x + z / math.sqrt(3))
    ombre *= 0.42 * np.clip((1.4 - dedans) / 0.12, 0, 1)
    a = px[..., 3]
    total = a + ombre * (1 - a)
    teinte = (0x25 / 255, 0x1E / 255, 0x4A / 255)
    for c in range(3):
        px[..., c] = np.where(total > 0, (px[..., c] * a + teinte[c] * ombre * (1 - a)) / np.maximum(total, 1e-6), 0)
    px[..., 3] = total
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = str(chemin)
    img.save()


for nom in NOMS or [*(f"ecaille-{x}" for x in MATIERES), *OBJETS]:
    sc = preparer()
    if nom.startswith("ecaille-"):
        ecaille(nom.removeprefix("ecaille-"))
    else:
        dessiner, angle = OBJETS[nom]
        g = m.vide("objet", (0, -0.75, 0))
        g.rotation_euler = Euler((0, 0, math.radians(angle)))
        g.scale = (0.98,) * 3
        dessiner(g)
    rendre(sc, nom)
    if nom in OBJETS:
        ombrer(SORTIE / f"{nom}.png")
