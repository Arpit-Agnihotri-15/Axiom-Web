import bpy
import os
import math
import numpy as np
from mathutils import Vector, Euler

FBX_IN = r"C:\Users\arpit\.gemini\antigravity\brain\37e71b01-2aa0-4283-ae0d-9e9241b0c064\.user_uploaded\media_1795938499145_5dcea280.fbx"
OUT_GLB = r"C:\ARPIT\B Tech\Hackathon\DVLopers\Axiom-Web\public\assets\characters\ryu_dragon.glb"
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX_IN)

mesh_obj = None
for o in list(bpy.data.objects):
    if o.type == 'MESH' and mesh_obj is None:
        mesh_obj = o
    else:
        bpy.data.objects.remove(o, do_unlink=True)

mesh_obj.name = "RyuDragon"
mesh = mesh_obj.data
n_verts = len(mesh.vertices)

for mat in mesh.materials:
    if mat and mat.use_nodes and mat.node_tree:
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = (0.12, 0.13, 0.16, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.40
            bsdf.inputs["Metallic"].default_value = 0.25

coords = np.empty((n_verts, 3), dtype=np.float64)
normals = np.empty((n_verts, 3), dtype=np.float64)
mesh.vertices.foreach_get("co", coords.ravel())
mesh.vertices.foreach_get("normal", normals.ravel())

cranium = np.array([-0.28, -0.10, 0.75])
snout = np.array([-0.416, -0.270, 0.698])
h_fwd = snout - cranium; h_fwd /= np.linalg.norm(h_fwd)
h_right = np.cross(h_fwd, np.array([0.0, 0.0, 1.0])); h_right /= np.linalg.norm(h_right)
h_up = np.cross(h_right, h_fwd); h_up /= np.linalg.norm(h_up)

# Shape Keys
mesh_obj.shape_key_add(name="Basis", from_mix=False)
head_pt = np.array([-0.33, -0.17, 0.73])
d_head = np.linalg.norm(coords - head_pt, axis=1)
not_head = np.clip((d_head - 0.18) / 0.14, 0.0, 1.0)

sk_breath = mesh_obj.shape_key_add(name="Breath_Expand", from_mix=False)
z_bell = np.exp(-((coords[:, 2] - 0.36) / 0.24) ** 2)
sk_breath.data.foreach_set("co", (coords + normals * (0.015 * z_bell * not_head)[:, None]).ravel().astype(np.float32))

sk_flare = mesh_obj.shape_key_add(name="Power_Flare", from_mix=False)
radial_out = coords - np.array([0.0, 0.0, 0.35])
radial_dir = radial_out / (np.linalg.norm(radial_out, axis=1, keepdims=True) + 1e-6)
sk_flare.data.foreach_set("co", (coords + normals * (0.018 * not_head + 0.005)[:, None] + radial_dir * (0.032 * not_head)[:, None]).ravel().astype(np.float32))

# Armature
arm_data = bpy.data.armatures.new("DragonArmature")
arm_obj = bpy.data.objects.new("DragonRig", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')

def add_bone(name, head, tail, parent=None, align_z=None):
    b = arm_data.edit_bones.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if align_z is not None:
        b.align_roll(Vector(align_z))
    if parent:
        b.parent = parent
    return b

b_root = add_bone("Root", (0.0, 0.0, 0.38), (0.0, 0.0, 0.52), align_z=(0, -1, 0))
b_core = add_bone("BodyCore", (0.0, 0.0, 0.25), (0.0, 0.0, 0.38), b_root, align_z=(0, -1, 0))
add_bone("Coil_UpperBack", (-0.06, 0.35, 0.50), (-0.22, 0.36, 0.49), b_core, align_z=(0, 0, 1))
add_bone("Coil_Left", (-0.43, -0.17, 0.28), (-0.33, -0.04, 0.42), b_core, align_z=(0, 0, 1))
add_bone("Coil_FrontBottom", (0.06, -0.35, 0.14), (0.25, -0.32, 0.05), b_core, align_z=(0, 0, 1))
b_coil_r = add_bone("Coil_Right", (0.43, 0.04, 0.18), (0.38, 0.20, 0.39), b_core, align_z=(0, 0, 1))

b_chest = add_bone("Chest", (0.14, -0.03, 0.34), (0.24, 0.06, 0.50), b_core, align_z=(0, -1, 0))
b_neck1 = add_bone("Neck_01", (0.24, 0.06, 0.50), (0.23, 0.14, 0.70), b_chest, align_z=(0, -1, 0))
b_neck2 = add_bone("Neck_02", (0.23, 0.14, 0.70), (0.07, 0.16, 0.87), b_neck1, align_z=(0, 0, 1))
b_neck3 = add_bone("Neck_03", (0.07, 0.16, 0.87), (-0.13, 0.14, 0.87), b_neck2, align_z=(0, 0, 1))
b_neck4 = add_bone("Neck_04", (-0.13, 0.14, 0.87), (-0.23, -0.02, 0.79), b_neck3, align_z=h_up)

b_head = add_bone("Head", (-0.23, -0.02, 0.79), (-0.23 + h_fwd[0]*0.22, -0.02 + h_fwd[1]*0.22, 0.79 + h_fwd[2]*0.22), b_neck4, align_z=h_up)
jaw_orig = np.array([-0.305, -0.130, 0.710])
add_bone("Jaw", jaw_orig, jaw_orig + h_fwd * 0.13, b_head, align_z=h_up)

b_tail1 = add_bone("Tail_01", (0.38, 0.21, 0.42), (0.38, 0.26, 0.49), b_coil_r, align_z=(0, -1, 0))
b_tail2 = add_bone("Tail_02", (0.38, 0.26, 0.49), (0.37, 0.28, 0.57), b_tail1, align_z=(0, -1, 0))
add_bone("Tail_03", (0.37, 0.28, 0.57), (0.37, 0.29, 0.67), b_tail2, align_z=(0, -1, 0))

add_bone("EyeSocket_L", (-0.275, -0.189, 0.770), (-0.275 + h_fwd[0]*0.04, -0.189 + h_fwd[1]*0.04, 0.770 + h_fwd[2]*0.04), b_head, align_z=h_up)
add_bone("EyeSocket_R", (-0.369, -0.113, 0.776), (-0.369 + h_fwd[0]*0.04, -0.113 + h_fwd[1]*0.04, 0.776 + h_fwd[2]*0.04), b_head, align_z=h_up)
add_bone("MouthSocket", (-0.352, -0.185, 0.692), (-0.352 + h_fwd[0]*0.08, -0.185 + h_fwd[1]*0.08, 0.692 + h_fwd[2]*0.08), b_head, align_z=h_up)

deform_bones = [
    "BodyCore", "Coil_UpperBack", "Coil_Left", "Coil_FrontBottom", "Coil_Right",
    "Chest", "Neck_01", "Neck_02", "Neck_03", "Neck_04", "Head", "Jaw",
    "Tail_01", "Tail_02", "Tail_03"
]
bone_segs = {bn: (np.array(arm_data.edit_bones[bn].head), np.array(arm_data.edit_bones[bn].tail)) for bn in deform_bones}
bpy.ops.object.mode_set(mode='OBJECT')

mesh_obj.parent = arm_obj
mod = mesh_obj.modifiers.new("Armature", type='ARMATURE')
mod.object = arm_obj
vgroups = {bn: mesh_obj.vertex_groups.new(name=bn) for bn in deform_bones}

def dist_to_seg(pts, a, b):
    ab = b - a
    ab2 = np.dot(ab, ab)
    if ab2 < 1e-10:
        return np.linalg.norm(pts - a, axis=1)
    t = np.clip(((pts - a) @ ab) / ab2, 0.0, 1.0)
    proj = a + t[:, None] * ab[None, :]
    return np.linalg.norm(pts - proj, axis=1)

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

weights = np.zeros((n_verts, len(deform_bones)), dtype=np.float64)
b_idx = {name: i for i, name in enumerate(deform_bones)}

h_rel = coords - cranium
pf = h_rel @ h_fwd
pr = h_rel @ h_right
pu = h_rel @ h_up

d_head_seg = dist_to_seg(coords, *bone_segs["Head"])
head_env = smoothstep(0.19, 0.11, d_head_seg) * smoothstep(0.55, 0.66, coords[:, 2]) * smoothstep(-0.08, -0.01, pf)

mouth_line = -0.024 - 0.12 * np.maximum(0.0, pf - 0.02)
jaw_vert = smoothstep(mouth_line + 0.008, mouth_line - 0.018, pu)
jaw_fwd = smoothstep(0.025, 0.065, pf) * smoothstep(0.175, 0.115, pf)
jaw_lat = smoothstep(0.044, 0.026, np.abs(pr))
jaw_frac = np.clip(jaw_vert * jaw_fwd * jaw_lat, 0.0, 1.0)

weights[:, b_idx["Head"]] += head_env * (1.0 - jaw_frac) * 5.0
weights[:, b_idx["Jaw"]]  += head_env * jaw_frac * 5.0

not_tail_mask = np.clip(smoothstep(0.46, 0.36, coords[:, 2]) + smoothstep(0.35, 0.25, coords[:, 0]), 0.0, 1.0)
neck_zone = smoothstep(0.40, 0.54, coords[:, 2]) * not_tail_mask
for name, sigma, gain in [("Chest", 0.16, 2.0), ("Neck_01", 0.135, 3.0), ("Neck_02", 0.135, 3.5), ("Neck_03", 0.135, 3.5), ("Neck_04", 0.130, 3.5)]:
    d = dist_to_seg(coords, *bone_segs[name])
    zone = 1.0 if name == "Chest" else neck_zone
    weights[:, b_idx[name]] += np.exp(-(d / sigma) ** 2) * zone * gain * (1.0 - head_env * 0.85)

tail_zone = smoothstep(0.27, 0.34, coords[:, 0]) * smoothstep(0.12, 0.20, coords[:, 1]) * smoothstep(0.38, 0.46, coords[:, 2])
for name, sigma in [("Tail_01", 0.08), ("Tail_02", 0.08), ("Tail_03", 0.09)]:
    d = dist_to_seg(coords, *bone_segs[name])
    weights[:, b_idx[name]] += np.exp(-(d / sigma) ** 2) * tail_zone * 4.0

for name, sigma, gain in [
    ("BodyCore", 0.26, 0.7),
    ("Coil_UpperBack", 0.18, 1.2),
    ("Coil_Left", 0.18, 1.2),
    ("Coil_FrontBottom", 0.18, 1.2),
    ("Coil_Right", 0.18, 1.2),
]:
    d = dist_to_seg(coords, *bone_segs[name])
    weights[:, b_idx[name]] += np.exp(-(d / sigma) ** 2) * gain * (1.0 - head_env)

row_sums = weights.sum(axis=1)
weights[row_sums < 1e-6, b_idx["BodyCore"]] = 1.0
weights /= weights.sum(axis=1, keepdims=True)

for vi in range(n_verts):
    row = weights[vi]
    top4 = np.argpartition(row, -4)[-4:]
    s = row[top4].sum()
    if s <= 1e-8:
        vgroups["BodyCore"].add([vi], 1.0, 'REPLACE')
        continue
    for bi in top4:
        w = float(row[bi] / s)
        if w > 0.005:
            vgroups[deform_bones[bi]].add([vi], w, 'REPLACE')

bpy.context.scene.render.fps = 30
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='POSE')
for pb in arm_obj.pose.bones:
    pb.rotation_mode = 'XYZ'

def reset_pose():
    for pb in arm_obj.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
    if mesh.shape_keys:
        for kb in mesh.shape_keys.key_blocks:
            kb.value = 0.0

def key_all_bones(frame):
    for bname in deform_bones + ["Root"]:
        pb = arm_obj.pose.bones[bname]
        pb.keyframe_insert(data_path="location", frame=frame)
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        pb.keyframe_insert(data_path="scale", frame=frame)

def key_shapes(frame, breath=0.0, flare=0.0):
    kb_b = mesh.shape_keys.key_blocks["Breath_Expand"]
    kb_f = mesh.shape_keys.key_blocks["Power_Flare"]
    kb_b.value = breath
    kb_f.value = flare
    kb_b.keyframe_insert(data_path="value", frame=frame)
    kb_f.keyframe_insert(data_path="value", frame=frame)

def make_action_and_nla(name, frame_end, eval_fn):
    reset_pose()
    act = bpy.data.actions.new(name=name)
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act
    sk_act = bpy.data.actions.new(name=f"{name}_Shapes")
    mesh.shape_keys.animation_data_create()
    mesh.shape_keys.animation_data.action = sk_act

    step = 3
    for f in range(1, frame_end + 1, step):
        u = (f - 1) / max(1, frame_end - 1)
        eval_fn(u)
        key_all_bones(f)
    if (frame_end - 1) % step != 0:
        eval_fn(1.0)
        key_all_bones(frame_end)

    for f in range(1, frame_end + 1, step):
        u = (f - 1) / max(1, frame_end - 1)
        b_val, f_val = eval_fn(u, shapes_only=True)
        key_shapes(f, b_val, f_val)
    if (frame_end - 1) % step != 0:
        b_val, f_val = eval_fn(1.0, shapes_only=True)
        key_shapes(frame_end, b_val, f_val)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, act)
    strip.action_frame_start = 1
    strip.action_frame_end = frame_end
    arm_obj.animation_data.action = None

    sk_track = mesh.shape_keys.animation_data.nla_tracks.new()
    sk_track.name = name
    sk_strip = sk_track.strips.new(name, 1, sk_act)
    sk_strip.action_frame_start = 1
    sk_strip.action_frame_end = frame_end
    mesh.shape_keys.animation_data.action = None

