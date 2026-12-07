# -*- coding: utf-8 -*-
"""Serveur de l'interface KNX (temps réel).

  python serveur_live.py      puis ouvrir http://localhost:8765

  * Surveille ETS5 : dès qu'un sous-projet SP1..SP4 est modifié et enregistré dans ETS,
    les données sont relues et la page se met à jour toute seule (Server-Sent Events).
  * Pont KNX/IP optionnel (bouton « Bus KNX réel » dans la page) : rejoint le routage
    KNXnet/IP (multicast 224.0.23.12:3671) comme les routeurs 1.x.0, affiche les vrais
    télégrammes et envoie les commandes de la page sur le vrai bus.
Uniquement la bibliothèque standard de Python.
"""
import json, os, queue, socket, struct, sys, threading, time, webbrowser
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import knx_lecteur  # noqa: E402

PORT = 8765
MCAST, KNX_PORT = "224.0.23.12", 3671
STATIC = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
          ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml"}

state = {"data": None, "version": 0, "sig": None, "changes": [], "updated": None, "error": None}
clients, clients_lock = [], threading.Lock()


def broadcast(event, payload):
    msg = f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n".encode("utf-8")
    with clients_lock:
        for q in list(clients):
            q.put(msg)


# =========================================================================== surveillance d'ETS
def summarize(old, new):
    """Liste lisible des différences entre deux lectures (pour la notification)."""
    if not old:
        return []
    out = []
    op = {p["name"]: p for p in old["projects"]}
    for p in new["projects"]:
        o = op.get(p["name"])
        sp = p["name"].split("_")[0]
        if not o:
            out.append(f"{sp} : nouveau sous-projet"); continue
        od = {d["pa"]: d for d in o["devices"]}; nd = {d["pa"]: d for d in p["devices"]}
        for pa in nd.keys() - od.keys(): out.append(f"{sp} : participant {pa} ajouté ({nd[pa]['name']})")
        for pa in od.keys() - nd.keys(): out.append(f"{sp} : participant {pa} supprimé")
        for pa in nd.keys() & od.keys():
            a, b = od[pa], nd[pa]
            if a["name"] != b["name"]: out.append(f"{sp} : {pa} renommé en « {b['name']} »")
            if a["room"] != b["room"]: out.append(f"{sp} : {pa} déplacé dans {b['room'] or 'aucune pièce'}")
            la = {(x["text"], tuple(x["links"])) for x in a["objects"]}; lb = {(x["text"], tuple(x["links"])) for x in b["objects"]}
            if la != lb:
                added = sorted({g for _, ls in lb - la for g in ls} - {g for _, ls in la for g in ls})
                removed = sorted({g for _, ls in la - lb for g in ls} - {g for _, ls in lb for g in ls})
                txt = f"{sp} : liaisons de {pa} modifiées"
                if added: txt += " (+ " + ", ".join(added) + ")"
                if removed: txt += " (− " + ", ".join(removed) + ")"
                out.append(txt)
        og = {g["ga"]: g for g in o["gas"]}; ng = {g["ga"]: g for g in p["gas"]}
        for ga in ng.keys() - og.keys(): out.append(f"{sp} : adresse {ga} ajoutée ({ng[ga]['name']})")
        for ga in og.keys() - ng.keys(): out.append(f"{sp} : adresse {ga} supprimée")
        for ga in ng.keys() & og.keys():
            if ng[ga]["name"] != og[ga]["name"]: out.append(f"{sp} : adresse {ga} renommée « {ng[ga]['name']} »")
    return out


def reload_data():
    data = knx_lecteur.read_all()
    changes = summarize(state["data"], data)
    state.update(data=data, version=state["version"] + 1, changes=changes,
                 updated=time.strftime("%H:%M:%S"), error=None)
    # copie de secours pour ouvrir simulateur.html sans serveur (double-clic)
    with open(os.path.join(HERE, "donnees_projets.js"), "w", encoding="utf-8") as fh:
        fh.write("window.KNX_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n")
    return changes


