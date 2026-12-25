import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

source, target = (Path(p) for p in sys.argv[sys.argv.index("--") + 1 :][:2])

CREATURES = {
    "dolphin": ("Dolphin.fbx", "Head", 0.2, 0.52, 0.016),
    "whale": ("Whale.fbx", "Head", 0.24, 0.42, 0.011),
    "shark": ("Shark.fbx", "Face", 0.12, 0.56, 0.013),
    "ray": ("Manta ray.fbx", "Head", 0.1, 0.6, 0.014),
    "reef": ("Fish1.fbx", "Face", 0.13, 0.58, 0.028),
    "tang": ("Fish2.fbx", "Face", 0.15, 0.6, 0.034),
    "clown": ("Fish3.fbx", "Face", 0.15, 0.6, 0.036),
}


def material(name, color, roughness):
    made = bpy.data.materials.new(name)
    shader = made.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    return made


def add_eyes(body, bone, along, height, size):
    points = [v.co for v in body.data.vertices]
    head = body.parent.data.bones[bone]
    ys = [p.y for p in points]
    low, high = min(ys), max(ys)
    length = high - low
    forward = 1 if head.head_local.y > (low + high) / 2 else -1
    y = high - along * length if forward > 0 else low + along * length
    slab = [p.z for p in points if abs(p.y - y) < length * 0.05 and abs(p.x) < length * 0.12]
    z = min(slab) + height * (max(slab) - min(slab))
    tree = BVHTree.FromPolygons(points, [p.vertices for p in body.data.polygons])
    slots = len(body.data.materials)
    body.data.materials.append(material("Eye", (0.02, 0.02, 0.05), 0.12))
    body.data.materials.append(material("Shine", (1, 1, 1), 0.2))
    group = body.vertex_groups[bone].index
    mesh = bmesh.new()
    mesh.from_mesh(body.data)
    weights = mesh.verts.layers.deform.verify()
    for side in (-1, 1):
        hit = tree.ray_cast(Vector((side * length, y, z)), Vector((-side, 0, 0)))[0]
        radius = size * length
        balls = [
            (hit - Vector((side * radius * 0.45, 0, 0)), radius, slots),
            (hit + Vector((side * radius * 0.38, forward * radius * 0.34, radius * 0.38)), radius * 0.27, slots + 1),
        ]
        for centre, r, slot in balls:
            ball = bmesh.ops.create_uvsphere(mesh, u_segments=12, v_segments=8, radius=r, matrix=Matrix.Translation(centre))
            for vertex in ball["verts"]:
                vertex[weights][group] = 1
                for face in vertex.link_faces:
                    face.material_index = slot
                    face.smooth = True
    mesh.to_mesh(body.data)
    mesh.free()
    return length, forward


for name, (file, bone, along, height, size) in CREATURES.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(source / file))
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    body = next(o for o in bpy.data.objects if o.type == "MESH")
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0001)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    round_off = body.modifiers.new("Round", "SUBSURF")
    round_off.levels = 2
    bpy.ops.object.modifier_move_to_index(modifier="Round", index=0)
    bpy.ops.object.modifier_apply(modifier="Round")
    for face in body.data.polygons:
        face.use_smooth = True
    for slot in body.material_slots:
        old = slot.material
        label = old.name
        color = old.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value[:3]
        old.name = f"{label}-old"
        slot.material = material(label, color, 0.5)
    length, forward = add_eyes(body, bone, along, height, size)
    body.name = f"{name}-body"
    holder = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(holder)
    rig.parent = holder
    holder.scale = (1 / length,) * 3
    holder.rotation_euler.z = 0 if forward < 0 else 3.14159265
    rig.animation_data.action.name = f"{name}-swim"
    bpy.ops.export_scene.gltf(filepath=str(target / f"{name}.glb"), export_format="GLB", export_animation_mode="ACTIVE_ACTIONS", export_nla_strips_merged_animation_name=f"{name}-swim", export_texcoords=False, export_yup=True)
    print("fish", name, len(body.data.vertices), "vertices")
