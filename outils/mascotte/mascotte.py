"""Modélise la mascotte et rend ses quatre images.

    blender -b --factory-startup -P outils/mascotte/mascotte.py -- SORTIE [pose ...]

La mascotte est une tortue low-poly dont la carapace est un globe : la mer est
bleu-violet, les terres sont blanches, comme une carte à remplir.
"""
import json
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ICI = Path(__file__).resolve().parent
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SORTIE = Path(ARGS[0]) if ARGS else ICI
POSES = ARGS[1:] or ["neutre", "contente", "encourage", "fete"]
TAILLE = 512

MER = "#5546E0"
MER_CLAIRE = "#6E60F0"
TERRE = "#FFFFFF"
BORD = "#372A9E"
PEAU = "#F4B266"
PEAU_FONCEE = "#E2944A"
VENTRE = "#FCE3BD"
ENCRE = "#251E4A"
BLANC = "#FFFFFF"
BOUCHE = "#8E3B2E"
FETE = ["#FFC52E", "#1FC7B6", "#FF7B66", "#FFFFFF"]


def lineaire(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def matiere(hexa, brillant=False):
    nom = hexa + ("b" if brillant else "")
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lineaire(hexa)
    b.inputs["Roughness"].default_value = 0.25 if brillant else 0.85
    b.inputs["Specular IOR Level"].default_value = 0.5 if brillant else 0.15
    return m


def objet(nom, bm, matieres, parent=None):
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    o = bpy.data.objects.new(nom, me)
    for m in matieres:
        me.materials.append(m)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def vide(nom, lieu=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(nom, None)
    o.location = lieu
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def boule(nom, lieu, echelle, couleur, parent, finesse=2, relief=0.0, rotation=(0, 0, 0), brillant=False, graine=1):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=finesse, radius=1)
    alea = random.Random(graine)
    for v in bm.verts:
        v.co *= 1 + alea.uniform(-relief, relief)
        v.co = Vector((v.co.x * echelle[0], v.co.y * echelle[1], v.co.z * echelle[2]))
    o = objet(nom, bm, [matiere(couleur, brillant)], parent)
    o.location = lieu
    o.rotation_euler = Euler([math.radians(a) for a in rotation])
    return o


def tube(nom, points, rayon, couleur, parent, cotes=6):
    """Petit boudin qui suit des points : sourcils, sourire, yeux plissés."""
    bm = bmesh.new()
    anneaux = []
    for i, p in enumerate(points):
        p = Vector(p)
        avant = Vector(points[min(i + 1, len(points) - 1)]) - Vector(points[max(i - 1, 0)])
        q = avant.to_track_quat("Z", "Y")
        r = rayon * (0.55 if i in (0, len(points) - 1) else 1)
        anneaux.append([bm.verts.new(p + q @ Vector((math.cos(a) * r, math.sin(a) * r, 0)))
                        for a in (2 * math.pi * k / cotes for k in range(cotes))])
    for a, b in zip(anneaux, anneaux[1:]):
        for k in range(cotes):
            bm.faces.new((a[k], a[(k + 1) % cotes], b[(k + 1) % cotes], b[k]))
    bm.faces.new(list(reversed(anneaux[0])))
    bm.faces.new(anneaux[-1])
    return objet(nom, bm, [matiere(couleur)], parent)


def carapace(parent, fete):
    donnees = json.loads((ICI / "terres.json").read_text())
    pas, lignes = donnees["pas"], donnees["lignes"]

    def terre(lon, lat):
        i = min(len(lignes) - 1, max(0, int((90 - lat) / pas)))
        return lignes[i][int(((lon + 180) % 360) / pas) % len(lignes[0])] == "#"

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    # Le globe est tourné pour montrer l'Afrique et l'Europe à la caméra.
    vers_globe = (Matrix.Rotation(math.radians(-20), 3, "X") @ Matrix.Rotation(math.radians(-68), 3, "Z")).inverted()
    alea = random.Random(7)
    for f in bm.faces:
        n = vers_globe @ f.calc_center_median().normalized()
        lat, lon = math.degrees(math.asin(n.z)), math.degrees(math.atan2(n.y, n.x))
        voisins = sum(terre(lon + dx, lat + dy) for dx in (-3, 0, 3) for dy in (-3, 0, 3))
        if voisins >= 5:
            f.material_index = 2 + (alea.randrange(len(FETE)) if fete else 3)
        else:
            f.material_index = alea.choice([0, 0, 0, 1])
    for f in bm.faces:
        if f.material_index >= 2:
            for v in f.verts:
                v.co = v.co.normalized() * 1.035
    # Le dessous est coupé à plat, comme une vraie carapace.
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, -0.42),
                           plane_no=(0, 0, 1), clear_inner=True)
    for v in bm.verts:
        v.co = Vector((v.co.x * 1.12, v.co.y * 1.2, v.co.z * 1.06))
    mats = [matiere(MER), matiere(MER_CLAIRE)] + [matiere(c) for c in FETE[:3]] + [matiere(TERRE)]
    globe = objet("carapace", bm, mats, parent)
    globe.location = (0, 0, 1.18)

    bm = bmesh.new()
    cotes = 18
    profil = [(0.98, -0.02), (1.13, -0.13), (1.10, -0.27), (0.92, -0.33)]
    tours = [[bm.verts.new((math.cos(2 * math.pi * k / cotes) * r * 1.06, math.sin(2 * math.pi * k / cotes) * r * 1.15, z))
              for k in range(cotes)] for r, z in profil]
    for a, b in zip(tours, tours[1:]):
        for k in range(cotes):
            bm.faces.new((a[k], b[k], b[(k + 1) % cotes], a[(k + 1) % cotes]))
    bm.faces.new(tours[-1])
    bord = objet("bord", bm, [matiere(BORD)], parent)
    bord.location = (0, 0, 0.86)
    boule("plastron", (0, 0, 0.56), (0.93, 1.02, 0.2), VENTRE, parent, 2)