def pose_set(bname, loc=(0,0,0), rot=(0,0,0), scale=(1,1,1)):
    pb = arm_obj.pose.bones[bname]
    pb.location = Vector(loc)
    pb.rotation_euler = Euler(rot, 'XYZ')
    pb.scale = Vector(scale)

def env(u, t0, t1, t2, t3):
    if u <= t0 or u >= t3: return 0.0
    if u < t1:
        s = (u - t0) / (t1 - t0)
        return s * s * (3 - 2 * s)
    if u <= t2: return 1.0
    s = 1.0 - (u - t2) / (t3 - t2)
    return s * s * (3 - 2 * s)

def anim_idle(u, shapes_only=False):
    w1 = 2 * math.pi * u
    w2 = 4 * math.pi * u
    breath = 0.5 - 0.5 * math.cos(w1)
    if shapes_only:
        return (breath * 0.95, 0.06 * (0.5 + 0.5 * math.sin(w1)))
    pose_set("Root", loc=(0.025 * math.sin(w1), 0.020 * math.cos(w1), 0.045 * math.sin(w1)),
             rot=(0.03 * math.sin(w1), 0.04 * math.cos(w1), 0.14 * math.sin(w1)))
    pose_set("BodyCore", rot=(0.02 * math.sin(w1), 0.03 * math.sin(w1 + 0.5), 0.04 * math.cos(w1)),
             scale=(1.0 + 0.015 * breath, 1.0 + 0.015 * breath, 1.0 + 0.01 * breath))
    pose_set("Coil_UpperBack", rot=(0.05 * math.sin(w1 - 0.4), 0.04 * math.cos(w1), 0.04 * math.sin(w2)))
    pose_set("Coil_Left",      rot=(0.04 * math.sin(w1 - 1.0), 0.05 * math.sin(w2 - 0.5), 0.05 * math.cos(w1)))
    pose_set("Coil_FrontBottom", rot=(0.05 * math.cos(w1 - 1.5), 0.04 * math.sin(w1), 0.04 * math.sin(w2)))
    pose_set("Coil_Right",     rot=(0.04 * math.sin(w1 - 2.0), 0.05 * math.cos(w1 - 1.2), 0.05 * math.sin(w1)))
    pose_set("Chest",   rot=(0.05 * math.sin(w1), 0.04 * math.cos(w1), 0.05 * math.sin(w1)))
    pose_set("Neck_01", rot=(0.06 * math.sin(w1 - 0.3), 0.04 * math.sin(w2), 0.07 * math.sin(w1 - 0.4)))
    pose_set("Neck_02", rot=(0.07 * math.sin(w1 - 0.8), 0.04 * math.cos(w2), 0.08 * math.sin(w1 - 0.9)))
    pose_set("Neck_03", rot=(0.06 * math.sin(w1 - 1.3), 0.05 * math.sin(w1), 0.09 * math.cos(w1 - 0.4)))
    pose_set("Neck_04", rot=(0.07 * math.sin(w1 - 1.8), 0.06 * math.cos(w1), 0.10 * math.sin(w1 - 1.4)))
    pose_set("Head",    rot=(0.06 * math.sin(w1 - 0.4), 0.08 * math.sin(w1), 0.24 * math.sin(w1)))
    pose_set("Jaw",     rot=(-0.06 * breath - 0.02 * math.sin(w2), 0.0, 0.0))
    pose_set("Tail_01", rot=(0.14 * math.sin(w1 - 1.0), 0.12 * math.cos(w1), 0.15 * math.sin(w2)))
    pose_set("Tail_02", rot=(0.18 * math.sin(w1 - 1.6), 0.16 * math.cos(w1 - 0.5), 0.20 * math.sin(w2 - 0.6)))
    pose_set("Tail_03", rot=(0.24 * math.sin(w1 - 2.2), 0.22 * math.cos(w1 - 1.0), 0.26 * math.sin(w2 - 1.2)))

