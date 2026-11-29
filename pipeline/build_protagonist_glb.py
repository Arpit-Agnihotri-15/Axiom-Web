import bpy
import os
import math
from mathutils import Vector, Euler

OUT_GLB = r"C:\ARPIT\B Tech\Hackathon\DVLopers\Axiom-Web\public\assets\characters\protagonist.glb"
TEX_DIR = r"C:\ARPIT\B Tech\Hackathon\DVLopers\Axiom-Web\public\assets\textures\squall"
PREVIEW_PNG = r"C:\Users\arpit\.gemini\antigravity\brain\37e71b01-2aa0-4283-ae0d-9e9241b0c064\scratch\max_sword_check.png"
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(PREVIEW_PNG), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

def load_tex(filename, colorspace='sRGB'):
    p = os.path.join(TEX_DIR, filename)
    if not os.path.exists(p):
        return None
    img = bpy.data.images.load(p)
    img.colorspace_settings.name = colorspace
    img.pack()
    return img

def make_mat(name, base_color, tex_file=None, bump_file=None, roughness=0.55, metallic=0.1, emissive=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emissive:
        bsdf.inputs["Emission Color"].default_value = (*emissive[0], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emissive[1]

    if tex_file:
        img = load_tex(tex_file, 'sRGB')
        if img:
            tex = nodes.new('ShaderNodeTexImage')
            tex.image = img
            mix = nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 0.35
            mix.inputs['B'].default_value = (*base_color, 1.0)
            links.new(tex.outputs['Color'], mix.inputs['A'])
            links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])

    if bump_file:
        bimg = load_tex(bump_file, 'Non-Color')
        if bimg:
            btex = nodes.new('ShaderNodeTexImage')
            btex.image = bimg
            bump = nodes.new('ShaderNodeBump')
            bump.inputs['Strength'].default_value = 0.25
            links.new(btex.outputs['Color'], bump.inputs['Height'])
            links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat

mat_jacket = make_mat("Jacket", (0.28, 0.26, 0.30), "jacket_diffuse.webp", "Jacket_bumpMap.webp", roughness=0.62, metallic=0.12)
mat_fur    = make_mat("FurCollar", (0.78, 0.74, 0.70), None, "Jacket_bumpMap.webp", roughness=0.92, metallic=0.0)
mat_shirt  = make_mat("InnerShirt", (0.85, 0.87, 0.90), "Body_diffuse.webp", None, roughness=0.75)
mat_pants  = make_mat("Trousers", (0.22, 0.23, 0.28), "Legs_diffuse.webp", "Legs_bumpMap.webp", roughness=0.65)
mat_belt   = make_mat("Belts", (0.45, 0.35, 0.28), "Belts_diffuse.webp", "Belts_bumpMap.webp", roughness=0.45, metallic=0.25)
mat_buckle = make_mat("Bling", (0.85, 0.88, 0.94), "Belt_bling_diffuse.webp", "Belt_bling_bumpMap.webp", roughness=0.22, metallic=0.88)
mat_skin   = make_mat("Skin", (0.94, 0.78, 0.67), None, None, roughness=0.58)
mat_hair   = make_mat("Hair", (0.36, 0.24, 0.16), "Hair.webp", None, roughness=0.50)
mat_eyes   = make_mat("Eyes", (0.22, 0.62, 0.95), None, None, roughness=0.15, emissive=((0.22, 0.62, 0.95), 0.7))
mat_blade  = make_mat("RuneBlade", (0.82, 0.88, 0.96), None, None, roughness=0.16, metallic=0.92)
mat_rune   = make_mat("BladeRune", (0.25, 0.85, 1.0), None, None, roughness=0.2, metallic=0.3, emissive=((0.25, 0.85, 1.0), 3.2))