def watcher():
    last_seen = None
    while True:
        time.sleep(1.5)
        try:
            sig = knx_lecteur.signature()
            if sig == state["sig"]:
                continue
            if sig != last_seen:          # attendre qu'ETS ait fini d'écrire (2 lectures identiques)
                last_seen = sig; continue
            state["sig"] = sig
            changes = reload_data()
            print(time.strftime("%H:%M:%S"), "Projets relus depuis ETS", changes or "")
            broadcast("projects", {"version": state["version"], "changes": changes, "updated": state["updated"]})
        except Exception as e:  # ETS en train d'écrire un fichier : on réessaie au tour suivant
            state["error"] = str(e)


# =========================================================================== pont KNX/IP (routage)
def dpt_decode(dpt, short, data):
    if not data:
        if dpt == "DPST-3-7":
            code = short & 7
            return {"dir": 1 if short & 8 else -1, "step": round(100 / 2 ** (code - 1)) if code else 0}
        return short & 0x3F if dpt.startswith("DPST-1") is False and dpt.startswith("DPST-2") is False else short & 1
    if dpt == "DPST-5-1":
        return round(data[0] * 100 / 255)
    if dpt.startswith("DPST-9") and len(data) >= 2:
        raw = (data[0] << 8) | data[1]
        m = raw & 0x07FF
        if raw & 0x8000: m -= 2048
        return round(0.01 * m * (2 ** ((raw >> 11) & 0x0F)), 2)
    if dpt == "DPST-17-1":
        return (data[0] & 0x3F) + 1
    return data[0] if len(data) == 1 else int.from_bytes(bytes(data), "big")


def dpt_encode(dpt, v):
    """Retourne (short6bits, bytes)."""
    if dpt == "DPST-3-7":
        step = abs(v.get("step", 25)) if isinstance(v, dict) else 25
        code = max(1, min(7, round(1 + __import__("math").log2(100 / max(step, 1)))))
        return ((8 if (v.get("dir", 1) if isinstance(v, dict) else 1) > 0 else 0) | code), b""
    if dpt == "DPST-5-1":
        return 0, bytes([round(max(0, min(100, float(v))) * 255 / 100)])
    if dpt.startswith("DPST-9"):
        m, e = round(float(v) * 100), 0
        while m < -2048 or m > 2047:
            m //= 2; e += 1
        raw = (e << 11) | (m & 0x07FF) | (0x8000 if m < 0 else 0)
        return 0, raw.to_bytes(2, "big")
    if dpt == "DPST-17-1":
        return 0, bytes([max(0, int(v) - 1) & 0x3F])
    if dpt.startswith("DPST-20") or dpt.startswith("DPST-5"):
        return 0, bytes([int(v) & 0xFF])
    return (1 if v else 0), b""


def pa_str(v): return f"{v >> 12}.{(v >> 8) & 15}.{v & 255}"
def pa_int(s): a, b, c = (int(x) for x in s.split(".")); return (a << 12) | (b << 8) | c
def ga_int(s): a, b, c = (int(x) for x in s.split("/")); return (a << 11) | (b << 8) | c


def build_frame(src, ga, short, data, apci=0x80):
    apdu = bytes([0x00, apci | (short & 0x3F)]) + data
    cemi = bytes([0x29, 0x00, 0xBC, 0xE0]) + struct.pack(">HH", pa_int(src), ga_int(ga)) + bytes([len(apdu) - 1]) + apdu
    return bytes([0x06, 0x10, 0x05, 0x30]) + struct.pack(">H", 6 + len(cemi)) + cemi