def anim_swirl(u, shapes_only=False):
    w1 = 2 * math.pi * u
    w2 = 4 * math.pi * u
    if shapes_only:
        return (0.4 + 0.4 * math.sin(w2), 0.25)
    radius = 0.14
    pose_set("Root", loc=(radius * math.cos(w1) - radius, radius * math.sin(w1), 0.08 * math.sin(w2)),
             rot=(0.14 * math.sin(w1), 0.16 * math.cos(w1), w1))
    pose_set("BodyCore", rot=(0.06 * math.sin(w2), 0.08 * math.cos(w2), 0.08 * math.sin(w1)))
    pose_set("Coil_UpperBack", rot=(0.08 * math.sin(w2), 0.06 * math.cos(w1), 0.06 * math.sin(w1)))
    pose_set("Coil_Left",      rot=(0.08 * math.cos(w2), 0.08 * math.sin(w1), 0.08 * math.cos(w1)))
    pose_set("Coil_FrontBottom", rot=(0.08 * math.sin(w2 + 1.0), 0.06 * math.cos(w2), 0.08 * math.sin(w1)))
    pose_set("Coil_Right",     rot=(0.08 * math.cos(w2 + 1.0), 0.08 * math.sin(w2), 0.08 * math.cos(w1)))
    pose_set("Chest",   rot=(0.09 * math.sin(w2), 0.06 * math.cos(w1), 0.09 * math.sin(w1)))
    pose_set("Neck_01", rot=(0.10 * math.sin(w2 - 0.4), 0.07 * math.sin(w1), 0.10 * math.cos(w1)))
    pose_set("Neck_02", rot=(0.11 * math.sin(w2 - 0.8), 0.08 * math.cos(w1), 0.11 * math.sin(w1)))
    pose_set("Neck_03", rot=(0.10 * math.sin(w2 - 1.2), 0.08 * math.sin(w1), 0.10 * math.cos(w1)))
    pose_set("Neck_04", rot=(0.09 * math.sin(w2 - 1.6), 0.08 * math.cos(w1), 0.11 * math.sin(w1)))
    pose_set("Head",    rot=(0.10 + 0.08 * math.sin(w2), 0.08 * math.sin(w1), 0.18 * math.cos(w1)))
    pose_set("Jaw",     rot=(-0.14 - 0.05 * math.sin(w2), 0.0, 0.0))
    pose_set("Tail_01", rot=(0.22 * math.sin(w2 - 1.0), 0.18 * math.cos(w1), 0.20 * math.sin(w1)))
    pose_set("Tail_02", rot=(0.28 * math.sin(w2 - 1.6), 0.24 * math.cos(w1 - 0.5), 0.26 * math.sin(w1)))
    pose_set("Tail_03", rot=(0.35 * math.sin(w2 - 2.2), 0.30 * math.cos(w1 - 1.0), 0.32 * math.sin(w1)))

