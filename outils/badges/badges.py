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


# --- Silhouettes ---
def silhouette_afrique(p):
    """Une girafe, cou tendu au-dessus de la savane."""
    c, t = "#F2B84B", "#A85F2A"
    B(p, (0, 0, -1.0), (0.98, 0.5, 0.14), "#D9A441", relief=0.04)
    B(p, (0.24, 0, -0.16), (0.46, 0.27, 0.27), c, (0, 12, 0))
    for x in (-0.06, 0.52):
        for y in (-0.14, 0.14):
            C(p, (x, y, -0.62), 0.05, 0.085, 0.72, c, cotes=6)
            C(p, (x, y, -0.96), 0.07, 0.06, 0.1, BOIS_FONCE, cotes=6)
    C(p, (-0.27, 0, 0.36), 0.2, 0.115, 1.1, c, (0, -14, 0), 8)
    B(p, (-0.52, 0, 0.94), (0.25, 0.15, 0.16), c, (0, -14, 0))
    B(p, (-0.72, 0, 0.87), (0.13, 0.12, 0.1), CREME)
    for y in (-0.08, 0.08):
        C(p, (-0.4, y, 1.12), 0.032, 0.026, 0.24, t, cotes=6)
        B(p, (-0.4, y, 1.25), 0.055, BOIS_FONCE, fin=1, relief=0)
        B(p, (-0.3, y * 2.4, 1.0), (0.1, 0.07, 0.05), c, (0, -20, 0), fin=1)
    oeil(p, (-0.54, -0.145, 0.99), 0.048)
    T(p, [(-0.27, 0, 1.0), (-0.12, 0, 0.45), (0.02, 0, 0.05)], 0.06, t)
    for x, z, r in ((-0.08, -0.1, 0.1), (0.14, -0.05, 0.11), (0.37, -0.12, 0.11), (0.2, -0.29, 0.1), (0.52, -0.27, 0.09), (0.0, -0.28, 0.08)):
        B(p, (x, -0.245, z), (r, 0.05, r * 0.85), t, fin=1, relief=0.04)
    for x, z, r, y in ((-0.2, 0.1, 0.085, -0.165), (-0.33, 0.3, 0.075, -0.145), (-0.24, 0.47, 0.07, -0.135), (-0.4, 0.62, 0.06, -0.115), (-0.33, 0.77, 0.05, -0.105)):
        B(p, (x, y, z), (r, 0.05, r), t, fin=1, relief=0.04)
    T(p, [(0.68, 0, -0.12), (0.8, 0, -0.28), (0.78, 0, -0.5)], 0.03, c)
    B(p, (0.78, 0, -0.55), (0.06, 0.06, 0.1), BOIS_FONCE, fin=1)


def silhouette_amerique_nord(p):
    """Un bison : la bosse, la toison et la tête basse."""
    f, c = "#5B3522", "#8E5A34"
    B(p, (0, 0, -0.93), (1.12, 0.62, 0.16), "#E0B04A", relief=0.05)
    B(p, (0.42, 0, -0.08), (0.56, 0.35, 0.38), c)
    B(p, (-0.16, 0, 0.12), (0.55, 0.42, 0.56), f, relief=0.05)
    for x, r in ((-0.26, 0.13), (0.72, 0.1)):
        for y in (-0.2, 0.2):
            C(p, (x, y, -0.55), r * 0.7, r * 1.25, 0.6, f if x < 0 else c, cotes=6)
            C(p, (x, y, -0.83), r * 0.85, r * 0.8, 0.1, ENCRE, cotes=6)
    B(p, (-0.64, 0, -0.1), (0.33, 0.31, 0.38), f, (0, 18, 0), relief=0.04)
    B(p, (-0.82, 0, -0.27), (0.18, 0.21, 0.18), c)
    B(p, (-0.95, 0, -0.25), (0.07, 0.14, 0.08), ENCRE, fin=1, relief=0)
    C(p, (-0.68, 0, -0.56), 0.02, 0.17, 0.34, "#432618", cotes=6)
    B(p, (-0.62, 0, 0.23), (0.22, 0.26, 0.17), "#432618", relief=0.06)
    for s in (-1, 1):
        T(p, [(-0.62, s * 0.24, 0.14), (-0.66, s * 0.43, 0.16), (-0.7, s * 0.5, 0.33)], 0.065, CREME, 7)
        C(p, (-0.71, s * 0.505, 0.4), 0.055, 0.005, 0.18, CREME, cotes=6)
        oeil(p, (-0.78, s * 0.27, 0.0), 0.05)
    T(p, [(0.94, 0, 0.05), (1.06, 0, -0.12), (1.04, 0, -0.36)], 0.035, c)
    B(p, (1.04, 0, -0.42), (0.07, 0.07, 0.12), f, fin=1)
    for x in (-0.98, 0.2, 0.98):
        for a in (-22, 0, 22):
            C(p, (x + a / 260, -0.42, -0.74), 0.045, 0.0, 0.3, OR_FONCE, (0, a, 0), 4)


