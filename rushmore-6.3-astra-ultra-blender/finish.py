import os
import sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.getcwd())
from pines import *
from surface import finish
body = bpy.data.objects['Batholith']
populate(body)
finish()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('Rushmore.blend'))
if 'verify' in sys.argv:
    sc.render.resolution_percentage = 59
    sc.cycles.samples = 5
    sc.render.filepath = os.path.abspath('review/cycles.png')
    bpy.ops.render.render(write_still=True)