def anim_roar(u, shapes_only=False):
    crouch = env(u, 0.0, 0.15, 0.20, 0.32)
    roar = env(u, 0.22, 0.36, 0.72, 0.96)
    shake = math.sin(u * 48.0 * math.pi) * roar * 0.05
    if shapes_only:
        return (min(1.0, crouch * 0.9 + roar * 1.0), roar * 0.85)
    pose_set("Root", loc=(0.0, 0.0, -0.05 * crouch + 0.08 * roar), rot=(0.0, 0.0, 0.08 * roar))
    pose_set("BodyCore", rot=(0.10 * crouch - 0.08 * roar, 0.0, shake * 0.5),
             scale=(1.0 + 0.04 * roar, 1.0 + 0.04 * roar, 1.0 + 0.03 * roar))
    pose_set("Coil_Left", rot=(0.07 * roar, -0.07 * roar, 0.05 * roar))
    pose_set("Coil_Right", rot=(-0.07 * roar, 0.07 * roar, -0.05 * roar))
    pose_set("Chest",   rot=(0.14 * crouch - 0.18 * roar, 0.0, shake))
    pose_set("Neck_01", rot=(0.12 * crouch - 0.15 * roar, shake, 0.0))
    pose_set("Neck_02", rot=(0.10 * crouch - 0.14 * roar, -shake, 0.0))
    pose_set("Neck_03", rot=(0.10 * crouch - 0.12 * roar, shake, 0.0))
    pose_set("Neck_04", rot=(0.08 * crouch - 0.10 * roar, 0.0, 0.0))
    pose_set("Head",    rot=(-0.16 * crouch + 0.32 * roar + shake, shake * 0.8, 0.10 * math.sin(u * 6 * math.pi) * roar))
    pose_set("Jaw",     rot=(-0.34 * roar - 0.04 * abs(math.sin(u * 36 * math.pi)) * roar, 0.0, 0.0))
    pose_set("Tail_01", rot=(0.25 * roar, 0.2 * math.sin(u * 8 * math.pi) * roar, 0.0))
    pose_set("Tail_02", rot=(0.30 * roar, -0.25 * math.sin(u * 8 * math.pi) * roar, 0.0))
    pose_set("Tail_03", rot=(0.35 * roar, 0.3 * math.sin(u * 8 * math.pi) * roar, 0.0))