def silhouette_amerique_sud(p):
    """Un jaguar qui avance sur une branche."""
    c, t = "#F2A63A", "#4A2A1A"
    T(p, [(-1.1, 0, -0.76), (-0.2, 0, -0.68), (1.1, 0, -0.8)], 0.13, BOIS_FONCE, 7)
    for x, z, a in ((-0.95, -0.72, -40), (0.98, -0.74, 38)):
        P(p, [(0, 0), (0.17, 0.22), (0, 0.56), (-0.17, 0.22)], 0.06, FEUILLE, (x, -0.06, z), (0, a, 0))
    B(p, (0.2, 0, 0.02), (0.62, 0.3, 0.3), c)
    B(p, (-0.2, 0, 0.04), (0.33, 0.31, 0.33), c)
    B(p, (0.1, 0, -0.14), (0.52, 0.24, 0.2), CREME)
    for x, y, a in ((-0.38, -0.17, 16), (-0.1, 0.17, -14), (0.5, 0.17, 14), (0.7, -0.17, -12)):
        C(p, (x, y, -0.32), 0.09, 0.14, 0.58, c, (0, a, 0), 7)
        B(p, (x - a * 0.005 - 0.05, y, -0.6), (0.15, 0.12, 0.08), c)
    B(p, (-0.58, -0.04, 0.34), (0.33, 0.31, 0.29), c)
    B(p, (-0.8, -0.08, 0.24), (0.17, 0.2, 0.13), CREME)
    B(p, (-0.95, -0.1, 0.3), (0.05, 0.08, 0.05), "#B4524A", fin=1, relief=0)
    for y in (-0.24, 0.18):
        B(p, (-0.5, y, 0.6), (0.1, 0.08, 0.12), c, fin=1)
        B(p, (-0.54, y - 0.03, 0.6), (0.05, 0.05, 0.07), t, fin=1, relief=0)
    oeil(p, (-0.74, -0.3, 0.42), 0.062)
    oeil(p, (-0.84, 0.1, 0.42), 0.055)
    T(p, [(0.74, 0, 0.08), (1.0, 0, 0.12), (1.1, 0, 0.42), (0.95, 0, 0.68), (0.78, 0, 0.72)], 0.075, c, 7)
    B(p, (0.76, 0, 0.72), (0.12, 0.09, 0.09), t, fin=1)
    # Les rosettes : un cercle sombre, le cœur fauve.
    for x, z, r, y in ((-0.12, 0.17, 0.09, -0.275), (0.12, 0.13, 0.1, -0.275), (0.37, 0.15, 0.1, -0.265), (0.6, 0.08, 0.085, -0.22), (0.0, -0.06, 0.08, -0.285), (0.26, -0.06, 0.085, -0.27), (0.5, -0.1, 0.08, -0.25), (-0.26, -0.03, 0.075, -0.285)):
        B(p, (x, y, z), (r, 0.05, r * 0.9), t, fin=1, relief=0.04)
        B(p, (x, y - 0.03, z), (r * 0.48, 0.04, r * 0.45), "#D0822A", fin=1, relief=0)
    for x, z in ((-0.5, 0.52), (-0.4, 0.42), (-0.38, 0.27), (-0.6, 0.56)):
        B(p, (x, -0.29, z), (0.04, 0.05, 0.04), t, fin=1, relief=0)


def silhouette_asie(p):
    """Un panda assis, son bambou à la patte."""
    B(p, (0, 0.05, -0.42), (0.62, 0.48, 0.55), BLANC)
    for s in (-1, 1):
        B(p, (s * 0.46, -0.3, -0.8), (0.27, 0.36, 0.23), ENCRE)
        B(p, (s * 0.46, -0.64, -0.78), (0.14, 0.05, 0.13), "#7D74A0", fin=1, relief=0)
        B(p, (s * 0.44, 0.08, 0.86), (0.2, 0.13, 0.2), ENCRE)
    B(p, (0, 0.08, -0.08), (0.58, 0.42, 0.22), ENCRE)
    B(p, (0, -0.06, 0.42), (0.6, 0.5, 0.52), BLANC)
    B(p, (0, -0.5, 0.26), (0.22, 0.14, 0.16), CREME)
    B(p, (0, -0.63, 0.34), (0.085, 0.05, 0.06), ENCRE, fin=1, relief=0)
    T(p, [(-0.1, -0.62, 0.22), (-0.04, -0.645, 0.19), (0, -0.65, 0.25), (0.04, -0.645, 0.19), (0.1, -0.62, 0.22)], 0.016, ENCRE)
    for s in (-1, 1):
        B(p, (s * 0.24, -0.47, 0.47), (0.15, 0.09, 0.19), ENCRE, (0, s * 28, 0), relief=0)
        B(p, (s * 0.21, -0.56, 0.5), (0.06, 0.04, 0.07), BLANC, relief=0)
        B(p, (s * 0.2, -0.59, 0.5), (0.042, 0.03, 0.052), ENCRE, relief=0, brillant=True)
    g = G(p, (0.5, -0.56, -0.12), (0, 16, 0))
    for k in range(4):
        C(g, (0, 0, -0.5 + 0.34 * k), 0.07, 0.07, 0.31, FEUILLE, cotes=8)
        C(g, (0, 0, -0.33 + 0.34 * k), 0.085, 0.085, 0.045, FEUILLE_FONCEE, cotes=8)
    for z, a in ((0.66, 40), (0.7, -30), (0.3, 70), (0.72, 5)):
        P(g, [(0, 0), (0.09, 0.16), (0, 0.44), (-0.09, 0.16)], 0.05, FEUILLE_FONCEE, (0, 0, z), (0, a, 0))
    B(p, (0.42, -0.42, -0.2), (0.27, 0.24, 0.17), ENCRE, (0, 20, 0))
    B(p, (-0.44, -0.3, -0.26), (0.18, 0.22, 0.32), ENCRE, (0, 24, 0))


