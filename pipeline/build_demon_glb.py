import bpy
import os
import math
from mathutils import Vector, Euler

OUT_GLB = r"C:\ARPIT\B Tech\Hackathon\DVLopers\Axiom-Web\public\assets\characters\demon_oni.glb"
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, color, roughness=0.55, metallic=0.25, emissive=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emissive:
        bsdf.inputs["Emission Color"].default_value = (*emissive[0], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emissive[1]
    return mat

mat_skin  = make_mat("DemonSkin", (0.28, 0.05, 0.08), roughness=0.52, metallic=0.15)
mat_armor = make_mat("DemonArmor", (0.10, 0.09, 0.14), roughness=0.35, metallic=0.75)
mat_horn  = make_mat("DemonHorn", (0.85, 0.72, 0.45), roughness=0.38, metallic=0.1)
mat_fire  = make_mat("DemonMagma", (1.0, 0.22, 0.04), roughness=0.2, emissive=((1.0, 0.25, 0.05), 4.2))
mat_blade = make_mat("DemonCleaver", (0.18, 0.16, 0.22), roughness=0.25, metallic=0.9)

arm_data = bpy.data.armatures.new("DemonArmature")
arm_obj = bpy.data.objects.new("DemonRig", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')

def add_b(name, h, t, parent=None):
    b = arm_data.edit_bones.new(name)
    b.head = Vector(h); b.tail = Vector(t)
    if parent: b.parent = parent
    return b

b_root  = add_b("Root", (0,0,0), (0,0,0.2))
b_hips  = add_b("Hips", (0,0,1.02), (0,0,1.20), b_root)
b_chest = add_b("Chest", (0,0,1.20), (0,0,1.68), b_hips)
b_head  = add_b("Head", (0,0,1.68), (0,-0.08,1.98), b_chest)
b_al    = add_b("Arm_L", (0.34,0,1.58), (0.58,-0.12,1.10), b_chest)
b_ar    = add_b("Arm_R", (-0.34,0,1.58), (-0.58,-0.18,1.08), b_chest)
b_ll    = add_b("Leg_L", (0.18,0,1.02), (0.20,0,0.12), b_hips)
b_lr    = add_b("Leg_R", (-0.18,0,1.02), (-0.20,0,0.12), b_hips)
bpy.ops.object.mode_set(mode='OBJECT')

parts = []
def add_p(fn, name, mat, bname, loc, scale=(1,1,1), rot=(0,0,0)):
    fn(location=loc)
    o = bpy.context.active_object
    o.name = name; o.scale = scale; o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat)
    o.vertex_groups.new(name=bname).add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    parts.append(o)

# Broad muscular Oni torso + magma core + armored waist
add_p(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.22, depth=0.36, location=location),
      "Pelvis", mat_armor, "Hips", (0, 0, 1.06), (1.15, 0.88, 1.0))
add_p(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.29, depth=0.52, location=location),
      "Torso", mat_skin, "Chest", (0, 0, 1.44), (1.22, 0.88, 1.0))
add_p(lambda location: bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.14, location=location),
      "MagmaCore", mat_fire, "Chest", (0, -0.22, 1.44), (1.0, 0.45, 1.25))

# Head, blazing eyes, jagged crown horns
add_p(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.17, location=location),
      "Skull", mat_skin, "Head", (0, -0.05, 1.82), (0.95, 1.05, 1.05))
for sgn in [1, -1]:
    add_p(lambda location: bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.06, depth=0.45, location=location),
          f"Horn_{sgn}", mat_horn, "Head", (0.14*sgn, -0.06, 2.08), (1,1,1), (0.45, -0.42*sgn, 0))
    add_p(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.028, location=location),
          f"Eye_{sgn}", mat_fire, "Head", (0.06*sgn, -0.19, 1.84), (1.2, 0.5, 0.7))
    # Spiked Pauldrons
    add_p(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.16, location=location),
          f"Pauldron_{sgn}", mat_armor, "Chest", (0.36*sgn, 0, 1.62), (1.1, 0.9, 0.75))
    add_p(lambda location: bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.05, depth=0.28, location=location),
          f"PSpike_{sgn}", mat_horn, "Chest", (0.44*sgn, 0, 1.76), (1,1,1), (0, -0.6*sgn, 0))
    # Muscular Arms & Legs
    add_p(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.095, depth=0.58, location=location),
          f"Arm_{sgn}", mat_skin, "Arm_L" if sgn==1 else "Arm_R", (0.46*sgn, -0.08, 1.34), (1,1,1), (0.2, -0.42*sgn, 0))
    add_p(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.11, depth=0.90, location=location),
          f"Leg_{sgn}", mat_armor, "Leg_L" if sgn==1 else "Leg_R", (0.19*sgn, 0, 0.52))