def anim_fire_breath(u, shapes_only=False):
    inhale = env(u, 0.0, 0.20, 0.26, 0.38)
    blast  = env(u, 0.26, 0.38, 0.78, 0.96)
    sweep  = math.sin((u - 0.35) * 3.0 * math.pi) * blast if u > 0.35 else 0.0
    if shapes_only:
        return (inhale * 1.0 + blast * 0.6, blast * 0.75)
    pose_set("Root", loc=(0.0, -0.06 * blast, 0.04 * inhale + 0.02 * blast), rot=(0.06 * blast, 0.0, 0.15 * sweep))
    pose_set("BodyCore", rot=(-0.10 * inhale + 0.10 * blast, 0.0, 0.12 * sweep))
    pose_set("Chest",   rot=(-0.15 * inhale + 0.14 * blast, 0.0, 0.14 * sweep))
    pose_set("Neck_01", rot=(-0.12 * inhale + 0.10 * blast, 0.04 * sweep, 0.10 * sweep))
    pose_set("Neck_02", rot=(-0.11 * inhale + 0.10 * blast, 0.0, 0.12 * sweep))
    pose_set("Neck_03", rot=(-0.10 * inhale + 0.09 * blast, 0.0, 0.14 * sweep))
    pose_set("Neck_04", rot=(-0.08 * inhale + 0.08 * blast, 0.0, 0.15 * sweep))
    pose_set("Head",    rot=(0.18 * inhale - 0.06 * blast, 0.06 * sweep, 0.28 * sweep))
    pose_set("Jaw",     rot=(-0.32 * blast - 0.03 * abs(math.sin(u * 40 * math.pi)) * blast, 0.0, 0.0))
    pose_set("Tail_01", rot=(0.2 * blast, 0.15 * sweep, 0.2 * math.sin(u * 10 * math.pi) * blast))
    pose_set("Tail_02", rot=(0.25 * blast, -0.2 * sweep, 0.25 * math.sin(u * 10 * math.pi) * blast))
    pose_set("Tail_03", rot=(0.30 * blast, 0.25 * sweep, 0.3 * math.sin(u * 10 * math.pi) * blast))

