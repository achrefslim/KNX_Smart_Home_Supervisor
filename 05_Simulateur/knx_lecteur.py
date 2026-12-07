# -*- coding: utf-8 -*-
"""Lecture des projets KNX pour l'interface.

Deux sources possibles, même résultat :
  * le magasin de projets d'ETS5 (C:\\ProgramData\\KNX\\ETS5\\ProjectStore) -> lecture EN DIRECT,
    ETS réécrit ces fichiers XML à chaque modification, aucun export n'est nécessaire ;
  * les fichiers .knxproj exportés (dossier 02_Projets_ETS) -> utilisé si ETS n'est pas installé.

Les noms et drapeaux (L/E/T/A) des objets de communication viennent des catalogues
Schneider (.knxprod) du dossier 01_Catalogues_Schneider (mis en cache dans cache_catalogues.json).
"""
import glob, hashlib, json, os, re, zipfile
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
STORE = r"C:\ProgramData\KNX\ETS5\ProjectStore"
EXPORTS = os.path.join(ROOT, "02_Projets_ETS")
CATALOGS = os.path.join(ROOT, "01_Catalogues_Schneider")
CACHE = os.path.join(HERE, "cache_catalogues.json")


def _tag(el):
    return el.tag.split('}', 1)[-1]


def ga_str(v):
    v = int(v)
    return f"{v >> 11}/{(v >> 8) & 7}/{v & 255}"


# --------------------------------------------------------------------------- catalogues
def _scan_app_xml(data, objs, refs):
    for _, el in ET.iterparse(__import__('io').BytesIO(data), events=("end",)):
        t = _tag(el)
        if t == "ComObject":
            objs[el.get("Id")] = dict(el.attrib)
        elif t == "ComObjectRef":
            refs[el.get("Id")] = dict(el.attrib)
        elif t in ("Parameter", "ParameterRef", "Enumeration", "Translation", "ParameterBlock"):
            el.clear()


def _scan_hw(data, hw):
    root = ET.fromstring(data)
    for el in root.iter():
        if _tag(el) == "Hardware2Program":
            for c in el:
                if _tag(c) == "ApplicationProgramRef":
                    hw[el.get("Id")] = c.get("RefId")


def _merge(objs, refs):
    out = {}
    for rid, r in refs.items():
        base = dict(objs.get(r.get("RefId"), {}))
        base.update({k: v for k, v in r.items() if k not in ("Id", "RefId")})
        out[rid] = {"text": base.get("Text", ""), "func": base.get("FunctionText", ""),
                    "flags": "".join(f for f, k in (("R", "ReadFlag"), ("W", "WriteFlag"), ("T", "TransmitFlag"), ("U", "UpdateFlag"))
                                     if base.get(k) == "Enabled")}
    return out


def load_catalog_db():
    """{app_objects: {ComObjectRef id: {...}}, hw2prog: {HP id: app id}} depuis les .knxprod (avec cache)."""
    files = sorted(glob.glob(os.path.join(CATALOGS, "*.knxprod")))
    sig = hashlib.md5("|".join(f"{os.path.basename(f)}:{os.path.getsize(f)}" for f in files).encode()).hexdigest()
    if os.path.exists(CACHE):
        with open(CACHE, encoding="utf-8") as fh:
            db = json.load(fh)
        if db.get("sig") == sig:
            return db
    objs, refs, hw = {}, {}, {}
    for f in files:
        with zipfile.ZipFile(f) as z:
            for n in z.namelist():
                if re.search(r"/M-[0-9A-F]+_A-[^/]+\.xml$", n):
                    _scan_app_xml(z.read(n), objs, refs)
                elif n.endswith("/Hardware.xml"):
                    _scan_hw(z.read(n), hw)
    db = {"sig": sig, "app_objects": _merge(objs, refs), "hw2prog": hw}
    with open(CACHE, "w", encoding="utf-8") as fh:
        json.dump(db, fh)
    return db


def _module_ref(app_id, ref):
    m = re.match(r"(MD-\d+)_M-\d+_MI-\d+_(O-.*)", ref)
    return f"{app_id}_{m.group(1)}_{m.group(2)}" if m else f"{app_id}_{ref}"


# --------------------------------------------------------------------------- modèle commun
def _build(name, source, gas_list, rooms, areas, db):
    gas = {g["id"]: g for g in gas_list}
    devices = []
    for area_addr, line_addr, line_name, di in areas:
        hp = di.get("Hardware2ProgramRefId", "")
        app_id = db["hw2prog"].get(hp, "")
        if not app_id:  # même application, autre version : correspondance par numéro d'application
            m = re.search(r"_HP-([0-9A-F]+-[0-9A-F]+)-", hp)
            if m:
                app_id = next((v for v in db["hw2prog"].values() if f"_A-{m.group(1)}-" in v), "")
        objects = []
        for co in di["objects"]:
            if not co.get("Links"):
                continue
            a = db["app_objects"].get(_module_ref(app_id, co["RefId"]), {})
            links = [gas[l.split("_")[-1]]["ga"] for l in co["Links"].split() if l.split("_")[-1] in gas]
            if not links:
                continue
            flags = a.get("flags", "")
            objects.append({"text": co.get("Text") or a.get("text", ""), "func": a.get("func", ""),
                            "flags": flags, "send": links[0] if "T" in flags else None, "links": links})
        devices.append({"pa": f"{area_addr}.{line_addr}.{di['Address']}", "name": di.get("Name", ""),
                        "line_name": line_name, "room": rooms.get(di["Id"], ""),
                        "product": di.get("ProductRefId", "").split("_P-")[-1].replace(".2D", "-"),
                        "objects": objects})
    devices.sort(key=lambda d: [int(x) for x in d["pa"].split(".")])
    return {"name": name, "source": source, "devices": devices,
            "gas": sorted(({"ga": g["ga"], "name": g["name"], "dpt": g["dpt"]} for g in gas_list),
                          key=lambda g: [int(x) for x in g["ga"].split("/")])}


