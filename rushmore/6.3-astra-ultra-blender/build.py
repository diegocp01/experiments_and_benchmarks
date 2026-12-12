import sys
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.getcwd())
import common
common.setup()
from common import *
from sculpt import *
from geology import *
from bake import bake
from fusion import fuse
fine = "fine" in sys.argv
stone = diffuse("Harney Peak granite", (.31, .276, .247))
pale = diffuse('Pointed granite', (.49, .455, .418))
for i in range(4):
    portrait(i, 640 if fine else 340, 493 if fine else 282, pale)
body = massif(stone)
pillars(stone)
plinth = apron(stone)
for name, *_ in people:
    fuse(body, bpy.data.objects[name])
fuse(body, plinth)
talus(stone)
land = terrain(diffuse("Forest", (.066, .072, .032)))
if 'study' in sys.argv:
    shot("study", (53, -128, -26), (0, -7, 0), 104)
    shot("side", (-105, -45, 0), (-12, -7, 0), 80)
else:
    bpy.ops.object.select_all(action='DESELECT')
    for o in sc.objects:
        if o.type == 'MESH':
            o.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    bake(body, 24 if fine else 9)
    c = sc.camera
    c.location = (54, -143, -33)
    c.rotation_euler = (Vector((0, -7, -2))-c.location).to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = 46
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('.build/Mountain.blend'))