def tete(parent, pose):
    cou = vide("cou", (0, -0.98, 0.86), parent)
    boule("cou-forme", (0, -0.22, 0.2), (0.27, 0.36, 0.33), PEAU, cou, 2, 0.02, (-38, 0, 0), graine=3)
    t = vide("tete", (0, -0.62, 0.56), cou)
    boule("crane", (0, 0, 0.02), (0.56, 0.55, 0.52), PEAU, t, 2, 0.025, (8, 0, 0), graine=4)
    boule("museau", (0, -0.34, -0.13), (0.37, 0.3, 0.27), PEAU, t, 2, 0.015, graine=5)
    for s in (-1, 1):
        boule(f"narine{s}", (s * 0.075, -0.635, -0.03), (0.022, 0.016, 0.022), PEAU_FONCEE, t, 1)

    plisses = pose in ("contente", "fete")
    for s in (-1, 1):
        if plisses:
            arc = [(s * 0.235 + 0.115 * math.cos(a), -0.505 - 0.02 * math.sin(a), 0.115 + 0.105 * math.sin(a))
                   for a in (math.radians(d) for d in range(15, 166, 25))]
            tube(f"oeil{s}", arc, 0.036, ENCRE, t)
        else:
            boule(f"oeil{s}", (s * 0.235, -0.455, 0.15), (0.115, 0.075, 0.145), ENCRE, t, 3, brillant=True)
            boule(f"eclat{s}", (s * 0.235 - 0.035, -0.525, 0.205), (0.036, 0.018, 0.042), BLANC, t, 2)
            boule(f"eclat2{s}", (s * 0.235 + 0.04, -0.527, 0.105), (0.018, 0.01, 0.02), BLANC, t, 1)
    if pose == "encourage":
        for s in (-1, 1):
            arc = [(s * 0.235 + x, -0.485 + abs(x) * 0.12, 0.375 + 0.045 * math.cos(x * 9) + s * 0.012) for x in (-0.11, -0.05, 0.0, 0.05, 0.11)]
            tube(f"sourcil{s}", arc, 0.028, PEAU_FONCEE, t)

    if pose in ("contente", "fete", "encourage"):
        largeur, hauteur = (0.17, 0.15) if pose != "encourage" else (0.14, 0.1)
        bm = bmesh.new()
        n = 10
        haut = [Vector((-largeur + 2 * largeur * k / n, 0, 0)) for k in range(n + 1)]
        bas = [Vector((largeur * math.cos(math.pi * k / n), 0, -hauteur * math.sin(math.pi * k / n))) for k in range(1, n)]
        contour = [bm.verts.new((p.x, -0.012 - 0.9 * (largeur ** 2 - p.x ** 2) + 0.35 * abs(p.z), p.z)) for p in haut + bas]
        bm.faces.new(contour)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        b = objet("bouche", bm, [matiere(BOUCHE)], t)
        b.location = (0, -0.615, -0.155)
        boule("langue", (0, -0.628, -0.155 - hauteur * 0.7), (largeur * 0.5, 0.02, hauteur * 0.24), "#FF8A78", t, 2)
    else:
        arc = [(x, -0.625 + 0.9 * x * x, -0.2 + 2.2 * x * x) for x in (-0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15)]
        tube("sourire", arc, 0.02, BOUCHE, t)

    tour = {"neutre": (4, 0, 0), "contente": (-6, 0, 0), "encourage": (0, 11, 4), "fete": (-14, 0, 0)}[pose]
    t.rotation_euler = Euler([math.radians(a) for a in tour])


