import bpy
import os
import math
from mathutils import Vector, Euler

OUT_DIR = r"C:\ARPIT\B Tech\Hackathon\DVLopers\Axiom-Web\public\assets\characters"
os.makedirs(OUT_DIR, exist_ok=True)

def make_mat(name, color, roughness=0.65, metallic=0.1, emissive=None):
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

# ===========================================================================
# 1. NPC CHARACTER (Sister Theresa, Wally, Head Chef, High Priest, Ryujin, Elder)
# ===========================================================================
bpy.ops.wm.read_factory_settings(use_empty=True)
arm_data = bpy.data.armatures.new("NPCArmature")
arm_obj = bpy.data.objects.new("NPCRig", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')

def add_b(arm_d, name, h, t, parent=None):
    b = arm_d.edit_bones.new(name)
    b.head = Vector(h); b.tail = Vector(t)
    if parent: b.parent = parent
    return b

b_root  = add_b(arm_data, "Root", (0,0,0), (0,0,0.2))
b_hips  = add_b(arm_data, "Hips", (0,0,0.85), (0,0,1.02), b_root)
b_chest = add_b(arm_data, "Chest", (0,0,1.02), (0,0,1.42), b_hips)
b_head  = add_b(arm_data, "Head", (0,0,1.48), (0,0,1.72), b_chest)
b_arm_l = add_b(arm_data, "Arm_L", (0.18,0,1.36), (0.32,-0.06,1.04), b_chest)
b_arm_r = add_b(arm_data, "Arm_R", (-0.18,0,1.36), (-0.32,-0.06,1.04), b_chest)
bpy.ops.object.mode_set(mode='OBJECT')

mat_robe = make_mat("NPC_Robe", (0.20, 0.24, 0.36), roughness=0.72)
mat_trim = make_mat("NPC_Trim", (0.82, 0.68, 0.32), roughness=0.35, metallic=0.6)
mat_skin = make_mat("NPC_Skin", (0.93, 0.77, 0.66), roughness=0.58)
mat_hair = make_mat("NPC_Hair", (0.28, 0.22, 0.18), roughness=0.55)

parts = []
def add_part(fn, name, mat, bname, loc, scale=(1,1,1), rot=(0,0,0)):
    fn(location=loc)
    o = bpy.context.active_object
    o.name = name; o.scale = scale; o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat)
    o.vertex_groups.new(name=bname).add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    parts.append(o)

add_part(lambda location: bpy.ops.mesh.primitive_cone_add(vertices=18, radius1=0.28, radius2=0.14, depth=0.92, location=location),
         "Skirt", mat_robe, "Hips", (0, 0, 0.48), (1.05, 0.9, 1.0))
add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.16, depth=0.42, location=location),
         "Torso", mat_robe, "Chest", (0, 0, 1.18), (1.1, 0.82, 1.0))
add_part(lambda location: bpy.ops.mesh.primitive_torus_add(major_radius=0.14, minor_radius=0.035, location=location),
         "Sash", mat_trim, "Chest", (0, 0, 1.40), (1.15, 0.9, 0.8))
add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.165, depth=0.05, location=location),
         "Belt", mat_trim, "Hips", (0, 0, 0.92), (1.1, 0.88, 1.0))
add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.11, location=location),
         "HeadMesh", mat_skin, "Head", (0, -0.01, 1.58), (0.9, 0.95, 1.08))
add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.122, location=location),
         "HairMesh", mat_hair, "Head", (0, 0.02, 1.62), (0.98, 1.05, 1.05))
for side, sgn in [("L", 1), ("R", -1)]:
    add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.052, depth=0.38, location=location),
             f"Sleeve_{side}", mat_robe, f"Arm_{side}", (0.25*sgn, -0.03, 1.20), (1,1,1), (0.15, -0.35*sgn, 0))
    add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.04, location=location),
             f"Hand_{side}", mat_skin, f"Arm_{side}", (0.32*sgn, -0.07, 1.01))

bpy.ops.object.select_all(action='DESELECT')
for p in parts: p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
npc_mesh = bpy.context.active_object
npc_mesh.name = "NPCMesh"
npc_mesh.parent = arm_obj
npc_mesh.modifiers.new("Armature", type='ARMATURE').object = arm_obj

bpy.context.scene.render.fps = 30
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='POSE')
for pb in arm_obj.pose.bones: pb.rotation_mode = 'XYZ'

def anim_npc(name, frames, fn):
    act = bpy.data.actions.new(name=name)
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act
    for f in range(1, frames+1, 3):
        u = (f-1)/max(1, frames-1)
        fn(u)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert("location", frame=f)
            pb.keyframe_insert("rotation_euler", frame=f)
    t = arm_obj.animation_data.nla_tracks.new(); t.name = name
    s = t.strips.new(name, 1, act); s.action_frame_start = 1; s.action_frame_end = frames
    arm_obj.animation_data.action = None