# Build Armature
arm_data = bpy.data.armatures.new("HeroArmature")
arm_obj = bpy.data.objects.new("HeroRig", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')

def add_bone(name, head, tail, parent=None, roll=0.0):
    b = arm_data.edit_bones.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    b.roll = roll
    if parent:
        b.parent = parent
    return b

b_root  = add_bone("Root", (0, 0, 0.0), (0, 0, 0.20))
b_hips  = add_bone("Hips", (0, 0, 0.92), (0, 0, 1.06), b_root)
b_spine = add_bone("Spine", (0, 0, 1.06), (0, 0, 1.24), b_hips)
b_chest = add_bone("Chest", (0, 0, 1.24), (0, 0, 1.44), b_spine)
b_neck  = add_bone("Neck", (0, 0, 1.44), (0, 0, 1.54), b_chest)
b_head  = add_bone("Head", (0, 0, 1.54), (0, 0, 1.75), b_neck)

b_uarm_l = add_bone("UpperArm_L", (0.18, 0, 1.38), (0.38, 0, 1.20), b_chest)
b_farm_l = add_bone("Forearm_L",  (0.38, 0, 1.20), (0.52, -0.05, 1.00), b_uarm_l)
b_hand_l = add_bone("Hand_L",     (0.52, -0.05, 1.00), (0.56, -0.07, 0.92), b_farm_l)

# Right hand + collinear Sword bone aligned straight out of palm!
hand_r_pos = Vector((-0.51, -0.08, 0.98))
sword_dir = Vector((0.0, -0.96, -0.28)).normalized() # forward & angled slightly down at rest!
b_uarm_r = add_bone("UpperArm_R", (-0.18, 0, 1.38), (-0.38, 0, 1.20), b_chest)
b_farm_r = add_bone("Forearm_R",  (-0.38, 0, 1.20), (-0.50, -0.06, 1.01), b_uarm_r)
b_hand_r = add_bone("Hand_R",     (-0.50, -0.06, 1.01), hand_r_pos, b_farm_r)
b_sword  = add_bone("Sword",      hand_r_pos, hand_r_pos + sword_dir * 0.88, b_hand_r)

b_thigh_l = add_bone("Thigh_L", (0.10, 0, 0.92), (0.11, 0, 0.50), b_hips)
b_shin_l  = add_bone("Shin_L",  (0.11, 0, 0.50), (0.11, 0.02, 0.10), b_thigh_l)
b_foot_l  = add_bone("Foot_L",  (0.11, 0.02, 0.10), (0.11, -0.14, 0.02), b_shin_l)

b_thigh_r = add_bone("Thigh_R", (-0.10, 0, 0.92), (-0.11, 0, 0.50), b_hips)
b_shin_r  = add_bone("Shin_R",  (-0.11, 0, 0.50), (-0.11, 0.02, 0.10), b_thigh_r)
b_foot_r  = add_bone("Foot_R",  (-0.11, 0.02, 0.10), (-0.11, -0.14, 0.02), b_shin_r)

bpy.ops.object.mode_set(mode='OBJECT')

parts = []
def add_part(prim_fn, name, mat, bone_name, loc, scale=(1,1,1), rot=(0,0,0)):
    prim_fn(location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.cube_project(cube_size=0.6)
    bpy.ops.object.mode_set(mode='OBJECT')
    o.data.materials.append(mat)
    vg = o.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    parts.append(o)
    return o

# Body & Clothing
add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.145, depth=0.34, location=location),
         "Pelvis", mat_pants, "Hips", (0, 0, 0.97), (1.1, 0.82, 1.0))
add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.165, depth=0.38, location=location),
         "JacketTorso", mat_jacket, "Chest", (0, 0, 1.24), (1.15, 0.78, 1.0))
add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.11, depth=0.22, location=location),
         "InnerShirt", mat_shirt, "Spine", (0, -0.03, 1.15), (1.0, 0.75, 1.0))
add_part(lambda location: bpy.ops.mesh.primitive_torus_add(major_radius=0.15, minor_radius=0.055, location=location),
         "FurCollar", mat_fur, "Chest", (0, 0.01, 1.43), (1.08, 0.85, 0.85))
add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.16, depth=0.05, location=location),
         "BeltMain", mat_belt, "Hips", (0, 0, 0.96), (1.12, 0.88, 1.0), (0.08, 0.06, 0))
add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.162, depth=0.04, location=location),
         "BeltCross", mat_belt, "Hips", (0, 0, 0.93), (1.13, 0.88, 1.0), (-0.12, -0.05, 0))
add_part(lambda location: bpy.ops.mesh.primitive_cube_add(size=0.07, location=location),
         "Buckle", mat_buckle, "Hips", (0, -0.145, 0.95), (1.1, 0.35, 0.85))

add_part(lambda location: bpy.ops.mesh.primitive_cube_add(size=1.0, location=location),
         "CoatTail_L", mat_jacket, "Thigh_L", (0.11, 0.09, 0.76), (0.14, 0.03, 0.34), (0.12, 0, 0))
