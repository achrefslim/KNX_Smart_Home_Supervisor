# -*- coding: utf-8 -*-
"""Extrait des 4 fichiers .knxproj (ETS5) tout ce qu'il faut pour le simulateur :
participants, pièces, objets de communication (nom, drapeaux), liaisons aux adresses de groupe.
Résultat : donnees_projets.json + donnees_projets.js (chargé par simulateur.html).
"""
import glob, json, os, re, zipfile
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ_DIR = os.path.join(HERE, "..", "02_Projets_ETS")


def strip(tag):
    return tag.split('}', 1)[-1]


def ga_str(v):
    v = int(v)
    return f"{v >> 11}/{(v >> 8) & 7}/{v & 255}"


def load_app_objects(z, app_files):
    """Retourne {id ComObjectRef: {text, func, flags}} pour les programmes d'application."""
    objs, refs = {}, {}
    for name in app_files:
        root = ET.fromstring(z.read(name))
        for el in root.iter():
            t = strip(el.tag)
            if t == "ComObject":
                objs[el.get("Id")] = el.attrib
            elif t == "ComObjectRef":
                refs[el.get("Id")] = el.attrib
    out = {}
    for rid, r in refs.items():
        base = dict(objs.get(r.get("RefId"), {}))
        base.update({k: v for k, v in r.items() if k not in ("Id", "RefId")})
        out[rid] = {
            "text": base.get("Text", ""),
            "func": base.get("FunctionText", ""),
            "R": base.get("ReadFlag") == "Enabled",
            "W": base.get("WriteFlag") == "Enabled",
            "T": base.get("TransmitFlag") == "Enabled",
            "U": base.get("UpdateFlag") == "Enabled",
        }
    return out


def hw2prog_to_app(z):
    m = {}
    for name in z.namelist():
        if name.endswith("/Hardware.xml"):
            root = ET.fromstring(z.read(name))
            for el in root.iter():
                if strip(el.tag) == "Hardware2Program":
                    for c in el:
                        if strip(c.tag) == "ApplicationProgramRef":
                            m[el.get("Id")] = c.get("RefId")
    return m


def module_ref(app_id, ref):
    # MD-4_M-44_MI-1_O-2-0_R-1  ->  <app>_MD-4_O-2-0_R-1
    m = re.match(r"(MD-\d+)_M-\d+_MI-\d+_(O-.*)", ref)
    if m:
        return f"{app_id}_{m.group(1)}_{m.group(2)}"
    return f"{app_id}_{ref}"


def parse(path):
    z = zipfile.ZipFile(path)
    pfile = [n for n in z.namelist() if re.match(r"P-[0-9A-F]+/0\.xml$", n)][0]
    info = ET.fromstring(z.read(pfile.replace("0.xml", "project.xml")))
    pname = next(e.get("Name") for e in info.iter() if strip(e.tag) == "ProjectInformation")
    apps = [n for n in z.namelist() if re.search(r"/M-[0-9A-F]+_A-[^/]+\.xml$", n)]
    appobj = load_app_objects(z, apps)
    hw = hw2prog_to_app(z)
    root = ET.fromstring(z.read(pfile))

    gas = {}
    for el in root.iter():
        if strip(el.tag) == "GroupAddress":
            gas[el.get("Id").split("_")[-1]] = {
                "ga": ga_str(el.get("Address")), "name": el.get("Name"),
                "dpt": el.get("DatapointType", "")}

    rooms = {}
    for sp in root.iter():
        if strip(sp.tag) == "Space" and sp.get("Type") == "Room":
            for d in sp:
                if strip(d.tag) == "DeviceInstanceRef":
                    rooms[d.get("RefId")] = sp.get("Name")

    devices = []
    for area in root.iter():
        if strip(area.tag) != "Area":
            continue
        for line in area:
            if strip(line.tag) != "Line":
                continue
            for di in line:
                if strip(di.tag) != "DeviceInstance":
                    continue
                pa = f"{area.get('Address')}.{line.get('Address')}.{di.get('Address')}"
                app_id = hw.get(di.get("Hardware2ProgramRefId"), "")
                objects = []
                for co in di.iter():
                    if strip(co.tag) != "ComObjectInstanceRef" or not co.get("Links"):
                        continue
                    a = appobj.get(module_ref(app_id, co.get("RefId")), {})
                    links = [gas[l.split("_")[-1]]["ga"] for l in co.get("Links").split()]
                    objects.append({
                        "text": co.get("Text") or a.get("text", ""),
                        "func": a.get("func", ""),
                        "flags": "".join(f for f in "RWTU" if a.get(f)),
                        "send": links[0] if a.get("T") else None,
                        "links": links,
                    })
                devices.append({"pa": pa, "name": di.get("Name"), "room": rooms.get(di.get("Id"), ""),
                                "product": di.get("ProductRefId", "").split("_P-")[-1].replace(".2D", "-"),
                                "objects": objects})
    return {"file": os.path.basename(path), "name": pname, "devices": devices,
            "gas": sorted(gas.values(), key=lambda g: [int(x) for x in g["ga"].split("/")])}


def main():
    projects = [parse(p) for p in sorted(glob.glob(os.path.join(PROJ_DIR, "SP*.knxproj")))]
    data = {"projects": projects}
    with open(os.path.join(HERE, "donnees_projets.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, "donnees_projets.js"), "w", encoding="utf-8") as f:
        f.write("window.KNX_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n")
    for p in projects:
        n = sum(len(d["objects"]) for d in p["devices"])
        print(f"{p['name']}: {len(p['devices'])} participants, {n} objets liés")


if __name__ == "__main__":
    main()