anim_npc("Idle", 60, lambda u: (
    setattr(arm_obj.pose.bones["Chest"], "rotation_euler", Euler((0.03*math.sin(2*math.pi*u), 0, 0))),
    setattr(arm_obj.pose.bones["Head"], "rotation_euler", Euler((0, 0, 0.08*math.sin(2*math.pi*u))))
))
anim_npc("Talk", 48, lambda u: (
    setattr(arm_obj.pose.bones["Chest"], "rotation_euler", Euler((0.05*math.sin(4*math.pi*u), 0, 0.08*math.sin(2*math.pi*u)))),
    setattr(arm_obj.pose.bones["Arm_L"], "rotation_euler", Euler((0.35 + 0.25*math.sin(4*math.pi*u), 0, 0.15))),
    setattr(arm_obj.pose.bones["Arm_R"], "rotation_euler", Euler((0.25 - 0.20*math.sin(4*math.pi*u), 0, -0.15))),
    setattr(arm_obj.pose.bones["Head"], "rotation_euler", Euler((0.08*math.sin(4*math.pi*u), 0, 0.12*math.sin(2*math.pi*u))))
))

bpy.ops.object.mode_set(mode='OBJECT')
arm_obj.animation_data.use_nla = True
bpy.ops.object.select_all(action='DESELECT')
arm_obj.select_set(True); npc_mesh.select_set(True)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_DIR, "npc_character.glb"), export_format='GLB',
                          use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS',
                          export_nla_strips_merged_animation_name='', export_skins=True)

# ===========================================================================
# 2. VOID STALKER MONSTER (Shenlong Peak Enemy)
# ===========================================================================
bpy.ops.wm.read_factory_settings(use_empty=True)
arm_data = bpy.data.armatures.new("MonsterArmature")
arm_obj = bpy.data.objects.new("MonsterRig", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')

add_b(arm_data, "Root", (0,0,0), (0,0,0.2))
b_body = add_b(arm_data, "Body", (0,0,0.75), (0,0,1.15), arm_data.edit_bones["Root"])
b_head = add_b(arm_data, "Head", (0,-0.15,1.15), (0,-0.45,1.18), b_body)
b_al   = add_b(arm_data, "Arm_L", (0.28,0,1.05), (0.42,-0.25,0.55), b_body)
b_ar   = add_b(arm_data, "Arm_R", (-0.28,0,1.05), (-0.42,-0.25,0.55), b_body)
b_ll   = add_b(arm_data, "Leg_L", (0.18,0.1,0.72), (0.22,0.05,0.10), arm_data.edit_bones["Root"])
b_lr   = add_b(arm_data, "Leg_R", (-0.18,0.1,0.72), (-0.22,0.05,0.10), arm_data.edit_bones["Root"])
bpy.ops.object.mode_set(mode='OBJECT')

mat_hide = make_mat("VoidHide", (0.10, 0.07, 0.14), roughness=0.55, metallic=0.25)
mat_horn = make_mat("VoidHorn", (0.24, 0.12, 0.22), roughness=0.35, metallic=0.45)
mat_glow = make_mat("VoidEye",  (1.0, 0.12, 0.18), roughness=0.1, emissive=((1.0, 0.12, 0.18), 4.0))

parts = []
def add_mpart(fn, name, mat, bname, loc, scale=(1,1,1), rot=(0,0,0)):
    fn(location=loc)
    o = bpy.context.active_object
    o.name = name; o.scale = scale; o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat)
    o.vertex_groups.new(name=bname).add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    parts.append(o)

add_mpart(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.28, location=location),
          "Torso", mat_hide, "Body", (0, 0.05, 0.96), (1.05, 1.25, 1.15))
add_mpart(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.20, location=location),
          "Skull", mat_hide, "Head", (0, -0.26, 1.16), (0.95, 1.35, 0.85))
for sgn in [1, -1]:
    add_mpart(lambda location: bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.06, depth=0.36, location=location),
              f"Horn_{sgn}", mat_horn, "Head", (0.12*sgn, -0.14, 1.36), (1,1,1), (0.7, 0.35*sgn, 0))
    add_mpart(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.032, location=location),
              f"Eye_{sgn}", mat_glow, "Head", (0.08*sgn, -0.44, 1.19))
    add_mpart(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.075, depth=0.56, location=location),
              f"Arm_{sgn}", mat_hide, "Arm_L" if sgn==1 else "Arm_R", (0.35*sgn, -0.12, 0.82), (1,1,1), (0.45, -0.25*sgn, 0))
    add_mpart(lambda location: bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.04, depth=0.22, location=location),
              f"Claw_{sgn}", mat_horn, "Arm_L" if sgn==1 else "Arm_R", (0.42*sgn, -0.32, 0.48), (1,1,1), (1.2, 0, 0))
    add_mpart(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.08, depth=0.64, location=location),
              f"Leg_{sgn}", mat_hide, "Leg_L" if sgn==1 else "Leg_R", (0.20*sgn, 0.08, 0.42))

