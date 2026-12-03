from pathlib import Path
import argparse
import math
import numpy as np
import trimesh as tm

W, D, H = 205.0, 195.0, 70.0
WALL, FLOOR, LID = 3.0, 3.2, 3.2
FAN_CENTERS = [(74.0, 58.0), (146.0, 145.0)]
FAN_PITCH = 71.5
COVER_FIX = [(7.5, 7.5), (197.5, 7.5), (7.5, 187.5), (197.5, 187.5)]
DECK_FIX = [(16, 16), (189, 16), (101, 184), (190, 129)]
M4_FLOOR = [(12, 46), (193, 46), (12, 149), (193, 149)]
# Margens nominais de bancada. Os sentidos dos cabos e plugues dependem do hardware comprado.
MODULES = {
    'Orange Pi 5 com case':(25, 25, 104, 66),
    'Conversor 12–5 V':(137, 26, 60, 66),
    'Hub USB':(30, 98, 145, 58),
    'Modem 4G':(10, 160, 88, 28),
    'PC817':(104, 158, 40, 30),
    'Relé ACC':(148, 160, 50, 26),
}
PI_MOUNT = [(28.5, 30.5), (121.5, 30.5), (28.5, 85.5), (121.5, 85.5)]
# Os rasgos toleram variação entre revisões da placa e permitem usar espaçadores M2,5.
FAN_LOCAL = [(40+i*FAN_PITCH/2, 40+j*FAN_PITCH/2) for i in (-1, 1) for j in (-1, 1)]


def box(x0, y0, z0, x1, y1, z1):
    mesh = tm.creation.box([x1-x0, y1-y0, z1-z0])
    mesh.apply_translation([(x0+x1)/2, (y0+y1)/2, (z0+z1)/2])
    return mesh


def cylinder(x, y, z0, z1, d, sections=40):
    mesh = tm.creation.cylinder(radius=d/2, height=z1-z0, sections=sections)
    mesh.apply_translation([x, y, (z0+z1)/2])
    return mesh


def unite(solids):
    return tm.boolean.union(solids, engine='manifold')


def cut(solid, cutters):
    return tm.boolean.difference([solid, *cutters], engine='manifold')


def slot(x, y, length, width, z0, z1, along='x'):
    half = (length-width)/2
    if along == 'y':
        return unite([box(x-width/2, y-half, z0, x+width/2, y+half, z1),
            cylinder(x,y-half,z0,z1,width,20),cylinder(x,y+half,z0,z1,width,20)])
    return unite([box(x-half,y-width/2,z0,x+half,y+width/2,z1),
        cylinder(x-half,y,z0,z1,width,20),cylinder(x+half,y,z0,z1,width,20)])


def adapter_holes(centers, z0, z1, hole=4.5):
    return [cylinder(x+i*FAN_PITCH/2,y+j*FAN_PITCH/2,z0,z1,hole)
        for x,y in centers for i in (-1,1) for j in (-1,1)]


def carrier():
    plate = box(7,7,0,198,191.7,3)
    holes = [cylinder(x,y,-1,4,3.45) for x,y in DECK_FIX]
    holes += [cylinder(x,y,-1,4,11.5) for x,y in COVER_FIX]
    holes += [slot(x,y,8.5,3.4,-1,4) for x,y in PI_MOUNT]
    strap_pairs = [
        (40,20),(103,20),(40,96),(103,96),        # case do Orange Pi
        (143,23),(190,23),(143,95),(190,95),      # conversor
        (40,96),(164,96),(40,158),(164,158),      # hub
        (27,157),(79,157),(27,189.6),(79,189.6),      # modem
        (111,157),(138,157),(111,189.6),(138,189.6),  # PC817
        (153,157),(175,157),(153,188),(175,188),  # relé ACC
        (16,105),(16,135),(184,107),(184,139),   # alívio de tração
    ]
    holes += [slot(x,y,9,3.6,-1,4) for x,y in sorted(set(strap_pairs))]
    holes += [slot(x,y,13.5,6,-1,4) for x in (49,71,94,109) for y in (44,61,75)]
    return cut(plate,holes)


