"""Giam luoi (LOD) cho mo hinh nha ConnectLife bang Unreal Engine 5.9.

Chay lai:
  UnrealEditor-Cmd.exe <unreal-lod>\\LodProj\\LodProj.uproject -ExecutePythonScript="<unreal-lod>\\lod.py" -unattended -nosplash -nullrhi
Bien moi truong LOD_ONLY=w/building-a.glb  -> chi chay 1 tep (de thu).

Moi GLB: nhap bang Interchange (gop thanh 1 Static Mesh, giu UV, mau dinh, vat lieu/anh),
tao LOD1 = 50% tam giac, LOD2 = 20% tam giac (uu tien giu duong vien),
xuat tung muc ra GLB bang GLTFExporter (khong bake vat lieu, don vi met nhu tep goc).
Ket qua: out\\<thu muc>\\<ten>_lod1.glb, <ten>_lod2.glb va out\\unreal_log.csv
(so tam giac do Unreal dem). report.csv do glbstat.py tao tu cac tep GLB.
"""
import os, glob, csv, traceback
import unreal

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src", "game", "assets3d")
OUT = os.path.join(ROOT, "out")
LOG = []


def log(msg):
    unreal.log("[LOD] " + str(msg))
    LOG.append(str(msg))


def source_files():
    files = []
    files += [f for f in glob.glob(os.path.join(SRC, "w", "*.glb")) if not os.path.basename(f).startswith("low-detail-")]
    files += glob.glob(os.path.join(SRC, "s", "building-type-*.glb"))
    files += glob.glob(os.path.join(SRC, "m", "building-*.glb"))
    files += glob.glob(os.path.join(SRC, "zh", "*.glb"))
    only = os.environ.get("LOD_ONLY")
    if only:
        files = [f for f in files if f.replace("\\", "/").endswith(only)]
    return sorted(files)


# ---------- Pipeline Interchange ----------
def make_pipelines():
    """Nhan ban pipeline glTF mac dinh va chinh: gop luoi, khong Nanite, khong lightmap UV."""
    eal = unreal.EditorAssetLibrary
    paths = []
    avail = [a.split(".")[0] for a in eal.list_assets("/Interchange/Pipelines", recursive=True)]
    log("pipelines co san: %s" % avail)
    want = [a for a in avail if a.endswith("DefaultGLTFAssetsPipeline") or a.endswith("DefaultGLTFPipeline")] or \
           [a for a in avail if a.endswith("DefaultAssetsPipeline") or a.endswith("DefaultMaterialPipeline")]
    for src in want:
        if not eal.does_asset_exist(src):
            log("khong thay pipeline " + src)
            continue
        dst = "/Game/LodPipelines/" + src.split("/")[-1]
        if eal.does_asset_exist(dst):
            eal.delete_asset(dst)
        p = eal.duplicate_asset(src, dst)
        if isinstance(p, unreal.InterchangeGenericAssetsPipeline):
            mp = p.get_editor_property("mesh_pipeline")
            # Gop cac luoi cua 1 tep thanh 1 Static Mesh (giu nguyen vi tri tung phan)
            cands = [n for n in dir(unreal) if "ombine" in n and "StaticMesh" in n]
            log("enum candidates: %s" % cands)
            beh = next((getattr(unreal, n) for n in cands if issubclass(getattr(unreal, n), unreal.EnumBase)), None)
            try:
                if beh is not None:
                    opts = [m for m in dir(beh) if m.isupper()]
                    log("combine options: %s" % opts)
                    pick = next((getattr(beh, m) for m in opts if "ALL" in m), None) or \
                           next((getattr(beh, m) for m in opts if "COMBINE" in m and "NONE" not in m and "NOT" not in m), None)
                    log("combine pick: %s" % pick)
                    if pick is not None:
                        mp.set_editor_property("combine_static_meshes_behavior", pick)
                else:
                    mp.set_editor_property("combine_static_meshes", True)
            except Exception as e:
                log("combine set failed: %s" % e)
            for prop, val in [("build_nanite", False), ("generate_lightmap_u_vs", False), ("generate_lightmap_uvs", False),
                              ("import_collision", False), ("build_reversed_index_buffer", False)]:
                try:
                    mp.set_editor_property(prop, val)
                except Exception:
                    pass
            cm = p.get_editor_property("common_meshes_properties")
            for prop, val in [("keep_sections_separate", False), ("recompute_normals", False), ("recompute_tangents", False)]:
                try:
                    cm.set_editor_property(prop, val)
                except Exception:
                    pass
            try:
                cm.set_editor_property("vertex_color_import_option", unreal.InterchangeVertexColorImportOption.IVCIO_REPLACE)
            except Exception as e:
                log("vcol option: %s" % e)
        eal.save_asset(dst)
        paths.append(dst)
    log("pipelines: %s" % paths)
    return paths