def anim_attack(u, shapes_only=False):
    windup = env(u, 0.0, 0.18, 0.24, 0.34)
    lunge  = env(u, 0.24, 0.36, 0.50, 0.65)
    whip   = env(u, 0.52, 0.68, 0.78, 0.96)
    spin_z = 2 * math.pi * env(u, 0.48, 0.88, 0.89, 1.0) if u > 0.48 else 0.0
    if shapes_only:
        return (windup * 0.8 + lunge * 0.7, lunge * 0.6 + whip * 0.8)
    pose_set("Root", loc=(0.12 * windup - 0.24 * lunge, 0.15 * windup - 0.28 * lunge, 0.05 * windup - 0.04 * lunge + 0.08 * whip),
             rot=(0.16 * lunge - 0.10 * windup, 0.12 * whip, spin_z))
    pose_set("BodyCore", rot=(-0.12 * windup + 0.18 * lunge, 0.12 * whip, 0.16 * whip))
    pose_set("Coil_Right", rot=(0.15 * whip, 0.20 * whip, 0.30 * whip))
    pose_set("Chest",   rot=(-0.18 * windup + 0.24 * lunge, 0.0, -0.18 * whip))
    pose_set("Neck_01", rot=(-0.14 * windup + 0.18 * lunge, 0.0, 0.14 * whip))
    pose_set("Neck_02", rot=(-0.12 * windup + 0.16 * lunge, 0.0, 0.16 * whip))
    pose_set("Neck_03", rot=(-0.10 * windup + 0.14 * lunge, 0.0, 0.18 * whip))
    pose_set("Neck_04", rot=(-0.09 * windup + 0.12 * lunge, 0.0, 0.14 * whip))
    pose_set("Head",    rot=(0.14 * windup - 0.10 * lunge, 0.08 * lunge, 0.15 * whip))
    bite_open = env(u, 0.20, 0.30, 0.34, 0.44)
    pose_set("Jaw", rot=(-0.34 * bite_open - 0.14 * whip, 0.0, 0.0))
    pose_set("Tail_01", rot=(0.25 * whip, 0.35 * whip, 0.35 * whip))
    pose_set("Tail_02", rot=(0.35 * whip, 0.45 * whip, 0.45 * whip))
    pose_set("Tail_03", rot=(0.45 * whip, 0.55 * whip, 0.55 * whip))