def patte(nom, lieu, parent, rotation, longueur=0.55, avant=True, graine=1):
    p = vide(nom, lieu, parent)
    p.rotation_euler = Euler([math.radians(a) for a in rotation])
    boule(nom + "-jambe", (0, 0, -longueur * 0.45), (0.25 if avant else 0.27, 0.27, longueur * 0.62), PEAU, p, 2, 0.03, graine=graine)
    boule(nom + "-pied", (0, -0.06, -longueur * 0.95), (0.27, 0.32, 0.15), PEAU_FONCEE, p, 2, 0.03, graine=graine + 10)
    return p


def scene(pose, rendu=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    racine = vide("racine")
    corps = vide("corps", parent=racine)
    carapace(corps, pose == "fete")
    tete(corps, pose)
    boule("queue", (0, 1.27, 0.62), (0.12, 0.26, 0.11), PEAU_FONCEE, corps, 1, rotation=(-20, 0, 0))

    if pose == "fete":
        patte("ag", (0.86, -0.72, 0.72), corps, (-128, 38, 0), 0.62, graine=21)
        patte("ad", (-0.86, -0.72, 0.72), corps, (-128, -38, 0), 0.62, graine=22)
        patte("pg", (0.62, 0.62, 0.55), corps, (34, -14, 0), 0.6, False, 23)
        patte("pd", (-0.62, 0.62, 0.55), corps, (34, 14, 0), 0.6, False, 24)
        corps.rotation_euler = Euler((math.radians(-34), 0, 0))
        corps.location = (0, -0.1, 0.42)
        alea = random.Random(11)
        for k in range(26):
            a = 2 * math.pi * k / 26 + alea.uniform(-0.1, 0.1)
            d = alea.uniform(1.55, 1.9)
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, segments=3, radius1=alea.uniform(0.07, 0.13), radius2=0, depth=0.05, cap_ends=True)
            c = objet(f"confetti{k}", bm, [matiere(alea.choice([FETE[0], FETE[1], FETE[2], MER_CLAIRE]))], racine)
            c.location = (0.25 + math.cos(a) * d * 1.05, -0.5 + alea.uniform(-0.4, 0.4), 1.5 + math.sin(a) * d)
            c.rotation_euler = Euler([alea.uniform(0, 6.28) for _ in range(3)])
    elif pose == "encourage":
        patte("ag", (0.7, -0.72, 0.52), corps, (0, 0, 0), graine=21)
        patte("ad", (-0.9, -0.62, 0.78), corps, (-150, -34, 0), 0.72, graine=22)
        patte("pg", (0.66, 0.72, 0.52), corps, (0, 0, 0), avant=False, graine=23)
        patte("pd", (-0.66, 0.72, 0.52), corps, (0, 0, 0), avant=False, graine=24)
        corps.rotation_euler = Euler((math.radians(-7), math.radians(5), 0))
        corps.location = (0, 0, 0.04)
    else:
        for nom, x, y, av, g in (("ag", 0.68, -0.72, True, 21), ("ad", -0.68, -0.72, True, 22),
                                 ("pg", 0.66, 0.72, False, 23), ("pd", -0.66, 0.72, False, 24)):
            patte(nom, (x, y, 0.52), corps, (0, 0, 0), avant=av, graine=g)
        if pose == "contente":
            corps.rotation_euler = Euler((math.radians(-7), 0, 0))
            corps.location = (0, 0, 0.06)

    racine.rotation_euler = Euler((0, 0, math.radians(-30)))

    cam = bpy.data.cameras.new("camera")
    cam.type = "ORTHO"
    cam.ortho_scale = {"fete": 4.05}.get(pose, 3.6)
    oc = bpy.data.objects.new("camera", cam)
    sc.collection.objects.link(oc)
    cible = Vector((0.02, -0.5, 1.5)) if pose == "fete" else Vector((-0.2, -0.42, 1.1))
    oc.location = cible + Vector((0, -10, 3.1))
    oc.rotation_euler = (cible - oc.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = oc

    def lampe(nom, energie, rotation, couleur, angle):
        l = bpy.data.lights.new(nom, "SUN")
        l.energy, l.angle, l.color = energie, math.radians(angle), couleur
        o = bpy.data.objects.new(nom, l)
        o.rotation_euler = Euler([math.radians(a) for a in rotation])
        sc.collection.objects.link(o)

    lampe("principale", 3.1, (42, -32, -18), (1, 0.97, 0.92), 9)
    lampe("contre", 0.9, (62, 44, 30), (0.82, 0.86, 1), 25)
    monde = bpy.data.worlds.new("monde")
    monde.use_nodes = True
    monde.node_tree.nodes["Background"].inputs[0].default_value = (0.80, 0.82, 1, 1)
    monde.node_tree.nodes["Background"].inputs[1].default_value = 0.62
    sc.world = monde

    r = sc.render
    r.engine = "CYCLES"
    sc.cycles.samples = 96
    sc.cycles.use_denoising = True
    sc.cycles.device = "CPU"
    r.film_transparent = True
    r.resolution_x = r.resolution_y = TAILLE
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA"
    r.image_settings.compression = 100
    sc.view_settings.view_transform = "Standard"
    for option in ("date", "time", "render_time", "frame", "scene", "camera", "filename", "hostname", "memory"):
        setattr(r, f"use_stamp_{option}", False)
    if rendu:
        r.filepath = str(SORTIE / f"{pose}.png")
        bpy.ops.render.render(write_still=True)


def enregistrer_modele(chemin):
    """Garde la pose neutre dans un fichier Blender, sans aucun chemin de l'ordinateur."""
    scene("neutre", rendu=False)
    bpy.context.scene.render.filepath = "//neutre.png"
    bpy.ops.wm.save_as_mainfile(filepath=str(chemin), compress=False, relative_remap=True)


# Les badges reprennent ses matières et son modèle : ils importent ce fichier sans rien rendre.
if __name__ == "__main__":
    if POSES == ["modele"]:
        enregistrer_modele(SORTIE / "mascotte.blend")
    else:
        for p in POSES:
            scene(p)