add_part(lambda location: bpy.ops.mesh.primitive_cube_add(size=1.0, location=location),
         "CoatTail_R", mat_jacket, "Thigh_R", (-0.11, 0.09, 0.76), (0.14, 0.03, 0.34), (0.12, 0, 0))

# Head & Hair
add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.055, depth=0.13, location=location),
         "Neck", mat_skin, "Neck", (0, 0, 1.49))
add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.115, location=location),
         "HeadMesh", mat_skin, "Head", (0, -0.01, 1.62), (0.90, 0.96, 1.08))
add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.018, location=location),
         "Eye_L", mat_eyes, "Head", (0.042, -0.105, 1.63), (1.1, 0.5, 0.8))
add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.018, location=location),
         "Eye_R", mat_eyes, "Head", (-0.042, -0.105, 1.63), (1.1, 0.5, 0.8))
add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.125, location=location),
         "HairCap", mat_hair, "Head", (0, 0.01, 1.66), (0.98, 1.04, 1.02))
for idx, (hx, hy, hz, rx, ry, rz, sz) in enumerate([
    (0.0, -0.10, 1.72, -0.7, 0.0, 0.0, 0.09),
    (0.07, -0.07, 1.73, -0.5, 0.4, 0.2, 0.085),
    (-0.07, -0.07, 1.73, -0.5, -0.4, -0.2, 0.085),
    (0.09, 0.05, 1.72, 0.4, 0.6, 0.0, 0.10),
    (-0.09, 0.05, 1.72, 0.4, -0.6, 0.0, 0.10),
    (0.0, 0.09, 1.71, 0.7, 0.0, 0.0, 0.11),
    (0.0, 0.04, 1.78, 0.15, 0.0, 0.0, 0.11),
]):
    add_part(lambda location, sz=sz: bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=0.048, depth=sz*1.6, location=location),
             f"HairSpike_{idx}", mat_hair, "Head", (hx, hy, hz), (1, 1, 1), (rx, ry, rz))

# Arms & Hands (with smooth shoulder & elbow spheres)
for side, sgn in [("L", 1), ("R", -1)]:
    add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.065, location=location),
             f"Shoulder_{side}", mat_jacket, "Chest", (0.19*sgn, 0, 1.37))
    add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.056, depth=0.30, location=location),
             f"UpperArm_{side}", mat_jacket, f"UpperArm_{side}", (0.28*sgn, -0.01, 1.28), (1,1,1), (0, -0.68*sgn, 0))
    add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.052, location=location),
             f"Elbow_{side}", mat_jacket, f"Forearm_{side}", (0.38*sgn, -0.02, 1.19))
    add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.048, depth=0.28, location=location),
             f"Forearm_{side}", mat_jacket, f"Forearm_{side}", (0.45*sgn, -0.04, 1.09), (1,1,1), (0.22, -0.55*sgn, 0))
    add_part(lambda location: bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.044, location=location),
             f"Hand_{side}", mat_skin, f"Hand_{side}", (0.51*sgn, -0.08, 0.98), (0.85, 0.95, 1.10))

# Legs & Boots
for side, sgn in [("L", 1), ("R", -1)]:
    add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.078, depth=0.42, location=location),
             f"Thigh_{side}", mat_pants, f"Thigh_{side}", (0.105*sgn, 0, 0.71))
    add_part(lambda location: bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.066, depth=0.40, location=location),
             f"Shin_{side}", mat_pants, f"Shin_{side}", (0.11*sgn, 0.01, 0.30))
    add_part(lambda location: bpy.ops.mesh.primitive_cube_add(size=1.0, location=location),
             f"Boot_{side}", mat_belt, f"Foot_{side}", (0.11*sgn, -0.05, 0.06), (0.11, 0.23, 0.11))

