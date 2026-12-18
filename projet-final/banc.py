"""Banc de test : python3 banc.py depuis projet-final, puis ouvrir le port 8790 du Codespace (privé)."""
import json
import subprocess
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ICI = Path(__file__).resolve().parent
PRESENTATION = ICI.parent / "tp02-terraform-socle" / "site" / "presentation.html"
PORT = 8790
ACTIONS = ("email", "alarme", "tache", "coupure", "retablir")


def sh(*cmd):
    r = subprocess.run(cmd, cwd=ICI, capture_output=True, text=True, timeout=60)
    if r.returncode:
        raise RuntimeError((r.stderr or r.stdout).strip()[-300:] or f"{cmd[0]} a échoué")
    return r.stdout


def aws(*args):
    return json.loads(sh("aws", *args, "--output", "json") or "null")


CLUSTER, SERVICE, _TOPIC, _ALARM, DB, _MIN = sh("terraform", "output", "-raw", "demo_env").split()
ALB = sh("terraform", "output", "-raw", "alb_url").strip()
etat = {"service": None, "taches": [], "alarmes": [], "base": None, "erreur": None, "journal": []}


def suivre():
    tour = 0
    while True:
        try:
            svc = aws("ecs", "describe-services", "--cluster", CLUSTER, "--services", SERVICE, "--query",
                      "services[0].{voulues:desiredCount,en_cours:runningCount,en_attente:pendingCount,"
                      "evenements:events[:3].[createdAt,message]}")
            arns = aws("ecs", "list-tasks", "--cluster", CLUSTER, "--service-name", SERVICE, "--query", "taskArns")
            arns += aws("ecs", "list-tasks", "--cluster", CLUSTER, "--service-name", SERVICE,
                        "--desired-status", "STOPPED", "--query", "taskArns")
            taches = aws("ecs", "describe-tasks", "--cluster", CLUSTER, "--tasks", *arns[:100], "--query",
                         "tasks[?lastStatus!='STOPPED'].{arn:taskArn,zone:availabilityZone,"
                         "statut:lastStatus,voulu:desiredStatus}") if arns else []
            alarmes = aws("cloudwatch", "describe-alarms", "--alarm-name-prefix", CLUSTER,
                          "--alarm-types", "MetricAlarm", "CompositeAlarm", "--query",
                          "[MetricAlarms[].[AlarmName,StateValue], CompositeAlarms[].[AlarmName,StateValue]][]")
            etat.update(service=svc, taches=taches, alarmes=alarmes, erreur=None)
        except Exception as e:
            etat["erreur"] = str(e)
        if tour % 15 == 0:
            try:
                etat["base"] = aws("rds", "describe-db-instances", "--db-instance-identifier", DB, "--query",
                                   "DBInstances[0].{statut:DBInstanceStatus,zone:AvailabilityZone,"
                                   "retention:BackupRetentionPeriod,restaurable:LatestRestorableTime}")
            except Exception:
                etat["base"] = None
        tour += 1
        time.sleep(1)


class Banc(BaseHTTPRequestHandler):
    def repondre(self, code, corps, type_="application/json; charset=utf-8"):
        if not isinstance(corps, bytes):
            corps = json.dumps(corps, default=str).encode()
        self.send_response(code)
        self.send_header("Content-Type", type_)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def do_GET(self):
        if self.path.startswith("/?api=health"):
            try:
                with urllib.request.urlopen(ALB + "/?api=health", timeout=1.3) as r:
                    return self.repondre(r.status, r.read())
            except urllib.error.HTTPError as e:
                return self.repondre(e.code, e.read())
            except Exception:
                return self.repondre(502, {"erreur": "ALB injoignable"})
        if self.path.split("?")[0] in ("/", "/presentation.html"):
            return self.repondre(200, PRESENTATION.read_bytes(), "text/html; charset=utf-8")
        if self.path == "/api/etat":
            return self.repondre(200, dict(etat, cluster=CLUSTER, alb=ALB))
        self.repondre(404, {"erreur": "introuvable"})

    def do_POST(self):
        nom = self.path.removeprefix("/api/action/")
        # une autre origine ne peut pas poser cet en-tête sans CORS : bloque les clics forgés
        if self.headers.get("X-Banc") != "1" or nom not in ACTIONS:
            return self.repondre(403, {"erreur": "refusé"})
        try:
            r = subprocess.run(["./demo.sh", nom], cwd=ICI, capture_output=True, text=True, timeout=90)
            ok, sortie = r.returncode == 0, (r.stdout + r.stderr).strip()
        except subprocess.TimeoutExpired:
            ok, sortie = False, "délai dépassé"
        etat["journal"] = [{"t": time.time(), "action": nom, "ok": ok, "sortie": sortie[-600:]}] + etat["journal"][:9]
        self.repondre(200 if ok else 500, {"ok": ok, "sortie": sortie})

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    threading.Thread(target=suivre, daemon=True).start()
    print(f"Banc de test : port {PORT} (onglet Ports du Codespace) ou http://127.0.0.1:{PORT}/#12 ; Ctrl+C pour arrêter")
    try:
        ThreadingHTTPServer(("127.0.0.1", PORT), Banc).serve_forever()
    except KeyboardInterrupt:
        pass
