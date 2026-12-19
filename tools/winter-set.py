"""Model and light the original holiday masthead with Blender 3.6 (no input assets).
blender -b -t 4 --factory-startup -P tools/winter-set.py -- 2520 36
Set AT_ART_DIR to an existing output directory. AT_DEVICE=OPTIX opts in to GPU.
"""
import math
import os
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

params = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
width, samples = (int(s) for s in (params or [1050, 8]))
height = round(width * 3 / 7)
target = Path(os.environ['AT_ART_DIR'])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
if os.environ.get('AT_DEVICE'):
    settings = bpy.context.preferences.addons['cycles'].preferences
    settings.compute_device_type = os.environ['AT_DEVICE']
    settings.get_devices()
    for device in settings.devices:
        device.use = device.type == settings.compute_device_type
    scene.cycles.device = 'GPU'
scene.cycles.samples = samples
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = .04
scene.render.resolution_percentage = 100
scene.render.resolution_x, scene.render.resolution_y = width, height
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.quality = 94
scene.render.film_transparent = True
scene.render.filepath = str(target / 'solstice.webp')
scene.view_settings.view_transform = 'Filmic'
scene.view_settings.look = 'High Contrast'
scene.view_settings.exposure = -.3
scene.render.use_persistent_data = False
scene.world = bpy.data.worlds.new('Deep blue hour')
scene.world.use_nodes = True
world = scene.world.node_tree.nodes.get('Background')
world.inputs[0].default_value = (.063, .19, .51, 1)
world.inputs[1].default_value = .29

pi, cos, sin, tau, rad = math.pi, math.cos, math.sin, math.tau, math.radians
r = random.Random(1219)
u, pick = r.uniform, r.choice
batches = {}
pose = (0, 0, 0, 0)