# ---------------------------------------------------------------------------
# 100% COLLINEAR AXIOM RUNE SWORD ALIGNED TO HAND_R & SWORD BONE!
# Every part built along local +Y then aligned via sword_dir.to_track_quat('Y','Z')
# ---------------------------------------------------------------------------
sword_rot = sword_dir.to_track_quat('Y', 'Z').to_euler()
def add_sword_seg(name, mat, offset_along, sx, sy, sz, is_tip=False):
    pos = hand_r_pos + sword_dir * offset_along
    if is_tip:
        add_part(lambda location: bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.048, depth=sy, location=location),
                 name, mat, "Sword", pos, (0.32, 1.0, 1.0), (sword_rot.x - math.pi/2, sword_rot.y, sword_rot.z))
    else:
        add_part(lambda location: bpy.ops.mesh.primitive_cube_add(size=1.0, location=location),
                 name, mat, "Sword", pos, (sx, sy, sz), sword_rot)

add_sword_seg("SwordPommel",   mat_buckle, -0.10, 0.042, 0.04, 0.042)
add_sword_seg("SwordGrip",     mat_belt,    0.00, 0.028, 0.20, 0.032)
add_sword_seg("SwordGuard",    mat_buckle,  0.11, 0.14,  0.032, 0.052)
add_sword_seg("SwordBlade",    mat_blade,   0.51, 0.016, 0.78,  0.068)
add_sword_seg("SwordRuneCore", mat_rune,    0.49, 0.021, 0.64,  0.020)
# Flush diamond blade tip collinear with SwordBlade
tip_pos = hand_r_pos + sword_dir * 0.94
tip_rot = sword_dir.to_track_quat('Z', 'X').to_euler()
add_part(lambda location: bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.048, depth=0.12, location=location),
         "SwordTip", mat_blade, "Sword", tip_pos, (0.26, 1.0, 1.0), (tip_rot.x, tip_rot.y, tip_rot.z + math.pi/4))

# Join mesh
bpy.ops.object.select_all(action='DESELECT')
for p in parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
hero_mesh = bpy.context.active_object
hero_mesh.name = "Protagonist"
hero_mesh.parent = arm_obj
hero_mesh.modifiers.new("Armature", type='ARMATURE').object = arm_obj

# ---------------------------------------------------------------------------
# ANIMATIONS (Clean natural sword grip angles)
# ---------------------------------------------------------------------------
bpy.context.scene.render.fps = 30
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='POSE')
for pb in arm_obj.pose.bones:
    pb.rotation_mode = 'XYZ'

all_bones = [b.name for b in arm_obj.pose.bones]

def reset_pose():
    for pb in arm_obj.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)

def pset(name, rot=(0,0,0), loc=(0,0,0)):
    pb = arm_obj.pose.bones[name]
    pb.rotation_euler = Euler(rot, 'XYZ')
    pb.location = Vector(loc)

def build_clip(name, frame_end, eval_fn):
    reset_pose()
    act = bpy.data.actions.new(name=name)
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act
    for f in range(1, frame_end + 1, 2):
        u = (f - 1) / max(1, frame_end - 1)
        eval_fn(u)
        for bn in all_bones:
            pb = arm_obj.pose.bones[bn]
            pb.keyframe_insert("location", frame=f)
            pb.keyframe_insert("rotation_euler", frame=f)
    if (frame_end - 1) % 2 != 0:
        eval_fn(1.0)
        for bn in all_bones:
            pb = arm_obj.pose.bones[bn]
            pb.keyframe_insert("location", frame=frame_end)
            pb.keyframe_insert("rotation_euler", frame=frame_end)
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, act)
    strip.action_frame_start = 1
    strip.action_frame_end = frame_end
    arm_obj.animation_data.action = None

def env(u, t0, t1, t2, t3):
    if u <= t0 or u >= t3: return 0.0
    if u < t1:
        s = (u - t0)/(t1 - t0); return s*s*(3-2*s)
    if u <= t2: return 1.0
    s = 1.0 - (u - t2)/(t3 - t2); return s*s*(3-2*s)

def clip_idle(u):
    w = 2 * math.pi * u
    pset("Hips", loc=(0, 0, 0.015 * math.sin(w)), rot=(0.03, 0, 0.04 * math.sin(w)))
    pset("Chest", rot=(0.04 * math.sin(w), 0, -0.04 * math.sin(w)))
    pset("Head", rot=(-0.03 * math.sin(w), 0, 0.06 * math.sin(w * 0.5)))
    pset("UpperArm_R", rot=(0.04, 0.06, -0.08))
    pset("Forearm_R", rot=(0.12, 0, 0.06))
    pset("Sword", rot=(0.0, 0.0, 0.0))
    pset("UpperArm_L", rot=(0.08 * math.sin(w), -0.1, 0.12))
    pset("Forearm_L", rot=(0.25, 0, -0.1))