def parse_frame(pkt):
    if len(pkt) < 16 or pkt[0] != 0x06 or pkt[2:4] != b"\x05\x30":
        return None
    c = pkt[6:]
    if c[0] not in (0x29, 0x11):
        return None
    c = c[2 + c[1]:]
    ctrl2, src, dst, ln = c[1], (c[2] << 8) | c[3], (c[4] << 8) | c[5], c[6]
    if not ctrl2 & 0x80:
        return None  # adresse physique (programmation) : ignorée
    apdu = c[7:8 + ln]
    if len(apdu) < 2:
        return None
    apci = ((apdu[0] & 0x03) << 8 | apdu[1]) & 0x3C0
    kind = {0x080: "write", 0x040: "response", 0x000: "read"}.get(apci)
    if not kind:
        return None
    return {"src": pa_str(src), "ga": f"{dst >> 11}/{(dst >> 8) & 7}/{dst & 255}", "kind": kind,
            "short": apdu[1] & 0x3F, "data": list(apdu[2:])}


class Bridge:
    def __init__(self):
        self.sock, self.thread, self.running, self.error = None, None, False, None
        self.sent = []  # trames envoyées par l'interface : le PC les reçoit aussi (boucle multicast), on les ignore

    def dpt(self, ga):
        for p in (state["data"] or {}).get("projects", []):
            for g in p["gas"]:
                if g["ga"] == ga: return g["dpt"]
        return ""

    @staticmethod
    def _open():
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM, socket.IPPROTO_UDP)
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        s.bind(("", KNX_PORT))
        s.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, struct.pack("4sl", socket.inet_aton(MCAST), socket.INADDR_ANY))
        s.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 16)
        s.settimeout(1.0)
        return s

    def start(self):
        if self.running: return True
        try:
            self.sock, self.running, self.error = self._open(), True, None
            self.thread = threading.Thread(target=self.loop, daemon=True); self.thread.start()
            return True
        except OSError as e:
            self.error = f"Impossible d'ouvrir le port KNX/IP 3671 : {e}"
            return False

    def stop(self):
        self.running = False
        if self.sock:
            try: self.sock.close()
            except OSError: pass
        self.sock = None

    def loop(self):
        last = time.time()
        while self.running:
            try:
                pkt, _ = self.sock.recvfrom(1024)
            except socket.timeout:
                # Windows : si un autre logiciel (ETS en routage) ouvre le port 3671 après nous, notre socket peut
                # ne plus rien recevoir. Après 15 s de silence on la rouvre (sans effet visible pour l'interface).
                if self.running and time.time() - last > 15:
                    try:
                        old, self.sock = self.sock, self._open()
                        old.close()
                    except OSError:
                        pass
                    last = time.time()
                continue
            except OSError:
                if not self.running: break
                continue
            now = last = time.time()
            self.sent = [(f, ts) for f, ts in self.sent if now - ts < 3]
            # Windows peut renvoyer la même trame plusieurs fois (une par carte réseau) : on garde l'empreinte 3 s
            if any(f == pkt for f, ts in self.sent):
                continue
            t = parse_frame(pkt)
            if not t: continue
            dpt = self.dpt(t["ga"])
            t["dpt"] = dpt
            t["value"] = dpt_decode(dpt, t["short"], t["data"]) if t["kind"] != "read" else None
            broadcast("telegram", t)

    def send(self, src, ga, value):
        if not self.running: raise RuntimeError("Le pont KNX/IP n'est pas démarré.")
        short, data = dpt_encode(self.dpt(ga), value)
        frame = build_frame(src, ga, short, data)
        self.sent.append((frame, time.time()))
        self.sock.sendto(frame, (MCAST, KNX_PORT))
        broadcast("sent", {"src": src, "ga": ga, "value": value})

    def read(self, src, ga):
        if not self.running: raise RuntimeError("Le pont KNX/IP n'est pas démarré.")
        frame = build_frame(src, ga, 0, b"", apci=0x00)
        self.sent.append((frame, time.time()))
        self.sock.sendto(frame, (MCAST, KNX_PORT))


bridge = Bridge()