def srgb(hexcode):
    return tuple((int(hexcode[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)


def material(key):
    color, power = key
    mat = bpy.data.materials.new(color)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = srgb(color)
    shader.inputs['Roughness'].default_value = .64
    shader.inputs['Specular'].default_value = .28
    if color in ('c13937', 'cb242e', 'fcb331', 'ffc245', 'de8621'):
        shader.inputs['Metallic'].default_value = .36
        shader.inputs['Roughness'].default_value = .24
    if power:
        shader.inputs['Emission'].default_value = srgb(color)
        shader.inputs['Emission Strength'].default_value = power
    return mat


def xyz(x, y, z):
    dx, dy, dz, angle = pose
    return (dx + cos(angle) * x - sin(angle) * y, dy + sin(angle) * x + cos(angle) * y, dz + z)


def cube(x, y, bottom, w, d, h, color, angle=0, power=0, bevel=False):
    if min(w, d, h) <= 0:
        return
    verts, faces = batches.setdefault((color, power, bevel), ([], []))
    n = len(verts)
    cx, cy, z = xyz(x, y, bottom)
    a, b = cos(angle + pose[3]) / 2, sin(angle + pose[3]) / 2
    for j in (0, h):
        for wx, dy in ((-w, -d), (w, -d), (w, d), (-w, d)):
            verts.append((cx + a * wx - b * dy, cy + b * wx + a * dy, z + j))
    for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        faces.append(tuple(n + k for k in f))


def finish_mesh():
    for (color, power, bevel), (verts, faces) in batches.items():
        m = bpy.data.meshes.new(color)
        m.from_pydata(verts, [], faces)
        m.update()
        obj = bpy.data.objects.new(color, m)
        scene.collection.objects.link(obj)
        m.materials.append(material((color, power)))
        if bevel:
            chamfer = obj.modifiers.new('Ice edge', 'BEVEL')
            chamfer.width = .017
            chamfer.segments = 1


def light(x, y, z, power, color, radius, kind='POINT', aim=(0, 0, 0)):
    data = bpy.data.lights.new('softbox', kind)
    data.energy, data.color = power, srgb(color)[:3]
    obj = bpy.data.objects.new('lamp', data)
    scene.collection.objects.link(obj)
    obj.location = xyz(x, y, z)
    if kind == 'AREA':
        data.shape, data.size = 'DISK', radius
        obj.rotation_euler = (Vector(aim) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    else:
        data.shadow_soft_size = radius


snow = 'e9f7ff'
ice = ['d2effa', 'd2effa', 'e0f1f9', 'e7f3fb', 'eef8fc', 'c7dfea']
fir = ['125444', '103e39', '105142', '1b5c4c', '247057']
wood = ['732c1d', '823a1f', '9f4e26', '975032', '793122']
beam = '421e19'
red = 'cb242e'
gold = 'ffc245'
bulbs = ['ffa535', 'ffd477', 'ffe19d', 'fff9de', 'ffbe55']


def terrain():
    cube(0, 0, -4, 104, 46, 3.7, 'abcddb')
    for i in range(-43, 45):
        for j in range(-21, 24):
            x, y = i * 1.08, j * 1.08
            bank = max(0, (y - 6) / 9, -x / 10, (-y - 8) / 19)
            level = bank * (1.14 + .85 * sin(x * .37 + y * .26) + .8 * sin(x * .28 - y * .18))
            z = .16 * math.floor(max(0, level) * 5 + u(.1, .89))
            cube(x, y, -.36, 1.081, 1.081, z + .36, pick(ice))
            if r.random() < .09:
                cube(x, y, z, .66, .7, .07, snow)
    for _ in range(54):
        x, y = u(-71, 71), u(30, 94)
        peak = u(6, 14) * (1 if x < 4 or x > 30 else .55)
        k = u(5, 12)
        a = u(-.2, .2)
        for j in range(18):
            f = j / 18
            w = (1 - f) ** .77 * k * 2
            z = -5 + (peak + 5) * f
            cube(x + sin(f * 6), y, z, w, w, (peak + 5) / 18 + .1,
                 '8eb6d4' if j >= 13 else '295275', a)


def pine(cx, cy, z, height, holiday=False):
    global pose
    last = pose
    pose = cx, cy, z, u(-.1, .1)
    cube(0, 0, 0, height / 10, height / 10, height * .86, beam)
    layers = 6 if holiday else 4
    for tier in range(layers):
        t = tier / layers
        radius = height * ((.335 if holiday else .29) * (1 - .82 * t))
        level = height * ((.106 if holiday else .16) + .76 * t)
        h = height * (.19 if holiday else .27)
        n = 13 if holiday else 7
        unit = radius * 2 / n
        for i in range(n):
            for j in range(n):
                x, y = i - n // 2, j - n // 2
                delta = max(abs(x), abs(y)) + .36 * min(abs(x), abs(y))
                f = delta / (n / 2)
                if f > 1 + u(-.06, .08):
                    continue
                b = level + u(-.047, .057) * h
                depth = h * (.54 + .57 * (1 - f) + u(-.16, .06))
                cube(x * unit, y * unit, b, unit * 1.01, unit * 1.01, depth, pick(fir))
                if not holiday or u(0, 1) > .34:
                    cap = u(.05, .14) * h
                    cube(x * unit, y * unit, b + depth, unit * 1.018, unit * 1.018, cap, pick(ice))
        if holiday:
            for j in range(24 + int(27 * (1 - t))):
                f = j / (24 + int(27 * (1 - t)))
                a = f * tau + tier * .38
                scale = 1.065 / (max(abs(cos(a)), abs(sin(a))) + .36 * min(abs(cos(a)), abs(sin(a))))
                d = (radius + .07) * scale
                x, y = cos(a) * d, sin(a) * d
                b = level + .52 + .26 * sin(a * 5 + tier * .15)
                if j % 4 == 1:
                    color = pick([red, 'd92731', red, gold, 'efa331'])
                    w = u(.24, .4) * (1 - .33 * t)
                    cube(x, y, b - w, w, w, w, color, a + .35, .09, True)
                    cube(x, y, b, .1, .1, .07, 'ffaa3a')
                else:
                    w = u(.08, .155)
                    cube(x, y, b, w, w, w, pick(bulbs), a, 5.6)
            for a in [-1.91, -.97]:
                light(cos(a) * radius, sin(a) * radius - .4, level + .5, 35, 'ffad47', .66)
    if holiday:
        top = height * .95
        star = ['....x....', '...xxx...', '...xxx...', 'xxxxxxxxx', '.xxxxxxx.', '..xxxxx..',
                '..xxxxx..', '..xx.xx..', '.xx...xx.']
        for j, line in enumerate(star):
            for i, c in enumerate(line):
                if c != '.':
                    cube((i - 4) * .20, 0, top + (8 - j) * .2, .201, .32, .201, 'ffd129', power=5.8)
        light(-.14, -.68, top + .67, 270, 'ffb62f', .74)
    pose = last



def window(x, z, w, h, y, angle=0):
    global pose
    last = pose
    pose = (*xyz(x, y, z), last[3] + angle)
    cube(0, 0, 0, w + .32, .34, h + .25, beam)
    cube(0, -.18, .12, w, .042, h, 'ffb353', power=2.3)
    cube(0, -.205, .13, w, .015, h * .47, 'ffd886', power=3.6)
    for col in (-1, 0, 1):
        cube(col * w / 2, -.24, .08, .105, .17, h + .12, '76341c')
    for row in (.1, .1 + h * .54, .1 + h):
        cube(0, -.25, row, w + .12, .16, .086, '76341c')
    cube(0, -.23, -.16, w + .6, .56, .15, '753522')
    cube(0, -.30, -.05, w + .64, .52, .105, snow)
    cube(0, -.15, h + .25, w + .52, .59, .16, '81351c')
    cube(0, -.23, h + .41, w + .58, .62, .15, snow)
    light(0, -.78, h * .51, 133, 'ff933c', 1.1)
    pose = last


def lodge(x, y, z, angle):
    global pose
    pose = (x, y, z, rad(angle))
    cube(0, 0, -.4, 8.75, 7.5, 1, '544445')
    for j in range(13):
        cube(0, 0, .6 + j * .315, 8.45 if j % 2 else 8.75, 7.76 if j % 2 else 7.44,
             .312, pick(wood), bevel=True)
    for side in (-1, 1):
        cube(side * 3.84, -3.79, .5, .38, .36, 4.25, beam)
        cube(side * 3.84, 3.78, .5, .38, .36, 4.25, beam)
        window(side * 2.45, 1.35, 1.58, 1.75, -3.81)
        window(-4.29, 1.36, 1.47, 1.78, 1.97 * side, -pi / 2)
    for k in range(1, 13):
        cube(0, 0, 4.5 + .38 * (k - 1), 9.72 - k * .74, 7.5, .39, pick(wood))
    for i in range(23):
        cube(-3.85 + i * .35, -3.8, 4.55, .337, .13, max(.05, 3.9 - abs(i - 11) * .35), pick(wood))
    cube(0, -3.87, 4.26, 9.44, .45, .39, beam)
    for i in range(14):
        x1, b = .387 * i, 9.23 - i * .375
        for sign in ([-1, 1] if i else [1]):
            xx = sign * x1
            cube(xx, 0, b - .46, .407, 9.5, .56, '871f25')
            cube(xx, -4.83, b - .46, .408, .28, .57, 'cc302b', bevel=True)
            cube(xx, 0, b + .104, .423, 9.76, .40 if i != 13 else .35, pick(ice))
            cube(xx, -4.93, b - u(-.04, .12), .419, .18, .28, snow)
            if i % 2 == 0:
                cube(xx, -4.93, b - .54, .12, .16, .18, pick(bulbs), power=4.6)
            if i == 13:
                for j in range(18):
                    cube(xx + .185 * sign, j * .53 - 4.6, b - .63, .16, .11, .24, pick(bulbs), power=4.8)
                    cube(xx + .235 * sign, j * .54 - 4.7, b - .32, .12, .4, u(.37, .58), pick(ice))
    window(0, 5.24, 1.6, 1.68, -4.04)
    cube(0, -3.88, .5, 2.23, .43, 3.6, '472421')
    cube(0, -4.12, .58, 1.78, .18, 3.24, 'ba232a', bevel=True)
    for j in range(6):
        cube(-.722 + j * .285, -4.219, .62, .248, .058, 3.12, 'ac2222')
    cube(.62, -4.34, 1.85, .15, .17, .17, gold, power=.35, bevel=True)
    for k in range(18):
        a = k * tau / 18
        cube(.477 * cos(a), -4.32, 2.57 + .477 * sin(a), .26, .22, .24, pick(fir))
        if k % 3 == 0:
            cube(.477 * cos(a), -4.45, 2.66 + .477 * sin(a), .1, .1, .1, 'ffad27', power=2.7)
    for j in range(3):
        cube(0, -4.35 - j * .46, 0, 3.48, .68, .58 - j * .18, pick(wood))
        cube(0, -4.35 - j * .46, .58 - j * .18, 3.56, .66, .056, snow)
    for j in range(46):
        a = -4.77 + j * .212
        b = 3.89 + .25 * cos(a * 1.45)
        cube(a, -4.32, b, .31, .29, .25, pick(fir))
        if j % 2 == 0:
            cube(a, -4.51, b - .04, .126, .114, .179, pick(bulbs), power=6.25)
    for sign in [-1, 1]:
        light(sign * 2.94, -5.7, 3.75, 255, 'ff984a', 1.52)
    light(0, -5.2, 3.8, 176, 'ffae55', 1.85)
    for k in range(9):
        cube(2.55, 1.67, 6.35 + k * .405, 1.42, 1.35, .409, pick(['873936', '8b3a2e', '823028']))
        cube(2.55 + (-.3 if k % 3 else .32), .98, 6.36 + k * .405, .63, .06, .35, 'a93428')
    cube(2.55, 1.67, 10, 1.75, 1.67, .39, '5d302e')
    cube(2.55, 1.67, 10.39, 1.8, 1.73, .22, snow)
    pose = (0, 0, 0, 0)


def gift(x, y, h, tone, ribbon, angle):
    global pose
    pose = x, y, .035, rad(angle)
    w = .95 * h
    cube(0, 0, 0, w, w, .86 * h, tone, bevel=True)
    cube(0, 0, .84 * h, w * 1.06, w * 1.06, .2 * h, tone, bevel=True)
    cube(0, 0, 0, .165 * w, 1.065 * w, h * 1.046, ribbon)
    cube(0, 0, 0, 1.07 * w, .17 * w, h * 1.056, ribbon)
    for j in [-1, 1]:
        cube(j * .151 * w, 0, 1.054 * h, w * .246, w * .21, .158 * h, ribbon, bevel=True)
    pose = 0, 0, 0, 0


def snowman(x, y, g, a):
    global pose
    pose = (x, y, g, rad(a))
    cube(0, 0, 0, 1.6, 1.57, 1.49, snow, bevel=True)
    cube(0, -.02, 1.63, 1.21, 1.2, 1.13, snow, bevel=True)
    cube(0, 0, 1.35, 1.65, 1.61, .36, red, bevel=True)
    cube(.43, -.85, .82, .37, .16, .83, red)
    cube(.43, -.85, .93, .39, .18, .101, 'ffead7')
    for d in [-1, 1]:
        cube(d * .335, -.63, 2.15, .19, .108, .195, '271c1b')
    for k in (0, 1):
        cube(0, -.81, .43 + k * .48, .22, .14, .22, '241d1a')
    cube(-.03, -.78, 2.02, .22, .51, .194, 'ff6d19')
    cube(0, -.03, 2.68, 1.51, 1.5, .16, '141d2b')
    cube(0, -.03, 2.84, 1.11, 1.1, .86, '15253a')
    cube(0, -.03, 2.89, 1.15, 1.14, .19, 'b51931')
    cube(0, -.03, 3.7, 1.12, 1.15, .07, snow)
    for sign in [-1, 1]:
        for i in range(5):
            cube(sign * (.84 + .117 * i), -.05, .89 + .10 * i, .157, .115, .185, '592c17')
        cube(sign * 1.154, -.05, 1.25, .103, .104, .294, '592c17')
    pose = (0, 0, 0, 0)


def lantern(x, y, z, size):
    cube(x, y, z, .29, .28, size, '452426')
    cube(x, y, z + size, .92, .87, .17, beam)
    cube(x, y, z + size + .17, .59, .59, .82, 'ffae39', power=5.3)
    for i in (-1, 1):
        for j in (-1, 1):
            cube(x + .31 * i, y + .31 * j, z + size + .17, .087, .072, .86, '312328')
    cube(x, y, z + size + 1, .98, .97, .16, '462425')
    cube(x, y, z + size + 1.16, 1.04, 1, .12, snow)
    cube(x, y, z + size + 1.28, .6, .62, .21, snow)
    light(x - .31, y - .39, z + size + .62, 185, 'ffad42', .62)



terrain()
# Distant forest, a gap for the star and a winding path through the meadow.
for row in range(3):
    for k in range(-12, 15):
        x = k * 3.05 + u(-1.74, 1.74)
        y = 24.8 - row * 5.74 + u(-1.66, 1.6)
        h = u(4, 12.4) if abs(x) > 18 else u(3, 7.6)
        pine(x, y, -.2, h)
for pt in [(-17, -3, 0, 6), (-22, 3, 0, 10), (-8, 3, 0, 4),
           (-3.6, 9, 0, 5.1), (-.15, 7, 0, 7.6), (2.7, 6, 0, 5),
           (22.1, 1.86, 0, 12.9), (19.7, -3, 0, 6.57), (21.3, -4.8, 0, 7.22)]:
    pine(*pt)
lodge(14.2, 2.2, 0, 9)
pine(5.93, -1.27, 0, 11.18, True)
snowman(9.12, -6.7, 0, -8)
for i, point in enumerate([(3.6, -4.4, 1.41), (5.05, -5.5, .92), (6.3, -4.49, 1.37),
                           (7, -5.82, .86), (2.55, -5.15, .81), (4.17, -6, .49)]):
    gift(*point, [red, '146556', 'd61a36', red, 'ffe6bc', 'ffe6bc'][i],
         ['fcb331', 'ffd558', 'fff0bd', gold, red, 'b7211e'][i], u(-23, 29))
for i in range(13):
    y = -4.3 - i * .83
    x = 14.8 - i * .44
    cube(x, y, .012, u(1.68, 2.43), .84, .045, pick(['bbd6e9', 'bccfe2', 'c4e1f4']), -.27)
lantern(16.96, -6.65, 0, 2.98)
lantern(1.85, -7.61, 0, 1.36)
lantern(12.5, -4.76, 0, 1.4)
for xx, yy, length, angle in [(-19, -8.2, 3, -4), (14.63, -10.25, 4, 45)]:
    pose = xx, yy, 0, rad(angle)
    for i in range(length + 1):
        cube(2 * i, 0, 0, .43, .43, 1.35, wood[0], bevel=True)
        cube(2 * i, 0, 1.35, .5, .52, .176, snow)
        if i == length:
            continue
        for pos in [.42, 1.01]:
            cube(2 * i + 1, 0, pos, 2, .23, .236, beam)
            cube(2 * i + 1, 0, pos + .236, 2, .26, .074, 'c7e2fc')
pose = (0, 0, 0, 0)
light(-7, 14, 18, 5880, '73d4fe', 9, 'AREA', (4, 1, 2))
light(17, -13, 18, 1750, '77a2ff', 16, 'AREA', (11, -3, 2))
light(1, -12, 6, 338, 'ffd78d', 6, 'AREA', (5, -3, 1))
light(5.09, -5.47, 1.82, 128, 'ff9929', .89)
light(10.05, -7.05, 2.2, 70, 'ffbb69', .98)
for i in range(218):
    n = u(.055, .161)
    cube(u(-90, 89), 150, u(7, 36), n, n, n, 'b7f2ff', power=u(.95, 3.5))
finish_mesh()

cam = bpy.data.cameras.new('Holiday gallery')
camera = bpy.data.objects.new('Camera', cam)
scene.collection.objects.link(camera)
scene.camera = camera
camera.location = (0, -48, 10.71)
camera.rotation_euler = (Vector((0, 0, 5.15)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
cam.lens, cam.clip_end = 37, 300
scene.render.film_transparent = False

# The sky is a camera-only backdrop. No terrain, player or sky texture is loaded.
def sky():
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 167, 4), rotation=(pi/2, 0, 0))
    plane = bpy.context.object
    plane.visible_shadow = plane.visible_diffuse = plane.visible_glossy = False
    mat = bpy.data.materials.new('Northern sky')
    plane.data.materials.append(mat)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    emit = nodes.new('ShaderNodeEmission')
    sep = nodes.new('ShaderNodeSeparateXYZ')
    coord = nodes.new('ShaderNodeTexCoord')
    ramp = nodes.new('ShaderNodeValToRGB')
    rmap = ramp.color_ramp
    rmap.elements[0].position = .48
    rmap.elements[0].color = srgb('28638a')
    rmap.elements[1].color = srgb('061328')
    for x, color in ((.725, '328e93'), (.81, '204d73'), (.91, '081e42')):
        rmap.elements.new(x).color = srgb(color)
    link(coord.outputs['Window'], sep.inputs[0])
    link(sep.outputs['Y'], ramp.inputs[0])
    # A soft curtain of northern light at the ridge. The two bands use
    # different curvatures to keep the sky from looking striped.
    def value(op, a, b):
        n = nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                link(v, n.inputs[i])
        return n.outputs[0]
    x, y = sep.outputs['X'], sep.outputs['Y']
    sky_color = ramp.outputs[0]
    for phase, tone, base in [(1.6, '20ea96', .774), (5.77, '2bafd7', .86)]:
        wave = value('SINE', value('ADD', phase, value('MULTIPLY', x, 9)), 0)
        trend = value('ADD', value('MULTIPLY', wave, .058), base)
        delta = value('SUBTRACT', y, trend)
        fall = value('MULTIPLY', value('MAXIMUM', 0, delta), 7.05)
        low = value('MULTIPLY', value('MAXIMUM', 0, value('SUBTRACT', 0, delta)), 39.0)
        intensity = value('MAXIMUM', 0, value('SUBTRACT', .885, value('ADD', fall, low)))
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 1.42
        noise.inputs['Detail'].default_value = 1.7
        vec = nodes.new('ShaderNodeCombineXYZ')
        link(value('MULTIPLY', value('ADD', x, value('MULTIPLY', y, .25)), 108), vec.inputs[0])
        link(value('MULTIPLY', y, 2), vec.inputs[1])
        link(vec.outputs[0], noise.inputs['Vector'])
        amount = value('MULTIPLY', value('MULTIPLY', intensity, noise.outputs[0]), .31)
        add = nodes.new('ShaderNodeMixRGB')
        add.blend_type = 'ADD'
        link(amount, add.inputs[0])
        link(sky_color, add.inputs[1])
        add.inputs[2].default_value = srgb(tone)
        sky_color = add.outputs[0]
    link(sky_color, emit.inputs[0])
    link(emit.outputs[0], nodes.get('Material Output').inputs[0])


sky()
scene.use_nodes = True
scene.view_layers[0].use_pass_mist = True
mist = scene.world.mist_settings
mist.start, mist.depth, mist.falloff = 48, 88, 'LINEAR'
nodes = scene.node_tree.nodes
link = scene.node_tree.links.new
nodes.clear()
layer = nodes.new('CompositorNodeRLayers')
fog = nodes.new('CompositorNodeMixRGB')
fog.inputs[2].default_value = srgb('225780')
k = nodes.new('CompositorNodeMath')
k.operation, k.inputs[1].default_value = 'MULTIPLY', .94
link(layer.outputs['Mist'], k.inputs[0])
sky_mask = nodes.new('CompositorNodeMath')
sky_mask.operation, sky_mask.inputs[1].default_value = 'LESS_THAN', 190
scene.view_layers[0].use_pass_z = True
link(layer.outputs['Depth'], sky_mask.inputs[0])
fog_weight = nodes.new('CompositorNodeMath')
fog_weight.operation = 'MULTIPLY'
link(k.outputs[0], fog_weight.inputs[0])
link(sky_mask.outputs[0], fog_weight.inputs[1])
link(fog_weight.outputs[0], fog.inputs[0])
link(layer.outputs['Image'], fog.inputs[1])
glare = nodes.new('CompositorNodeGlare')
glare.glare_type = 'FOG_GLOW'
glare.threshold = 1.07
glare.size = 8 if width <= 1400 else 9
glare.quality = 'HIGH'
glare.mix = -.3
link(fog.outputs[0], glare.inputs[0])
out = nodes.new('CompositorNodeComposite')
link(glare.outputs[0], out.inputs[0])
bpy.ops.render.render(write_still=True)