def clip_walk(u):
    w = 2 * math.pi * u
    s = math.sin(w)
    pset("Hips", loc=(0, 0, abs(math.cos(w)) * 0.035), rot=(0.04, 0, 0.08 * s))
    pset("Chest", rot=(0.05, 0, -0.10 * s))
    pset("Thigh_L", rot=(-0.48 * s, 0, 0))
    pset("Shin_L",  rot=(max(0, 0.55 * math.cos(w)), 0, 0))
    pset("Thigh_R", rot=(0.48 * s, 0, 0))
    pset("Shin_R",  rot=(max(0, -0.55 * math.cos(w)), 0, 0))
    pset("UpperArm_L", rot=(0.42 * s, 0, 0.08))
    pset("Forearm_L",  rot=(0.35, 0, 0))
    pset("UpperArm_R", rot=(-0.28 * s + 0.06, 0.08, -0.10))
    pset("Forearm_R",  rot=(0.24, 0, 0))
    pset("Sword",      rot=(-0.25, 0, -0.08))

def clip_run(u):
    w = 2 * math.pi * u
    s = math.sin(w)
    pset("Hips", loc=(0, 0, abs(math.cos(w)) * 0.06 - 0.04), rot=(0.16, 0, 0.12 * s))
    pset("Chest", rot=(0.18, 0, -0.14 * s))
    pset("Head", rot=(-0.16, 0, 0))
    pset("Thigh_L", rot=(-0.82 * s, 0, 0))
    pset("Shin_L",  rot=(max(0, 0.95 * math.cos(w) + 0.15), 0, 0))
    pset("Thigh_R", rot=(0.82 * s, 0, 0))
    pset("Shin_R",  rot=(max(0, -0.95 * math.cos(w) + 0.15), 0, 0))
    pset("UpperArm_L", rot=(0.75 * s, 0, 0.12))
    pset("Forearm_L",  rot=(0.70, 0, 0))
    pset("UpperArm_R", rot=(-0.38 * s - 0.15, 0.12, -0.18))
    pset("Forearm_R",  rot=(0.28, 0, 0))
    pset("Sword",      rot=(-0.35, 0, -0.15))

def clip_jump(u):
    a = math.sin(u * math.pi)
    pset("Hips", loc=(0, 0, 0.06 * a), rot=(-0.10 * a, 0, 0))
    pset("Chest", rot=(0.12 * a, 0, 0))
    pset("Thigh_L", rot=(-0.65 * a, 0, 0))
    pset("Shin_L", rot=(0.85 * a, 0, 0))
    pset("Thigh_R", rot=(-0.35 * a, 0, 0))
    pset("Shin_R", rot=(0.55 * a, 0, 0))
    pset("UpperArm_L", rot=(0.45 * a, 0, 0.45 * a))
    pset("UpperArm_R", rot=(0.45 * a, 0, -0.45 * a))

def clip_slash1(u):
    wind = env(u, 0.0, 0.25, 0.30, 0.45)
    swing = env(u, 0.28, 0.52, 0.65, 0.95)
    pset("Hips", loc=(0, -0.10 * swing, -0.04 * swing), rot=(0.15 * swing, 0, -0.55 * wind + 0.75 * swing))
    pset("Chest", rot=(0.20 * swing, 0, -0.45 * wind + 0.65 * swing))
    pset("UpperArm_R", rot=(1.05 * wind - 0.35 * swing, 0.45 * wind - 0.35 * swing, -0.7 * wind + 0.65 * swing))
    pset("Forearm_R", rot=(0.45 * wind + 0.15 * swing, 0, 0.35 * swing))
    pset("Sword", rot=(0.15 * swing, 0, 0.20 * swing))
    pset("UpperArm_L", rot=(-0.3 * swing, 0, 0.45 * swing))
    pset("Thigh_R", rot=(-0.35 * swing, 0, 0))
    pset("Thigh_L", rot=(0.30 * swing, 0, 0))

