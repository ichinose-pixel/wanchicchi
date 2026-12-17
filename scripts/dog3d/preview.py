import bpy, sys, math
from mathutils import Vector
a=sys.argv[sys.argv.index("--")+1:]
SRC,OUT=a[0],a[1]; clips=a[2].split(","); view=a[3] if len(a)>3 else "side"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc=bpy.context.scene
rig=[o for o in sc.objects if o.type=="ARMATURE"][0]
print("actions",[x.name for x in bpy.data.actions])
w=bpy.data.worlds.new("w"); w.use_nodes=True; w.node_tree.nodes["Background"].inputs[1].default_value=1.0; w.node_tree.nodes["Background"].inputs[0].default_value=(0.8,0.8,0.82,1); sc.world=w
bpy.ops.mesh.primitive_plane_add(size=4)
sun=bpy.data.objects.new("s",bpy.data.lights.new("s","SUN")); sun.data.energy=3; sun.rotation_euler=(0.6,0.2,0.5); sc.collection.objects.link(sun)
cam=bpy.data.objects.new("c",bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera=cam
pos={"face":(0.25,-0.6,0.36),"top":(0.01,0.0,1.3),"side":(1.1,0,0.25),"front":(0,-1.1,0.3),"persp":(0.8,-0.8,0.5),"back":(0,1.1,0.4)}[view]
cam.location=pos
tgt=Vector((0,-0.15,0.3)) if view=='face' else Vector((0,0,0.15))
d=tgt-Vector(pos); cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
cam.data.lens=50
sc.render.engine="CYCLES"; sc.cycles.samples=int(a[4]) if len(a)>4 else 10; sc.cycles.device="CPU"
sc.render.resolution_x=360; sc.render.resolution_y=300
rig.animation_data_create()
for tr in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(tr)
for c in clips:
    name,_,fr=c.partition("@")
    act=bpy.data.actions[name]
    rig.animation_data.action=act
    try: rig.animation_data.action_slot=act.slots[0]
    except Exception as e: pass
    sc.frame_set(int(fr or 1))
    sc.render.filepath=f"{OUT}_{name}_{fr or 1}_{view}.png"
    bpy.ops.render.render(write_still=True)