def silhouette_europe(p):
    """Un cerf et ses grands bois."""
    c, f = "#B8713C", "#8A4F25"
    tour(p, [(0.6, -1.0), (0.46, -0.62), (0.27, -0.1), (0.24, 0.1)], [CREME, c, c], (0, 0.14, 0), cotes=9)
    B(p, (0, 0, 0.14), (0.3, 0.31, 0.34), c)
    B(p, (0, -0.28, -0.04), (0.19, 0.27, 0.2), "#D69A62")
    B(p, (0, -0.53, 0.0), (0.1, 0.06, 0.075), ENCRE, fin=1, relief=0)
    for s in (-1, 1):
        oeil(p, (s * 0.2, -0.26, 0.2), 0.062)
        B(p, (s * 0.42, 0.06, 0.27), (0.23, 0.08, 0.11), c, (0, s * -20, 0))
        B(p, (s * 0.43, 0.0, 0.27), (0.15, 0.05, 0.06), CREME, (0, s * -20, 0), fin=1, relief=0)
        T(p, [(s * 0.13, 0.04, 0.4), (s * 0.28, 0.06, 0.62), (s * 0.6, 0.04, 0.78), (s * 0.78, 0, 1.0), (s * 0.74, -0.02, 1.22)], 0.062, CREME, 7)
        for a, b in (((0.24, 0.58), (0.2, 0.86)), ((0.46, 0.72), (0.44, 1.08)), ((0.66, 0.84), (0.95, 0.86))):
            T(p, [(s * a[0], 0.05, a[1]), (s * (a[0] + b[0]) / 2, -0.04, (a[1] + b[1]) / 2), (s * b[0], -0.08, b[1])], 0.048, CREME)
            B(p, (s * b[0], -0.08, b[1]), 0.05, SABLE, fin=1, relief=0)
        B(p, (s * 0.74, -0.02, 1.22), 0.062, SABLE, fin=1, relief=0)
    P(p, [(-0.14, 0), (0.14, 0), (0, 0.2)], 0.06, f, (0, -0.32, 0.36), (30, 0, 0))


def silhouette_oceanie(p):
    """Un kangourou, son petit dans la poche."""
    c, f = "#D08A4E", "#A8632F"
    B(p, (0, 0, -0.98), (1.0, 0.5, 0.12), CORAIL, relief=0.04)
    B(p, (0.16, 0, -0.3), (0.4, 0.33, 0.46), c, (0, -16, 0))
    B(p, (-0.02, -0.02, 0.12), (0.26, 0.24, 0.38), c, (0, -12, 0))
    B(p, (-0.1, -0.06, -0.18), (0.27, 0.25, 0.4), CREME, (0, -10, 0))
    T(p, [(0.42, 0, -0.52), (0.72, 0, -0.78), (0.98, 0, -0.8), (1.14, 0, -0.62)], 0.12, c, 8)
    for y in (-0.27, 0.27):
        B(p, (0.2, y, -0.52), (0.3, 0.13, 0.27), c, (0, 24, 0))
        C(p, (0.16, y, -0.74), 0.07, 0.1, 0.34, f, (0, 30, 0), 6)
        B(p, (-0.08, y, -0.88), (0.34, 0.1, 0.075), f)
        T(p, [(-0.16, y * 0.85, 0.22), (-0.38, y, 0.06), (-0.5, y * 0.9, 0.16)], 0.06, f, 7)
    B(p, (-0.2, 0, 0.62), (0.25, 0.18, 0.2), c)
    B(p, (-0.42, 0, 0.56), (0.18, 0.13, 0.12), CREME)
    B(p, (-0.58, 0, 0.6), (0.06, 0.07, 0.05), ENCRE, fin=1, relief=0)
    for y in (-0.1, 0.12):
        B(p, (-0.04, y, 0.96), (0.085, 0.07, 0.26), c, (0, 14, 0))
        B(p, (-0.07, y - 0.045, 0.96), (0.045, 0.045, 0.18), "#F0B9A0", (0, 14, 0), fin=1, relief=0)
    oeil(p, (-0.28, -0.17, 0.68), 0.055)
    # La poche et le petit.
    B(p, (-0.24, -0.16, -0.3), (0.24, 0.24, 0.22), "#E3B580")
    B(p, (-0.32, -0.22, 0.0), (0.16, 0.14, 0.14), c)
    B(p, (-0.44, -0.25, -0.04), (0.085, 0.08, 0.065), CREME)
    B(p, (-0.52, -0.26, -0.02), 0.028, ENCRE, fin=1, relief=0)
    for y in (-0.29, -0.13):
        B(p, (-0.25, y, 0.19), (0.04, 0.04, 0.12), c, (0, 14, 0), fin=1)
    oeil(p, (-0.36, -0.355, 0.03), 0.034)