def clip_slash2(u):
    wind = env(u, 0.0, 0.22, 0.28, 0.42)
    spin = math.sin(min(1.0, max(0.0, (u - 0.20)/0.55)) * math.pi)
    pset("Hips", loc=(0, -0.12 * spin, -0.03 * spin), rot=(0.12 * spin, 0, 0.5 * wind - 1.1 * spin))
    pset("Chest", rot=(0.16 * spin, 0, 0.4 * wind - 0.95 * spin))
    pset("UpperArm_R", rot=(0.80 * spin, -0.6 * wind + 0.8 * spin, -0.6 * spin))
    pset("Forearm_R", rot=(0.30 * spin, 0, -0.35 * spin))
    pset("Sword", rot=(0.10 * spin, 0.25 * spin, 0))
    pset("UpperArm_L", rot=(0.4 * spin, 0, 0.5 * spin))

def clip_magic(u):
    cast = env(u, 0.0, 0.30, 0.65, 0.95)
    pset("Hips", loc=(0, 0, 0.04 * cast), rot=(-0.08 * cast, 0, 0.25 * cast))
    pset("Chest", rot=(-0.12 * cast, 0, 0.35 * cast))
    pset("UpperArm_L", rot=(1.35 * cast, 0, 0.15 * cast))
    pset("Forearm_L", rot=(0.18 * cast, 0, 0))
    pset("UpperArm_R", rot=(-0.25 * cast, 0.2, -0.35 * cast))

def clip_guard(u):
    g = env(u, 0.0, 0.20, 0.80, 0.98)
    pset("Hips", loc=(0, 0.04 * g, -0.05 * g), rot=(0.10 * g, 0, -0.25 * g))
    pset("Chest", rot=(0.12 * g, 0, -0.25 * g))
    pset("UpperArm_R", rot=(0.85 * g, 0.35 * g, 0.45 * g))
    pset("Forearm_R", rot=(0.75 * g, 0, 0.55 * g))
    pset("Sword", rot=(0.15 * g, 0.75 * g, 0.35 * g))
    pset("UpperArm_L", rot=(0.75 * g, 0, -0.25 * g))

def clip_hit(u):
    h = math.sin(u * math.pi)
    pset("Hips", loc=(0, 0.08 * h, -0.04 * h), rot=(-0.28 * h, 0, 0.2 * h))
    pset("Chest", rot=(-0.32 * h, 0, 0))
    pset("Head", rot=(-0.35 * h, 0, 0))
    pset("UpperArm_L", rot=(-0.3 * h, 0, 0.5 * h))
    pset("UpperArm_R", rot=(-0.3 * h, 0, -0.5 * h))

build_clip("Idle", 60, clip_idle)
build_clip("Walk", 30, clip_walk)
build_clip("Run", 22, clip_run)
build_clip("Jump", 26, clip_jump)
build_clip("Attack_Slash1", 24, clip_slash1)
build_clip("Attack_Slash2", 26, clip_slash2)
build_clip("Magic_Cast", 30, clip_magic)
build_clip("Guard_Block", 24, clip_guard)
build_clip("Hit_Recoil", 18, clip_hit)

reset_pose()
bpy.ops.object.mode_set(mode='OBJECT')
arm_obj.animation_data.action = None
arm_obj.animation_data.use_nla = True

# Quick Blender render check of Idle pose + sword alignment!
scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.render.resolution_x = 600
scene.render.resolution_y = 600
cam_d = bpy.data.cameras.new("Cam")
cam_o = bpy.data.objects.new("Cam", cam_d)
bpy.context.collection.objects.link(cam_o)
scene.camera = cam_o
arm_obj.animation_data.use_nla = False
arm_obj.animation_data.action = bpy.data.actions["Idle"]
scene.frame_set(15)
bpy.context.view_layer.update()
cam_o.location = (-1.6, -1.8, 1.35)
cam_o.rotation_euler = (Vector((-0.2, -0.2, 1.0)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = PREVIEW_PNG
bpy.ops.render.render(write_still=True)
arm_obj.animation_data.action = None
arm_obj.animation_data.use_nla = True
bpy.data.objects.remove(cam_o, do_unlink=True)

bpy.ops.object.select_all(action='DESELECT')
arm_obj.select_set(True)
hero_mesh.select_set(True)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    use_selection=True,
    export_animations=True,
    export_animation_mode='NLA_TRACKS',
    export_nla_strips_merged_animation_name='',
    export_skins=True,
    export_def_bones=False,
)
print("Exported aligned protagonist.glb! Size KB:", round(os.path.getsize(OUT_GLB) / 1024, 1))