def anim_powerup(u, shapes_only=False):
    coil = env(u, 0.0, 0.22, 0.30, 0.45)
    spiral = env(u, 0.25, 0.45, 0.72, 0.96)
    expand = env(u, 0.48, 0.62, 0.86, 0.98)
    spin = 2 * math.pi * max(0.0, min(1.0, (u - 0.18) / 0.55))
    spin_smooth = spin - math.sin(spin) * 0.25
    if shapes_only:
        return (expand * 0.8, expand * 1.0)
    pose_set("Root", loc=(0.0, 0.0, -0.07 * coil + 0.18 * spiral),
             rot=(0.08 * coil - 0.10 * expand, 0.08 * math.sin(u * 4 * math.pi) * spiral, spin_smooth),
             scale=(1.0 - 0.07 * coil + 0.09 * expand, 1.0 - 0.07 * coil + 0.09 * expand, 1.0 - 0.05 * coil + 0.09 * expand))
    pose_set("BodyCore", rot=(0.14 * coil - 0.10 * expand, 0.0, 0.14 * spiral))
    pose_set("Coil_UpperBack", rot=(0.11 * coil - 0.12 * expand, 0.09 * expand, 0.0))
    pose_set("Coil_Left",      rot=(0.11 * coil - 0.12 * expand, -0.09 * expand, 0.0))
    pose_set("Coil_FrontBottom", rot=(0.11 * coil - 0.12 * expand, 0.09 * expand, 0.0))
    pose_set("Coil_Right",     rot=(0.11 * coil - 0.12 * expand, -0.09 * expand, 0.0))
    pose_set("Chest",   rot=(0.20 * coil - 0.22 * expand, 0.0, 0.0))
    pose_set("Neck_01", rot=(0.15 * coil - 0.17 * expand, 0.0, 0.0))
    pose_set("Neck_02", rot=(0.14 * coil - 0.15 * expand, 0.0, 0.0))
    pose_set("Neck_03", rot=(0.12 * coil - 0.13 * expand, 0.0, 0.0))
    pose_set("Neck_04", rot=(0.10 * coil - 0.11 * expand, 0.0, 0.0))
    pose_set("Head",    rot=(-0.18 * coil + 0.34 * expand, 0.04 * math.sin(u * 20 * math.pi) * expand, 0.0))
    pose_set("Jaw",     rot=(-0.34 * expand - 0.04 * abs(math.sin(u * 30 * math.pi)) * expand, 0.0, 0.0))
    pose_set("Tail_01", rot=(0.25 * expand, 0.20 * math.sin(u * 10 * math.pi) * spiral, 0.2 * expand))
    pose_set("Tail_02", rot=(0.30 * expand, -0.25 * math.sin(u * 10 * math.pi) * spiral, 0.25 * expand))
    pose_set("Tail_03", rot=(0.35 * expand, 0.30 * math.sin(u * 10 * math.pi) * spiral, 0.30 * expand))