def import_glb(path, dest, pipelines):
    mgr = unreal.InterchangeManager.get_interchange_manager_scripted()
    params = unreal.ImportAssetParameters()
    params.is_automated = True
    params.replace_existing = True
    for pp in pipelines:
        params.override_pipelines.append(unreal.SoftObjectPath(pp + "." + pp.split("/")[-1]))
    sd = unreal.InterchangeManager.create_source_data(path)
    mgr.import_asset(dest, sd, params)
    meshes = []
    for a in unreal.EditorAssetLibrary.list_assets(dest, recursive=True):
        o = unreal.EditorAssetLibrary.load_asset(a)
        if isinstance(o, unreal.StaticMesh):
            meshes.append(o)
    return meshes


def make_lods(mesh):
    sms = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    RS = getattr(unreal, "StaticMeshReductionSettings", None) or unreal.EditorScriptingMeshReductionSettings
    opts = (getattr(unreal, "StaticMeshReductionOptions", None) or unreal.EditorScriptingMeshReductionOptions)()
    opts.auto_compute_lod_screen_size = False
    s0 = RS(); s0.percent_triangles = 1.0; s0.screen_size = 1.0
    s1 = RS(); s1.percent_triangles = 0.5; s1.screen_size = 0.5
    s2 = RS(); s2.percent_triangles = 0.2; s2.screen_size = 0.25
    opts.reduction_settings = [s0, s1, s2]
    n = sms.set_lods(mesh, opts)
    # Uu tien giu duong vien va duong noi UV
    for lod, pct in [(1, 0.5), (2, 0.2)]:
        try:
            rs = sms.get_lod_reduction_settings(mesh, lod)
            rs.set_editor_property("percent_triangles", pct)
            rs.set_editor_property("silhouette_importance", unreal.MeshFeatureImportance.HIGHEST)
            rs.set_editor_property("texture_importance", unreal.MeshFeatureImportance.HIGH)
            rs.set_editor_property("recalculate_normals", False)
            sms.set_lod_reduction_settings(mesh, lod, rs)
        except Exception as e:
            log("reduction settings lod%d: %s" % (lod, e))
    return n


def export_lod(mesh, lod, path):
    o = unreal.GLTFExportOptions()
    o.default_level_of_detail = lod
    o.export_vertex_colors = True
    o.bake_material_inputs = unreal.GLTFMaterialBakeMode.DISABLED
    o.export_uniform_scale = 0.01  # cm (Unreal) -> m (glTF)
    o.export_lightmaps = False
    try:
        o.use_importer_material_mapping = True
    except Exception:
        pass
    os.makedirs(os.path.dirname(path), exist_ok=True)
    res = unreal.GLTFExporter.export_to_gltf(mesh, path, o, set())
    return res


def main():
    files = source_files()
    log("%d tep" % len(files))
    pipelines = make_pipelines()
    rows = []
    for f in files:
        sub = os.path.basename(os.path.dirname(f))
        name = os.path.splitext(os.path.basename(f))[0]
        dest = "/Game/Lod/%s/%s" % (sub, name.replace("-", "_"))
        try:
            if unreal.EditorAssetLibrary.does_directory_exist(dest):
                unreal.EditorAssetLibrary.delete_directory(dest)
            meshes = import_glb(f, dest, pipelines)
            if len(meshes) != 1:
                log("%s/%s: %d static mesh sau khi nhap (can 1)" % (sub, name, len(meshes)))
                if not meshes:
                    rows.append([sub, name, "", "", "", "no mesh"]); continue
                meshes.sort(key=lambda m: -m.get_num_triangles(0))
            mesh = meshes[0]
            t0 = mesh.get_num_triangles(0)
            n = make_lods(mesh)
            t1 = mesh.get_num_triangles(1) if mesh.get_num_lods() > 1 else -1
            t2 = mesh.get_num_triangles(2) if mesh.get_num_lods() > 2 else -1
            ok = []
            for lod in (1, 2):
                r = export_lod(mesh, lod, os.path.join(OUT, sub, "%s_lod%d.glb" % (name, lod)))
                ok.append(str(r))
            log("%s/%s: lods=%s tris %d/%d/%d export=%s" % (sub, name, n, t0, t1, t2, ok))
            rows.append([sub, name, t0, t1, t2, ";".join(ok)])
        except Exception:
            log("%s/%s LOI:\n%s" % (sub, name, traceback.format_exc()))
            rows.append([sub, name, "", "", "", "error"])
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "unreal_log.csv"), "w", newline="") as fh:
        w = csv.writer(fh); w.writerow(["folder", "name", "ue_tris_lod0", "ue_tris_lod1", "ue_tris_lod2", "export"]); w.writerows(rows)
    with open(os.path.join(OUT, "unreal_log.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(LOG))



try:
    main()
finally:
    if not os.environ.get("LOD_KEEP_OPEN"):
        unreal.SystemLibrary.quit_editor()