def piece(p, taille, epaisseur, couleur, lieu, rot=(0, 0, 0)):
    """Une pièce de puzzle : deux languettes, deux encoches."""
    d, pts = taille / 2, []
    bouton = [(-0.09, 0), (-0.12, 0.07), (-0.17, 0.15), (-0.13, 0.25), (0, 0.29), (0.13, 0.25), (0.17, 0.15), (0.12, 0.07), (0.09, 0)]
    for cote, sens in enumerate((1, -1, 1, -1)):
        a = -math.pi / 2 * cote
        for u, v in [(-0.5, 0), *((u, v * sens) for u, v in bouton)]:
            x, z = u * taille, d + v * taille
            pts.append((x * math.cos(a) - z * math.sin(a), x * math.sin(a) + z * math.cos(a)))
    return P(p, pts, epaisseur, couleur, lieu, rot)


def silhouette_monde(p):
    """Le globe, et la dernière pièce à poser."""
    globe(p, (-0.1, 0.1, 0.1), 0.88, (12, 0, 205))
    piece(p, 0.62, 0.1, NUIT, (-0.02, -0.74, 0.16), (-8, 8, 0))
    piece(p, 0.62, 0.17, OR, (0.52, -1.1, -0.5), (-8, 24, 0))


# --- Océans et mers ---
def oceans(p):
    """Une baleine qui souffle."""
    b = "#4A63D8"
    B(p, (-0.14, 0, -0.22), (0.78, 0.5, 0.52), b)
    B(p, (-0.24, -0.05, -0.42), (0.68, 0.47, 0.34), CREME)
    for k in range(4):
        T(p, [(-0.82 + 0.1 * k, -0.34 - 0.04 * k, -0.42 - 0.05 * k), (-0.5 + 0.1 * k, -0.45, -0.45 - 0.065 * k), (-0.1 + 0.05 * k, -0.47 + 0.02 * k, -0.42 - 0.065 * k)], 0.013, PIERRE_FONCEE)
    T(p, [(0.4, 0, -0.18), (0.72, 0, -0.04), (0.9, 0, 0.26), (0.92, 0, 0.42)], 0.2, b, 8)
    for s in (-1, 1):
        P(p, [(0, -0.08), (s * 0.3, 0.05), (s * 0.44, 0.34), (s * 0.18, 0.28), (0, 0.16)], 0.12, b, (0.9, -0.02, 0.48), (0, 8, 0))
    B(p, (-0.02, -0.5, -0.42), (0.27, 0.07, 0.14), "#3A4DB8", (0, 32, 0))
    oeil(p, (-0.56, -0.41, -0.16), 0.06)
    T(p, [(-0.2, 0, 0.24), (-0.2, 0, 0.6)], 0.055, EAU)
    for s in (-1, 1):
        T(p, [(-0.2, 0, 0.55), (-0.2 + s * 0.14, 0, 0.82), (-0.2 + s * 0.34, 0, 0.84), (-0.2 + s * 0.42, 0, 0.64)], 0.06, EAU, 7)
        B(p, (-0.2 + s * 0.43, 0, 0.52), (0.07, 0.07, 0.1), EAU, fin=1)
    for x, z in ((-0.76, -0.86), (0, -0.95), (0.76, -0.86)):
        B(p, (x, -0.3, z), (0.48, 0.42, 0.18), EAU, relief=0.05)