def anim_ultimate(u, shapes_only=False):
    coil    = env(u, 0.0, 0.18, 0.24, 0.34)
    spiral  = env(u, 0.20, 0.34, 0.56, 0.68)
    expand  = env(u, 0.52, 0.62, 0.72, 0.96)
    unleash = env(u, 0.62, 0.70, 0.90, 0.98)
    spin_t = max(0.0, min(1.0, (u - 0.18) / 0.46))
    spin = 4 * math.pi * (spin_t * spin_t * (3 - 2 * spin_t))
    tremor = math.sin(u * 64.0 * math.pi) * unleash * 0.035
    if shapes_only:
        return (min(1.0, coil * 0.5 + unleash * 1.0), min(1.0, expand * 1.0 + unleash * 0.9))
    pose_set("Root", loc=(0.0, -0.10 * unleash, -0.09 * coil + 0.26 * spiral + 0.10 * expand),
             rot=(0.14 * coil - 0.16 * expand + 0.18 * unleash, tremor, spin),
             scale=(1.0 - 0.10 * coil + 0.12 * expand, 1.0 - 0.10 * coil + 0.12 * expand, 1.0 - 0.06 * coil + 0.12 * expand))
    pose_set("BodyCore", rot=(0.18 * coil - 0.14 * expand + 0.12 * unleash, tremor, 0.18 * spiral))
    pose_set("Coil_UpperBack", rot=(0.14 * coil - 0.16 * expand, 0.10 * expand, 0.0))
    pose_set("Coil_Left",      rot=(0.14 * coil - 0.16 * expand, -0.10 * expand, 0.0))
    pose_set("Coil_FrontBottom", rot=(0.14 * coil - 0.16 * expand, 0.10 * expand, 0.0))
    pose_set("Coil_Right",     rot=(0.14 * coil - 0.16 * expand, -0.10 * expand, 0.0))
    pose_set("Chest",   rot=(0.22 * coil - 0.24 * expand + 0.20 * unleash, tremor, 0.0))
    pose_set("Neck_01", rot=(0.16 * coil - 0.18 * expand + 0.15 * unleash, 0.0, 0.0))
    pose_set("Neck_02", rot=(0.15 * coil - 0.16 * expand + 0.14 * unleash, 0.0, 0.0))
    pose_set("Neck_03", rot=(0.13 * coil - 0.15 * expand + 0.12 * unleash, 0.0, 0.0))
    pose_set("Neck_04", rot=(0.12 * coil - 0.13 * expand + 0.10 * unleash, 0.0, 0.0))
    pose_set("Head",    rot=(-0.20 * coil + 0.30 * expand - 0.14 * unleash + tremor, tremor * 0.8, 0.0))
    pose_set("Jaw",     rot=(-0.36 * unleash - 0.12 * expand - abs(tremor), 0.0, 0.0))
    pose_set("Tail_01", rot=(0.30 * expand + 0.25 * unleash, 0.3 * math.sin(u * 14 * math.pi) * spiral, 0.0))
    pose_set("Tail_02", rot=(0.35 * expand + 0.30 * unleash, -0.35 * math.sin(u * 14 * math.pi) * spiral, 0.0))
    pose_set("Tail_03", rot=(0.45 * expand + 0.35 * unleash, 0.4 * math.sin(u * 14 * math.pi) * spiral, 0.0))

make_action_and_nla("01_Idle_Menace", 180, anim_idle)
make_action_and_nla("02_Aerial_Swirl", 180, anim_swirl)
make_action_and_nla("03_Roar_Fury", 105, anim_roar)
make_action_and_nla("04_Fire_Breath", 120, anim_fire_breath)
make_action_and_nla("05_Boss_Attack", 96, anim_attack)
make_action_and_nla("06_PowerUp_Transform", 150, anim_powerup)
make_action_and_nla("07_Ultimate_Cataclysm", 195, anim_ultimate)

reset_pose()
bpy.ops.object.mode_set(mode='OBJECT')
arm_obj.animation_data.action = None
arm_obj.animation_data.use_nla = True

bpy.ops.object.select_all(action='DESELECT')
arm_obj.select_set(True)
mesh_obj.select_set(True)
bpy.context.view_layer.objects.active = arm_obj

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    use_selection=True,
    export_animations=True,
    export_animation_mode='NLA_TRACKS',
    export_nla_strips_merged_animation_name='',
    export_morph=True,
    export_morph_normal=False,
    export_skins=True,
    export_def_bones=False,
    export_apply=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
print("Exported Draco ryu_dragon.glb! Size MB:", round(os.path.getsize(OUT_GLB) / (1024*1024), 2))