def body():
    shell = cut(box(0,0,0,W,D,H),[box(WALL,WALL,FLOOR,W-WALL,D-WALL,H+1)])
    posts = [cylinder(x,y,FLOOR-.35,12,9.8) for x,y in DECK_FIX]
    posts += [cylinder(x,y,FLOOR-.35,H,10.6) for x,y in COVER_FIX]
    shell = unite([shell,*posts])
    cuts = [
        box(29,-1,50,68,4,H+1), box(85,-1,50,122,4,H+1),
        box(23,D-4,49,69,D+1,H+1), box(86,D-4,49,128,D+1,H+1),
        box(148,D-4,49,180,D+1,H+1)
    ]
    cuts += [cylinder(x,y,H-11,H+1,2.7) for x,y in COVER_FIX]
    cuts += [cylinder(x,y,5,13,2.7) for x,y in DECK_FIX]
    cuts += [slot(x,y,12,4.7,-1,FLOOR+1,along='y') for x,y in M4_FLOOR]
    return cut(shell,cuts)


def lid():
    openings = [cylinder(x,y,-1,LID+1,73,90) for x,y in FAN_CENTERS]
    openings += adapter_holes(FAN_CENTERS,-1,LID+1)
    openings += [cylinder(x,y,-1,LID+1,3.45) for x,y in COVER_FIX]
    return cut(box(0,0,0,W,D,LID),openings)


def ring_volume(profile):
    mesh = tm.creation.revolve(profile, sections=96)
    mesh.apply_translation([40,40,0])
    return mesh


def inlet():
    flange = cut(box(0,0,0,80,80,LID),
        [cylinder(40,40,-1,LID+1,71,96), *adapter_holes([(40,40)],-1,LID+1)])
    neck = ring_volume([[35.5,2.8],[38,2.8],[25,26],[25,35],
        [25.9,36.5],[25,38],[22.2,38],[22.2,26],[35.5,3.2],[35.5,2.8]])
    return unite([flange,neck])


def outlet_print():
    # Sai da mesa com o teto apoiado. Na montagem, virar e deixar a boca aberta para a cabine.
    hood = cut(box(0,0,0,80,80,36), [
        box(3,-1,3.2,77,77,37),
    ])
    posts = [cylinder(x,y,2.7,36,8.1) for x,y in FAN_LOCAL]
    hood = unite([hood,*posts])
    return cut(hood,adapter_holes([(40,40)],-1,37))


def fit_frame():
    # Gabarito baixo que reproduz a base, com colunas leve e removíveis por hardware, sem travessas internas.
    frame = cut(box(0,0,0,W,D,2.4),[box(9,9,-1,W-9,D-9,3.4)])
    ears = [cylinder(x,y,0,2.4,11) for x,y in M4_FLOOR]
    # Liga as orelhas à moldura, com folga para cabeça de parafuso ou marcação.
    ears += [box(7,y-8,0,19,y+8,2.4) if x<100 else box(186,y-8,0,198,y+8,2.4)
        for x,y in M4_FLOOR]
    return cut(unite([frame,*ears]),[slot(x,y,12,4.7,-1,3.4,along='y') for x,y in M4_FLOOR])


def verify(mesh):
    assert mesh.is_watertight and mesh.is_winding_consistent and mesh.is_volume
    assert len(mesh.split()) == 1
    assert np.isfinite(mesh.vertices).all() and mesh.volume > 0
    assert math.isclose(mesh.bounds[0,2],0,abs_tol=.001)


def generate(folder):
    folder.mkdir(parents=True,exist_ok=True)
    designs = [
        ('01_bandeja_orange_pi_5',carrier),('02_caixa',body),
        ('03_tampa_duas_ventoinhas_80mm',lid),('04_bocal_entrada_50mm',inlet),
        ('05_capuz_saida_cabine',outlet_print),('00_gabarito_base_205x195',fit_frame)
    ]
    for name,fn in designs:
        mesh=fn()
        verify(mesh)
        path=folder/(name+'.stl')
        mesh.export(path)
        exported=tm.load_mesh(path)
        verify(exported)
        print(name, np.round(exported.extents,2), f'{exported.volume/1000:.1f} cm³')


if __name__=='__main__':
    p=argparse.ArgumentParser(description='Caixa de bancada Harumi Auto OS, dimensões em mm.')
    p.add_argument('--saida',type=Path,default=Path(__file__).resolve().parent)
    generate(p.parse_args().saida)