def mers(p):
    """Un casque de scaphandrier."""
    c, f = "#DB8A45", "#A85C28"
    tour(p, [(0.92, -0.95), (0.86, -0.74), (0.62, -0.56), (0.56, -0.44)], [f, c, c], cotes=12)
    C(p, (0, 0, -0.46), 0.62, 0.62, 0.12, OR, cotes=12)
    for k in range(8):
        a = 2 * math.pi * (k + 0.5) / 8
        B(p, (0.78 * math.cos(a), 0.78 * math.sin(a), -0.62), 0.075, OR, fin=1, relief=0)
    B(p, (0, 0, 0.16), (0.72, 0.7, 0.72), c, relief=0.01)
    C(p, (0, -0.66, 0.16), 0.45, 0.45, 0.2, f, (90, 0, 0), 14)
    C(p, (0, -0.76, 0.16), 0.36, 0.36, 0.06, EAU, (90, 0, 0), 14)
    P(p, [(-0.24, 0.02), (-0.12, 0.02), (0.06, 0.28), (-0.06, 0.28)], 0.03, "#BFE6FF", (-0.02, -0.8, 0.05))
    anneau(p, (0, -0.78, 0.16), 0.4, 0.075, OR)
    for k in range(6):
        a = 2 * math.pi * (k + 0.5) / 6
        B(p, (0.4 * math.cos(a), -0.86, 0.16 + 0.4 * math.sin(a)), 0.045, OR_FONCE, fin=1, relief=0)
    for s in (-1, 1):
        q = G(p, (s * 0.66, -0.2, 0.2), (0, 0, s * 72))
        C(q, (0, 0, 0), 0.25, 0.25, 0.14, f, (90, 0, 0), 12)
        C(q, (0, -0.08, 0), 0.17, 0.17, 0.04, EAU, (90, 0, 0), 12)
        anneau(q, (0, -0.08, 0), 0.2, 0.045, OR, n=12)
    C(p, (0, 0, 0.92), 0.17, 0.13, 0.16, OR, cotes=8)
    # Le tuyau d'air, du sommet du casque jusqu'au col.
    T(p, [(0.0, 0.1, 0.98), (0.12, 0.1, 1.12), (0.42, 0.12, 1.16), (0.74, 0.14, 0.98), (0.95, 0.16, 0.66), (1.0, 0.16, 0.28), (0.94, 0.14, -0.12), (0.78, 0.1, -0.5)], 0.075, ROUGE, 8)
    for x, z, r in ((-0.86, 0.72, 0.1), (-0.98, 0.98, 0.065), (-0.74, 0.98, 0.05)):
        B(p, (x, -0.1, z), r, "#BFE6FF", relief=0, brillant=True)


