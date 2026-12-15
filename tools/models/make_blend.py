"""Builds the Blender file for editing the game's models.

Usage (Blender's own Python, or the bpy module):
    blender --background --python make_blend.py -- library.glb library.json out.blend
    python3 make_blend.py library.glb library.json out.blend

It imports the built-in library (from export_library.js), puts each group of models in its own collection,
lays them out in rows with room around each one, and stores a short guide in the Text Editor.
"""
import json, math, sys
import bpy

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
glb, catalogue, out = args[:3]
entries = json.load(open(catalogue, encoding='utf-8'))

GROUPS = ['Keraton dan pertahanan', 'Tembok', 'Industri', 'Pangan', 'Kota', 'Senjata', 'Pasukan', 'Penyerbu', 'Warga', 'Hewan', 'Alam', 'Lain-lain']
GUIDE = """STRONGHOLD: NUSANTARA - PUSTAKA MODEL

Setiap objek di sini adalah satu model di dalam permainan. Nama objek adalah kuncinya:
  s:house:0:0       bangunan (jenis : sambungan atau keadaan : kerusakan 0 utuh, 1 rusak ringan, 2 rusak berat)
  s:wall:5:0        tembok; angka sambungan = utara 1 + timur 2 + selatan 4 + barat 8
  soldier:tombak    pasukan Anda
  attacker:spear    pasukan penyerbu
  villager:farm     badan warga per pekerjaan; carry:... barang bawaan; tool:... alat kerja
  tree:3, rock:1, decor:bush, animal:rusa, std, arrow, ...

ATURAN
1. Jangan ganti nama objek. Objek yang namanya tidak dikenal diabaikan permainan.
2. Satu satuan Blender = satu petak peta. Titik asal objek = tengah tapak bangunan di permukaan tanah.
   Sumbu Y Blender adalah utara; bagian depan bangunan menghadap -Y (selatan).
3. Letak objek di adegan ini hanya untuk tata letak. Permainan mengabaikan posisi objek,
   tetapi memakai rotasi dan skalanya. Untuk menggeser model, geser verteksnya di Edit Mode.
4. Objek yang dijadikan anak (parent) dari sebuah model ikut digabung ke model itu.
5. Warna diambil dari NAMA material. Material bernama sama dengan palet permainan (Brick, Wood, Gold, ...)
   memakai warna palet itu. Material dengan nama baru memakai Base Color-nya.
   Team_A dan Team_B diganti warna pemilik (panji keraton dan panji kerajaan).
   ClothRaider dan RaiderRed pada penyerbu diganti warna pasukan musuh.
6. Tekstur belum dipakai; cukup warna material. Normal halus (Shade Smooth) ikut terbawa.
   Segitiga yang sangat banyak memperberat permainan; usahakan model tetap sederhana (low poly).
7. Tidak perlu mengubah semua model. Model yang tidak ada di berkas ekspor memakai versi bawaan.

MENGEKSPOR
File > Export > glTF 2.0 (.glb/.gltf), Format: glTF Binary (.glb). Pengaturan bawaan sudah benar
(+Y Up menyala, Apply Modifiers boleh menyala).
Simpan sebagai library.glb, lalu:
  - coba langsung: di permainan buka Pengaturan > Model 3D > Muat .glb dari Blender
  - pasang permanen: taruh di public/models/library.glb pada repo, lalu push (Vercel memuatnya otomatis)
"""

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
bpy.ops.import_scene.gltf(filepath=glb)

labels = {e['key']: e for e in entries}
# The library comes with one empty per group; the .blend uses collections instead.
for o in bpy.data.objects:
    if o.parent and o.parent.type == 'EMPTY':
        o.parent = None
for o in [o for o in bpy.data.objects if o.type == 'EMPTY']:
    bpy.data.objects.remove(o)
objects = {o.name: o for o in bpy.data.objects}
missing = [k for k in labels if k not in objects]
if missing:
    print('missing after import:', missing[:10])

# Materials: solid view shows each palette colour, matte.
for m in bpy.data.materials:
    bsdf = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes and m.node_tree else None
    if bsdf:
        c = bsdf.inputs['Base Color'].default_value
        m.diffuse_color = (c[0], c[1], c[2], 1)
    m.roughness = 1
    m.metallic = 0

root = scene.collection
for o in list(root.objects):
    root.objects.unlink(o)
collections = {}
for i, g in enumerate(GROUPS):
    col = bpy.data.collections.new(f'{i + 1:02d} {g}')
    root.children.link(col)
    collections[g] = col

# Layout: one row per group, separated along -Y; models side by side along X with a margin.
y = 0.0
for g in GROUPS:
    row = [e for e in entries if e['group'] == g and e['key'] in objects]
    x, depth, line, per_line = 0.0, 0.0, 0, 16
    for n, e in enumerate(row):
        o = objects[e['key']]
        collections[g].objects.link(o)
        o['keterangan'] = e['label']
        w, d = max(o.dimensions.x, 0.6), max(o.dimensions.y, 0.6)
        if n and n % per_line == 0:
            y -= depth + 1.5
            x, depth = 0.0, 0.0
        o.location = (x + w / 2, y - d / 2, 0)
        x += w + 1.0
        depth = max(depth, d)
    y -= depth + 4.0

# Anything the importer made that is not a model (there should be none) goes to its own collection.
loose = [o for o in bpy.data.objects if not o.users_collection]
if loose:
    extra = bpy.data.collections.new('99 Lain')
    root.children.link(extra)
    for o in loose:
        extra.objects.link(o)

text = bpy.data.texts.new('PANDUAN')
text.write(GUIDE)
scene['stronghold_nusantara'] = 'pustaka model v1'
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
print(f'{len(objects)} objects, {len(bpy.data.materials)} materials -> {out}')