for i in range(4):
    add_mpart(lambda location: bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.055, depth=0.24, location=location),
              f"Spine_{i}", mat_glow, "Body", (0, -0.05 + i*0.11, 1.24 - i*0.05), (1,1,1), (0.65, 0, 0))

bpy.ops.object.select_all(action='DESELECT')
for p in parts: p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
mon_mesh = bpy.context.active_object
mon_mesh.name = "VoidStalker"
mon_mesh.parent = arm_obj
mon_mesh.modifiers.new("Armature", type='ARMATURE').object = arm_obj

bpy.context.scene.render.fps = 30
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='POSE')
for pb in arm_obj.pose.bones: pb.rotation_mode = 'XYZ'

def anim_mon(name, frames, fn):
    act = bpy.data.actions.new(name=name)
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act
    for f in range(1, frames+1, 2):
        u = (f-1)/max(1, frames-1)
        fn(u)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert("location", frame=f)
            pb.keyframe_insert("rotation_euler", frame=f)
    t = arm_obj.animation_data.nla_tracks.new(); t.name = name
    s = t.strips.new(name, 1, act); s.action_frame_start = 1; s.action_frame_end = frames
    arm_obj.animation_data.action = None

def m_reset():
    for pb in arm_obj.pose.bones:
        pb.location = (0,0,0); pb.rotation_euler = (0,0,0)

def m_idle(u):
    m_reset()
    w = 2*math.pi*u
    arm_obj.pose.bones["Body"].rotation_euler = Euler((0.08*math.sin(w), 0, 0.06*math.sin(w)))
    arm_obj.pose.bones["Head"].rotation_euler = Euler((-0.06*math.sin(w), 0, 0.14*math.sin(w)))

def m_walk(u):
    m_reset()
    w = 2*math.pi*u
    s = math.sin(w)
    arm_obj.pose.bones["Body"].location = Vector((0, 0, abs(math.cos(w))*0.06))
    arm_obj.pose.bones["Leg_L"].rotation_euler = Euler((-0.55*s, 0, 0))
    arm_obj.pose.bones["Leg_R"].rotation_euler = Euler((0.55*s, 0, 0))
    arm_obj.pose.bones["Arm_L"].rotation_euler = Euler((0.45*s, 0, 0))
    arm_obj.pose.bones["Arm_R"].rotation_euler = Euler((-0.45*s, 0, 0))

def m_telegraph(u):
    m_reset()
    a = math.sin(u*math.pi)
    arm_obj.pose.bones["Body"].rotation_euler = Euler((-0.35*a, 0, 0))
    arm_obj.pose.bones["Arm_L"].rotation_euler = Euler((1.1*a, 0, 0.45*a))
    arm_obj.pose.bones["Arm_R"].rotation_euler = Euler((1.1*a, 0, -0.45*a))
    arm_obj.pose.bones["Head"].rotation_euler = Euler((-0.3*a, 0, 0))

def m_attack(u):
    m_reset()
    a = math.sin(u*math.pi)
    arm_obj.pose.bones["Body"].location = Vector((0, -0.25*a, 0))
    arm_obj.pose.bones["Body"].rotation_euler = Euler((0.45*a, 0, 0))
    arm_obj.pose.bones["Arm_L"].rotation_euler = Euler((-1.1*a, 0, -0.35*a))
    arm_obj.pose.bones["Arm_R"].rotation_euler = Euler((-1.1*a, 0, 0.35*a))

def m_hit(u):
    m_reset()
    a = math.sin(u*math.pi)
    arm_obj.pose.bones["Body"].rotation_euler = Euler((-0.45*a, 0, 0.25*a))

anim_mon("Idle", 48, m_idle)
anim_mon("Walk", 24, m_walk)
anim_mon("Telegraph", 26, m_telegraph)
anim_mon("Attack", 20, m_attack)
anim_mon("Hit", 16, m_hit)

m_reset()
bpy.ops.object.mode_set(mode='OBJECT')
arm_obj.animation_data.use_nla = True
bpy.ops.object.select_all(action='DESELECT')
arm_obj.select_set(True); mon_mesh.select_set(True)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_DIR, "monster_stalker.glb"), export_format='GLB',
                          use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS',
                          export_nla_strips_merged_animation_name='', export_skins=True)
print("Exported npc_character.glb and monster_stalker.glb!")