# =========================================================================== HTTP
class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def _json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code); self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store"); self.send_header("Content-Length", str(len(b)))
        self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/projects":
            return self._json(dict(state["data"], version=state["version"], updated=state["updated"]))
        if path == "/api/status":
            return self._json({"version": state["version"], "updated": state["updated"], "origin": state["data"]["origin"],
                               "bus": bridge.running, "bus_error": bridge.error, "error": state["error"]})
        if path == "/api/events":
            return self.events()
        if path == "/": path = "/simulateur.html"
        f = os.path.normpath(os.path.join(HERE, path.lstrip("/")))
        ext = os.path.splitext(f)[1]
        if not f.startswith(HERE) or ext not in STATIC or not os.path.isfile(f):
            return self._json({"error": "introuvable"}, 404)
        with open(f, "rb") as fh: b = fh.read()
        self.send_response(200); self.send_header("Content-Type", STATIC[ext]); self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(n) or b"{}")
        if self.path == "/api/bus":
            ok = bridge.start() if body.get("on") else (bridge.stop() or True)
            broadcast("bus", {"on": bridge.running, "error": bridge.error})
            return self._json({"on": bridge.running, "error": bridge.error}, 200 if ok else 500)
        if self.path == "/api/write":
            try:
                bridge.send(body.get("src", "1.4.12"), body["ga"], body["value"])
                return self._json({"ok": True})
            except Exception as e:
                return self._json({"ok": False, "error": str(e)}, 400)
        if self.path == "/api/read":  # demande de lecture (GroupValue_Read) : les appareils répondent avec leur état
            try:
                for ga in body.get("gas", [])[:120]:
                    bridge.read(body.get("src", "1.4.12"), ga); time.sleep(0.02)
                return self._json({"ok": True})
            except Exception as e:
                return self._json({"ok": False, "error": str(e)}, 400)
        if self.path == "/api/reload":
            reload_data(); broadcast("projects", {"version": state["version"], "changes": state["changes"], "updated": state["updated"]})
            return self._json({"ok": True, "version": state["version"]})
        self._json({"error": "inconnu"}, 404)

    def events(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream"); self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "keep-alive"); self.end_headers()
        q = queue.Queue()
        with clients_lock: clients.append(q)
        try:
            self.wfile.write(f"event: hello\ndata: {json.dumps({'version': state['version'], 'bus': bridge.running})}\n\n".encode())
            self.wfile.flush()
            while True:
                try:
                    msg = q.get(timeout=15)
                except queue.Empty:
                    msg = b": ping\n\n"
                self.wfile.write(msg); self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
            pass
        finally:
            with clients_lock:
                if q in clients: clients.remove(q)


def main():
    print("Lecture des sous-projets KNX…")
    state["sig"] = knx_lecteur.signature()
    reload_data()
    print("Source :", state["data"]["origin"])
    for p in state["data"]["projects"]:
        print(f"  {p['name']} : {len(p['devices'])} participants")
    threading.Thread(target=watcher, daemon=True).start()
    class Server(ThreadingHTTPServer):
        daemon_threads = True
        allow_reuse_address = (os.name != "nt")  # Windows : refuser un 2e serveur sur le même port
        def handle_error(self, request, client_address):  # navigateur fermé pendant une connexion : sans importance
            if not isinstance(sys.exc_info()[1], (ConnectionResetError, ConnectionAbortedError, BrokenPipeError)):
                super().handle_error(request, client_address)
    url = f"http://localhost:{PORT}/"
    try:
        srv = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        print(f"\nL'interface tourne déjà (port {PORT} occupé par une autre fenêtre du serveur).")
        print(f"Ouverture de {url} dans le navigateur. Vous pouvez fermer cette fenêtre-ci.")
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        return
    print(f"\nInterface : {url}\nLaissez cette fenêtre ouverte. Ctrl+C pour arrêter.")
    if "--no-browser" not in sys.argv:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