def _gas_from(root, ga_tag):
    out = []
    for el in root.iter():
        if _tag(el) == ga_tag:
            out.append({"id": el.get("Id").split("_")[-1], "ga": ga_str(el.get("Address")),
                        "name": el.get("Name", ""), "dpt": el.get("DatapointType", "")})
    return out


def _rooms_from(root, space_tag, ref_tag):
    rooms = {}
    for sp in root.iter():
        if _tag(sp) == space_tag and sp.get("Type") == "Room":
            for d in sp:
                if _tag(d) == ref_tag:
                    rooms[d.get("RefId")] = sp.get("Name")
    return rooms


def _areas_from(root, area_tag, line_tag, di_tag, co_tag):
    res = []
    areas = [root] if _tag(root) == area_tag else [e for e in root.iter() if _tag(e) == area_tag]
    for area in areas:
        for line in area:
            if _tag(line) != line_tag:
                continue
            for di in line:
                if _tag(di) != di_tag:
                    continue
                d = dict(di.attrib)
                d["objects"] = [dict(c.attrib) for c in di.iter() if _tag(c) == co_tag]
                res.append((area.get("Address"), line.get("Address"), line.get("Name"), d))
    return res


# --------------------------------------------------------------------------- source 1 : magasin ETS
def read_store_project(pdir, db):
    rd = lambda n: ET.parse(os.path.join(pdir, n)).getroot()
    pinfo = rd("P")
    name = next(e.get("Name") for e in pinfo.iter() if _tag(e) == "ProjInfo")
    gas = _gas_from(rd("G"), "GA") if os.path.exists(os.path.join(pdir, "G")) else []
    rooms = _rooms_from(rd("B"), "Sp", "DIR") if os.path.exists(os.path.join(pdir, "B")) else {}
    areas = []
    for f in sorted(glob.glob(os.path.join(pdir, os.path.basename(pdir) + "-0_A-*"))):
        if f.endswith(".ets5hash"):
            continue
        areas += _areas_from(ET.parse(f).getroot(), "Area", "Line", "DI", "CI")
    return _build(name, "ETS (direct)", gas, rooms, areas, db)


def store_projects():
    """Dossiers du magasin ETS dont le projet s'appelle SP..."""
    out = []
    for d in sorted(glob.glob(os.path.join(STORE, "P-*"))):
        if not os.path.isdir(d) or not os.path.exists(os.path.join(d, "P")):
            continue
        try:
            n = next(e.get("Name") for e in ET.parse(os.path.join(d, "P")).getroot().iter() if _tag(e) == "ProjInfo")
        except Exception:
            continue
        if re.match(r"SP\d", n or ""):
            out.append((n, d))
    return out


# --------------------------------------------------------------------------- source 2 : export .knxproj
def read_knxproj(path, db):
    with zipfile.ZipFile(path) as z:
        pfile = [n for n in z.namelist() if re.match(r"P-[0-9A-F]+/0\.xml$", n)][0]
        info = ET.fromstring(z.read(pfile.replace("0.xml", "project.xml")))
        name = next(e.get("Name") for e in info.iter() if _tag(e) == "ProjectInformation")
        root = ET.fromstring(z.read(pfile))
    return _build(name, "export .knxproj", _gas_from(root, "GroupAddress"),
                  _rooms_from(root, "Space", "DeviceInstanceRef"),
                  _areas_from(root, "Area", "Line", "DeviceInstance", "ComObjectInstanceRef"), db)


# --------------------------------------------------------------------------- lecture complète
def signature(source="auto"):
    """Empreinte des fichiers sources : change dès qu'ETS enregistre une modification."""
    h = hashlib.md5()
    if source != "export":
        for n, d in store_projects():
            for f in sorted(glob.glob(os.path.join(d, "*"))):
                if os.path.isfile(f) and not f.endswith(".ets5hash"):
                    st = os.stat(f); h.update(f"{f}{st.st_mtime_ns}{st.st_size}".encode())
    for f in sorted(glob.glob(os.path.join(EXPORTS, "SP*.knxproj"))):
        st = os.stat(f); h.update(f"{f}{st.st_mtime_ns}{st.st_size}".encode())
    return h.hexdigest()


def read_all(source="auto"):
    db = load_catalog_db()
    projects, origin = [], ""
    store = store_projects() if source != "export" else []
    if store:
        projects = [read_store_project(d, db) for _, d in store]
        origin = "ETS5 (magasin de projets, lecture directe)"
    else:
        projects = [read_knxproj(p, db) for p in sorted(glob.glob(os.path.join(EXPORTS, "SP*.knxproj")))]
        origin = "fichiers .knxproj exportés"
    projects.sort(key=lambda p: p["name"])
    return {"projects": projects, "origin": origin}


if __name__ == "__main__":
    import sys
    data = read_all(sys.argv[1] if len(sys.argv) > 1 else "auto")
    print(data["origin"])
    for p in data["projects"]:
        print(f"  {p['name']}: {len(p['devices'])} participants, {sum(len(d['objects']) for d in p['devices'])} objets liés")