# Heavy Hellfire Cleaver in Right Hand
add_p(lambda location: bpy.ops.mesh.primitive_cube_add(size=1.0, location=location),
      "CleaverHilt", mat_armor, "Arm_R", (-0.58, -0.22, 1.06), (0.04, 0.45, 0.04), (0.25, 0, 0))
add_p(lambda location: bpy.ops.mesh.primitive_cube_add(size=1.0, location=location),
      "CleaverBlade", mat_blade, "Arm_R", (-0.58, -0.78, 0.94), (0.03, 0.85, 0.22), (0.25, 0, 0))
add_p(lambda location: bpy.ops.mesh.primitive_cube_add(size=1.0, location=location),
      "CleaverEdge", mat_fire, "Arm_R", (-0.58, -0.82, 0.83), (0.035, 0.82, 0.04), (0.25, 0, 0))

bpy.ops.object.select_all(action='DESELECT')
for p in parts: p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
demon_mesh = bpy.context.active_object
demon_mesh.name = "DemonOni"
demon_mesh.parent = arm_obj
demon_mesh.modifiers.new("Armature", type='ARMATURE').object = arm_obj

bpy.context.scene.render.fps = 30
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='POSE')
for pb in arm_obj.pose.bones: pb.rotation_mode = 'XYZ'

def anim_demon(name, frames, fn):
    act = bpy.data.actions.new(name=name)
    arm_obj.animation_data_create(); arm_obj.animation_data.action = act
    for f in range(1, frames+1, 2):
        u = (f-1)/max(1, frames-1)
        for pb in arm_obj.pose.bones:
            pb.location = (0,0,0); pb.rotation_euler = (0,0,0)
        fn(u)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert("location", frame=f)
            pb.keyframe_insert("rotation_euler", frame=f)
    t = arm_obj.animation_data.nla_tracks.new(); t.name = name
    s = t.strips.new(name, 1, act); s.action_frame_start = 1; s.action_frame_end = frames
    arm_obj.animation_data.action = None

anim_demon("Idle", 50, lambda u: (
    setattr(arm_obj.pose.bones["Chest"], "rotation_euler", Euler((0.06*math.sin(2*math.pi*u), 0, 0.05*math.sin(2*math.pi*u)))),
    setattr(arm_obj.pose.bones["Arm_R"], "rotation_euler", Euler((0.12*math.sin(2*math.pi*u), 0, -0.1))),
))
anim_demon("Walk", 28, lambda u: (
    setattr(arm_obj.pose.bones["Hips"], "location", Vector((0, 0, abs(math.cos(2*math.pi*u))*0.05))),
    setattr(arm_obj.pose.bones["Leg_L"], "rotation_euler", Euler((-0.55*math.sin(2*math.pi*u), 0, 0))),
    setattr(arm_obj.pose.bones["Leg_R"], "rotation_euler", Euler((0.55*math.sin(2*math.pi*u), 0, 0))),
    setattr(arm_obj.pose.bones["Arm_L"], "rotation_euler", Euler((0.45*math.sin(2*math.pi*u), 0, 0))),
    setattr(arm_obj.pose.bones["Arm_R"], "rotation_euler", Euler((-0.35*math.sin(2*math.pi*u), 0, 0))),
))
anim_demon("Telegraph", 26, lambda u: (
    setattr(arm_obj.pose.bones["Chest"], "rotation_euler", Euler((-0.35*math.sin(u*math.pi), 0, -0.3*math.sin(u*math.pi)))),
    setattr(arm_obj.pose.bones["Arm_R"], "rotation_euler", Euler((1.4*math.sin(u*math.pi), 0, -0.4*math.sin(u*math.pi)))),
))
anim_demon("Attack", 22, lambda u: (
    setattr(arm_obj.pose.bones["Chest"], "rotation_euler", Euler((0.5*math.sin(u*math.pi), 0, 0.65*math.sin(u*math.pi)))),
    setattr(arm_obj.pose.bones["Arm_R"], "rotation_euler", Euler((-1.35*math.sin(u*math.pi), 0.3*math.sin(u*math.pi), 0.5*math.sin(u*math.pi)))),
))
anim_demon("Hit", 16, lambda u: (
    setattr(arm_obj.pose.bones["Chest"], "rotation_euler", Euler((-0.4*math.sin(u*math.pi), 0, 0))),
))

for pb in arm_obj.pose.bones:
    pb.location = (0,0,0); pb.rotation_euler = (0,0,0)
bpy.ops.object.mode_set(mode='OBJECT')
arm_obj.animation_data.use_nla = True
bpy.ops.object.select_all(action='DESELECT')
arm_obj.select_set(True); demon_mesh.select_set(True)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True,
                          export_animations=True, export_animation_mode='NLA_TRACKS',
                          export_nla_strips_merged_animation_name='', export_skins=True)
print("Exported demon_oni.glb! Size KB:", round(os.path.getsize(OUT_GLB)/1024, 1))