# --- France ---
def villes(p):
    """Un train à grande vitesse, aux couleurs du jeu."""
    # Des coupes successives, du nez vers l'arrière : (x, demi-largeur, bas, haut).
    coupes = [(-1.12, 0.12, -0.5, -0.36), (-1.0, 0.27, -0.56, -0.2), (-0.72, 0.36, -0.58, 0.08), (-0.4, 0.4, -0.58, 0.34), (-0.1, 0.41, -0.58, 0.44), (1.12, 0.41, -0.58, 0.44)]
    bm = bmesh.new()
    anneaux = []
    for x, l, b, h in coupes:
        z = lambda t: b + (h - b) * t  # noqa: B023,E731
        anneaux.append([bm.verts.new((x, y * l, z(t))) for y, t in ((-0.8, 0), (-1, 0.12), (-1, 0.36), (-0.97, 0.7), (-0.62, 1), (0.62, 1), (0.97, 0.7), (1, 0.36), (1, 0.12), (0.8, 0))])
    for a, b in zip(anneaux, anneaux[1:]):
        for k in range(10):
            bm.faces.new((a[k], a[(k + 1) % 10], b[(k + 1) % 10], b[k])).material_index = 1 if k in (1, 7) else 2 if k in (0, 8, 9) else 0
    bm.faces.new(anneaux[0])
    bm.faces.new(anneaux[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    m.objet("train", bm, [m.matiere(BLANC), m.matiere(CORAIL), m.matiere(VIOLET)], p)
    # Le pare-brise, posé sur la pente du nez, puis les fenêtres.
    P(p, [(-0.24, -0.17), (0.24, -0.17), (0.19, 0.17), (-0.19, 0.17)], 0.05, NUIT, (-0.565, 0, 0.225), (0, 0, 0)).rotation_euler = Euler((math.radians(-51), 0, math.radians(-90)))
    for x in (-0.06, 0.24, 0.54, 0.84):
        K(p, (x, -0.405, 0.06), (0.2, 0.05, 0.17), NUIT)
    for y in (-0.2, 0.2):
        B(p, (-1.02, y, -0.33), (0.07, 0.07, 0.05), OR, relief=0, brillant=True)
    for x in (-0.55, -0.25, 0.55, 0.85):
        for y in (-0.33, 0.33):
            C(p, (x, y, -0.64), 0.13, 0.13, 0.08, ENCRE, (90, 0, 0), 10)
    for x in [-1.0 + 0.33 * k for k in range(7)]:
        K(p, (x, 0, -0.86), (0.13, 1.1, 0.08), BOIS_FONCE)
    for y in (-0.34, 0.34):
        K(p, (0, y, -0.79), (2.25, 0.07, 0.07), PIERRE)


def fromage(p, r, h, croute, pate, lieu, debut=0, fin=360, cotes=16):
    """Une meule, ou une part de meule : la croûte autour, la pâte à la coupe."""
    bm = bmesh.new()
    n = max(2, round(cotes * (fin - debut) / 360))
    bas, haut = [], []
    for k in range(n + 1):
        a = math.radians(debut + (fin - debut) * k / n)
        for liste, z in ((bas, 0), (haut, h)):
            liste.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
    cb, ch = bm.verts.new((0, 0, 0)), bm.verts.new((0, 0, h))
    for k in range(n):
        bm.faces.new((bas[k], bas[k + 1], haut[k + 1], haut[k]))
        bm.faces.new((ch, haut[k], haut[k + 1]))
        bm.faces.new((cb, bas[k + 1], bas[k]))
    for k in (0, n):
        bm.faces.new((cb, bas[k], haut[k], ch)).material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return pose(m.objet("fromage", bm, [m.matiere(croute), m.matiere(pate)], p), lieu, (0, 0, 0))


def regions(p):
    """Un plateau de fromages."""
    C(p, (0, 0, -0.84), 1.08, 1.12, 0.14, BOIS, cotes=18).scale = (1, 0.72, 1)
    C(p, (0, 0, -0.93), 0.9, 1.0, 0.08, BOIS_FONCE, cotes=18).scale = (1, 0.72, 1)
    # Une grande part à trous, un camembert entamé, un bleu et un petit chèvre.
    P(p, [(-0.95, 0), (0.5, 0), (0.5, 0.86)], 0.5, OR, (0.04, 0.36, -0.77))
    P(p, [(0.5, 0), (0.6, 0), (0.6, 0.92), (0.5, 0.86)], 0.5, ORANGE, (0.04, 0.36, -0.77))
    for x, z, r in ((0.36, -0.2, 0.11), (0.08, -0.36, 0.1), (0.4, -0.5, 0.08), (-0.2, -0.5, 0.07)):
        B(p, (x, 0.11, z), (r, 0.03, r), OR_FONCE, relief=0)
    fromage(p, 0.47, 0.3, BLANC, "#FFE08A", (-0.42, -0.36, -0.77), -50, 240)
    fromage(p, 0.8, 0.36, CREME, CREME, (0.24, 0.02, -0.77), 268, 318)
    for a, d, z in ((268, 0.3, 0.24), (268, 0.5, 0.12), (268, 0.62, 0.26), (268, 0.22, 0.1), (300, 0.3, 0.36), (290, 0.55, 0.36), (308, 0.6, 0.36)):
        B(p, (0.24 + d * math.cos(math.radians(a)), 0.02 + d * math.sin(math.radians(a)), -0.77 + z), 0.05, "#5B7FC4", fin=1, relief=0)
    drapeau(p, (0.28, 0.34, -0.02), (CORAIL, CORAIL), 0.4, 0.26, 0.82)


def departements(p):
    """Une vieille voiture, sa plaque au numéro du dernier département."""
    c, f = VERT, "#159C93"
    P(p, [(-0.98, -0.5), (0.98, -0.5), (1.0, -0.2), (0.82, 0.0), (0.5, 0.08), (-0.46, 0.08), (-0.9, -0.02), (-1.02, -0.22)], 0.72, c)
    P(p, [(-0.46, 0.06), (0.74, 0.02), (0.56, 0.46), (0.28, 0.64), (-0.08, 0.64), (-0.3, 0.5)], 0.62, c)
    P(p, [(-0.2, 0.62), (0.4, 0.62), (0.26, 0.7), (-0.1, 0.7)], 0.56, CREME)
    P(p, [(-0.32, 0.1), (0.08, 0.1), (0.08, 0.52), (-0.16, 0.52)], 0.66, "#BFE6FF")
    P(p, [(0.16, 0.1), (0.58, 0.1), (0.45, 0.42), (0.28, 0.52), (0.16, 0.52)], 0.66, "#BFE6FF")
    # Le pare-brise, face à la route.
    P(p, [(-0.24, -0.18), (0.24, -0.18), (0.21, 0.18), (-0.21, 0.18)], 0.04, "#BFE6FF", (-0.4, 0, 0.29)).rotation_euler = Euler((math.radians(-20), 0, math.radians(-90)))
    for x in (-0.6, 0.6):
        for y in (-0.36, 0.36):
            C(p, (x, y, -0.36), 0.36, 0.36, 0.2, f, (90, 0, 0), 12)
            C(p, (x, y * 1.12, -0.56), 0.27, 0.27, 0.2, ENCRE, (90, 0, 0), 12)
            C(p, (x, y * 1.4, -0.56), 0.13, 0.13, 0.06, CREME, (90, 0, 0), 10)
    K(p, (-1.04, 0, -0.44), (0.08, 0.86, 0.09), PIERRE)
    K(p, (1.02, 0, -0.44), (0.08, 0.86, 0.09), PIERRE)
    for y in (-0.27, 0.27):
        C(p, (-0.96, y, 0.0), 0.15, 0.13, 0.18, PIERRE, (0, 90, 0), 10)
        C(p, (-1.06, y, 0.0), 0.115, 0.115, 0.04, "#FFE59A", (0, 90, 0), 10)
    # La plaque « 101 ».
    K(p, (-1.1, 0, -0.24), (0.05, 0.52, 0.25), CREME)
    for y in (-0.15, 0.15):
        K(p, (-1.135, y, -0.24), (0.03, 0.04, 0.16), ENCRE)
    for y, z, l, h in ((-0.05, 0, 0.03, 0.16), (0.05, 0, 0.03, 0.16), (0, 0.065, 0.12, 0.03), (0, -0.065, 0.12, 0.03)):
        K(p, (-1.135, y, -0.24 + z), (0.03, l, h), ENCRE)
    # Les valises sur le toit.
    K(p, (0.1, 0, 0.84), (0.46, 0.4, 0.22), CORAIL)
    K(p, (0.1, 0, 0.84), (0.08, 0.42, 0.24), BOIS_FONCE)
    K(p, (0.06, 0, 1.02), (0.3, 0.3, 0.13), OR)
    B(p, (0, 0, -0.93), (1.12, 0.62, 0.1), PIERRE_FONCEE, relief=0.02)


def massifs(p):
    """Une marmotte dressée sur son rocher."""
    c, f = "#B27A46", "#7E4F2A"
    montagne(p, (0.62, 0.55, -0.95), 0.62, 1.5, VIOLET)
    for x, y, z, r in ((0, 0, -0.92, 0.66), (-0.55, -0.1, -0.98, 0.38), (0.56, -0.12, -0.98, 0.4)):
        B(p, (x, y, z), (r, r * 0.75, r * 0.4), PIERRE_FONCEE, fin=1, relief=0.08)
    B(p, (-0.06, 0, -0.28), (0.42, 0.36, 0.52), c)
    B(p, (-0.06, -0.14, -0.28), (0.29, 0.26, 0.42), SABLE)
    B(p, (-0.06, -0.03, 0.42), (0.38, 0.35, 0.35), c)
    B(p, (-0.06, -0.1, 0.62), (0.26, 0.24, 0.17), f)
    for s in (-1, 1):
        x = -0.06
        B(p, (x + s * 0.32, 0.04, 0.68), (0.1, 0.07, 0.1), f, fin=1)
        B(p, (x + s * 0.15, -0.32, 0.3), (0.17, 0.14, 0.14), CREME)
        oeil(p, (x + s * 0.17, -0.34, 0.5), 0.062)
        T(p, [(x + s * 0.36, -0.08, -0.02), (x + s * 0.36, -0.32, -0.16), (x + s * 0.1, -0.45, -0.08)], 0.085, f, 7)
        B(p, (x + s * 0.23, -0.3, -0.76), (0.16, 0.24, 0.09), f)
        K(p, (x + s * 0.038, -0.45, 0.17), (0.065, 0.04, 0.13), BLANC)
    B(p, (-0.06, -0.47, 0.38), (0.075, 0.05, 0.055), ENCRE, fin=1, relief=0)
    # Un edelweiss.
    g = G(p, (-0.7, -0.3, -0.42), (0, -8, 0))
    T(g, [(0.04, 0, -0.4), (0, 0, -0.2), (0, 0, 0)], 0.03, FEUILLE)
    for k in range(7):
        P(g, [(-0.05, 0.03), (0.05, 0.03), (0.07, 0.17), (0, 0.27), (-0.07, 0.17)], 0.05, BLANC, (0, -0.03, 0), (0, 360 * k / 7, 0))
    B(g, (0, -0.07, 0), (0.09, 0.05, 0.09), OR, fin=1, relief=0.03)


def fleuves(p):
    """Une péniche, son linge et ses fleurs."""
    P(p, [(-1.12, -0.18), (-0.96, -0.72), (0.94, -0.72), (1.08, -0.24), (0.9, -0.3), (-0.8, -0.3)], 0.66, NUIT)
    P(p, [(-1.12, -0.16), (-0.8, -0.28), (0.9, -0.28), (1.08, -0.22), (1.08, -0.32), (0.9, -0.4), (-0.8, -0.4), (-1.1, -0.28)], 0.72, CORAIL)
    K(p, (-0.16, 0, -0.16), (1.04, 0.46, 0.26), BOIS)
    K(p, (-0.16, 0, -0.01), (1.12, 0.52, 0.06), CREME)
    for x in (-0.5, -0.16, 0.18):
        C(p, (x, -0.24, -0.15), 0.085, 0.085, 0.06, "#BFE6FF", (90, 0, 0), 10)
        anneau(p, (x, -0.26, -0.15), 0.09, 0.025, OR, n=12)
    K(p, (0.66, 0, 0.04), (0.44, 0.5, 0.66), BLANC)
    K(p, (0.66, 0, 0.4), (0.56, 0.6, 0.08), VERT)
    K(p, (0.66, -0.25, 0.14), (0.26, 0.05, 0.24), NUIT)
    K(p, (0.44, 0, 0.14), (0.05, 0.32, 0.24), NUIT)
    C(p, (0.78, 0.1, 0.58), 0.07, 0.07, 0.32, ROUGE, cotes=8)
    for dx, z, r in ((0.02, 0.84, 0.09), (0.12, 0.98, 0.12), (0.28, 1.08, 0.09)):
        B(p, (0.78 + dx, 0.1, z), r, BLANC, relief=0.04)
    C(p, (-0.86, 0, 0.18), 0.03, 0.025, 0.86, BOIS_FONCE, cotes=6)
    T(p, [(-0.86, 0, 0.56), (-0.2, 0, 0.44), (0.42, 0, 0.42)], 0.014, CREME)
    for x, z, k in ((-0.62, 0.5, CORAIL), (-0.32, 0.46, OR), (-0.02, 0.43, VIOLET)):
        P(p, [(-0.1, 0), (0.1, 0), (0.11, -0.25), (-0.09, -0.27)], 0.03, k, (x, -0.01, z), (0, 0, 10))
    for x, k in ((-0.6, ROUGE), (-0.42, OR), (0.1, ROUGE), (0.28, "#B07BE8")):
        B(p, (x, -0.14, 0.05), (0.09, 0.08, 0.05), FEUILLE, fin=1)
        B(p, (x, -0.17, 0.1), (0.055, 0.055, 0.045), k, fin=1)
    for x, z in ((-0.78, -0.82), (0, -0.88), (0.78, -0.82)):
        B(p, (x, -0.28, z), (0.5, 0.46, 0.17), EAU, relief=0.05)


def france(p):
    """Un coq qui chante."""
    # La queue : des plumes en faucille, de la plus haute à la plus basse.
    for k, (c, a, t) in enumerate(((VIOLET, -34, 1.12), (VERT, -14, 1.1), (NUIT, 6, 1.05), (CORAIL, 26, 0.96), (VERT, 46, 0.84))):
        plume = [(-0.07, 0), (-0.13, 0.35), (-0.06, 0.66), (0.12, 0.9), (0.38, 0.99), (0.6, 0.9), (0.4, 0.82), (0.24, 0.66), (0.14, 0.36), (0.08, 0)]
        P(p, [(x * t, z * t) for x, z in plume], 0.11, c, (0.3, 0.09 * (k % 2) - 0.03 * k, -0.24), (0, a + 22, 0))
    B(p, (0.02, 0, -0.26), (0.5, 0.36, 0.38), "#C9562C")
    tour(p, [(0.38, -0.22), (0.34, 0.06), (0.2, 0.42), (0.15, 0.55)], [ORANGE, OR, OR], (-0.26, 0, 0), (0, -10, 0), 9)
    B(p, (-0.38, 0, 0.6), (0.23, 0.2, 0.22), OR)
    for x, z, r in ((-0.52, 0.84, 0.1), (-0.38, 0.92, 0.125), (-0.23, 0.86, 0.105), (-0.13, 0.74, 0.085)):
        B(p, (x, 0, z), (r, 0.07, r * 1.15), ROUGE, fin=2, relief=0.02)
    C(p, (-0.66, 0, 0.66), 0.09, 0.0, 0.28, ORANGE, (0, -70, 0), 5)
    C(p, (-0.63, 0, 0.53), 0.065, 0.0, 0.2, OR_FONCE, (0, -115, 0), 5)
    for y in (-0.06, 0.06):
        B(p, (-0.54, y, 0.38), (0.07, 0.05, 0.13), ROUGE)
    oeil(p, (-0.46, -0.18, 0.66), 0.055)
    B(p, (0.12, -0.32, -0.2), (0.33, 0.1, 0.22), NUIT, (0, 14, 0))
    B(p, (0.18, -0.38, -0.26), (0.24, 0.07, 0.12), VERT, (0, 14, 0))
    for y in (-0.14, 0.14):
        C(p, (-0.02, y, -0.68), 0.045, 0.06, 0.34, OR_FONCE, cotes=6)
        for a in (-0.13, 0, 0.13):
            T(p, [(-0.02, y, -0.84), (-0.24, y + a, -0.87)], 0.035, OR_FONCE)
    B(p, (0, 0, -0.98), (0.86, 0.5, 0.13), FEUILLE, relief=0.05)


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
    "silhouette-afrique": (silhouette_afrique, 16), "silhouette-amerique-nord": (silhouette_amerique_nord, 26), "silhouette-amerique-sud": (silhouette_amerique_sud, 20),
    "silhouette-asie": (silhouette_asie, -12), "silhouette-europe": (silhouette_europe, -16), "silhouette-oceanie": (silhouette_oceanie, 24), "silhouette-monde": (silhouette_monde, 0),
    "oceans": (oceans, 18), "mers": (mers, -18),
    "villes": (villes, 34), "regions": (regions, 12), "departements": (departements, 38), "massifs": (massifs, -10), "fleuves": (fleuves, 20), "france": (france, 14),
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
