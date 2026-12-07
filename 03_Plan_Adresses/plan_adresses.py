# -*- coding: utf-8 -*-
"""Plan d'adressage de groupe commun aux 4 sous-projets KNX (Schneider Electric).
Génère :
  - plan_adresses_groupe.xml : fichier d'import ETS5 (Adresses de groupe > Importer)
  - plan_adresses_groupe.csv : tableau pour le rapport
"""
import csv, os
from xml.sax.saxutils import quoteattr

HERE = os.path.dirname(os.path.abspath(__file__))

# (principal, nom) -> [(intermédiaire, nom, [(sous, nom, DPT, sous-projet émetteur/récepteur)])]
PLAN = [
 (0, "Général", [
   (0, "Commandes centrales", [
     (1, "Tout éteint", "DPST-1-1", "SP1, SP4"),
     (2, "Tous volets Montée/Descente", "DPST-1-8", "SP2, SP4"),
     (3, "Tous volets Stop", "DPST-1-7", "SP2, SP4"),
     (4, "Scène maison (Arrivée/Départ/Nuit)", "DPST-17-1", "SP1, SP2, SP4"),
     (5, "Mode HVAC maison", "DPST-20-102", "SP3, SP4"),
     (6, "Présence séjour", "DPST-1-18", "SP3, SP4"),
   ]),
   (1, "Capteurs", [
     (1, "Contact porte-fenêtre séjour", "DPST-1-19", "SP3, SP4"),
     (2, "Contact fenêtre chambre", "DPST-1-19", "SP3, SP4"),
     (3, "Luminosité séjour", "DPST-9-4", "SP4"),
   ]),
 ]),
 (1, "Éclairage", [
   (0, "Cuisine", [
     (0, "Cuisine plafonnier ON/OFF", "DPST-1-1", "SP1, SP4"),
     (1, "Cuisine plafonnier état", "DPST-1-1", "SP1, SP4"),
     (2, "Cuisine plan de travail ON/OFF", "DPST-1-1", "SP1"),
     (3, "Cuisine plan de travail état", "DPST-1-1", "SP1"),
   ]),
   (1, "Toilettes", [
     (0, "Toilettes plafonnier ON/OFF", "DPST-1-1", "SP1"),
     (1, "Toilettes plafonnier état", "DPST-1-1", "SP1, SP4"),
     (2, "Toilettes miroir ON/OFF", "DPST-1-1", "SP1"),
     (3, "Toilettes miroir état", "DPST-1-1", "SP1"),
   ]),
   (2, "Séjour", [
     (0, "Séjour plafonnier ON/OFF", "DPST-1-1", "SP1, SP4"),
     (1, "Séjour plafonnier état", "DPST-1-1", "SP1, SP4"),
     (2, "Séjour plafonnier variation", "DPST-3-7", "SP1"),
     (3, "Séjour plafonnier valeur %", "DPST-5-1", "SP1, SP4"),
     (4, "Séjour plafonnier état valeur", "DPST-5-1", "SP1, SP4"),
     (5, "Séjour appliques ON/OFF", "DPST-1-1", "SP1, SP4"),
     (6, "Séjour appliques état", "DPST-1-1", "SP1, SP4"),
   ]),
   (3, "Chambre", [
     (0, "Chambre plafonnier ON/OFF", "DPST-1-1", "SP1, SP4"),
     (1, "Chambre plafonnier état", "DPST-1-1", "SP1, SP4"),
     (2, "Chambre plafonnier variation", "DPST-3-7", "SP1"),
     (3, "Chambre plafonnier valeur %", "DPST-5-1", "SP1, SP4"),
     (4, "Chambre plafonnier état valeur", "DPST-5-1", "SP1, SP4"),
     (5, "Chambre chevets ON/OFF", "DPST-1-1", "SP1"),
     (6, "Chambre chevets état", "DPST-1-1", "SP1"),
   ]),
   (4, "Véranda", [
     (0, "Véranda éclairage extérieur ON/OFF", "DPST-1-1", "SP1, SP4"),
     (1, "Véranda éclairage extérieur état", "DPST-1-1", "SP1, SP4"),
   ]),
 ]),
 (2, "Volets roulants", [
   (r, name, [
     (0, f"{name} volet Montée/Descente", "DPST-1-8", "SP2, SP4"),
     (1, f"{name} volet Stop/Lamelles", "DPST-1-7", "SP2, SP4"),
     (2, f"{name} volet position %", "DPST-5-1", "SP2, SP4"),
     (3, f"{name} volet état position", "DPST-5-1", "SP2, SP4"),
   ]) for r, name in [(0, "Cuisine"), (1, "Toilettes"), (2, "Séjour Ouest"), (3, "Séjour Sud"), (4, "Chambre")]
 ]),
 (3, "Chauffage", [
   (r, name, [
     (0, f"{name} température mesurée", "DPST-9-1", "SP3, SP4"),
     (1, f"{name} consigne de base", "DPST-9-1", "SP3, SP4"),
     (2, f"{name} consigne actuelle", "DPST-9-1", "SP3, SP4"),
     (3, f"{name} grandeur de commande vanne", "DPST-5-1", "SP3"),
     (4, f"{name} mode HVAC", "DPST-20-102", "SP3, SP4"),
   ]) for r, name in [(0, "Séjour"), (1, "Chambre"), (2, "Salle d'eau")]
 ]),
 (4, "Fonctions complémentaires", [
   (0, "Véranda et ventilation", [
     (0, "Prise commandée véranda ON/OFF", "DPST-1-1", "SP4"),
     (1, "Prise commandée véranda état", "DPST-1-1", "SP4"),
     (2, "VMC salle d'eau ON/OFF", "DPST-1-1", "SP2"),
     (3, "VMC salle d'eau état", "DPST-1-1", "SP2"),
   ]),
 ]),
]


def ga_int(m, mi, s):
    return (m << 11) | (mi << 8) | s


def main():
    x = ['<?xml version="1.0" encoding="utf-8"?>',
         '<GroupAddress-Export xmlns="http://knx.org/xml/ga-export/01">']
    rows = []
    for m, mname, mids in PLAN:
        x.append(f'  <GroupRange Name={quoteattr(mname)} RangeStart="{max(1, m << 11)}" RangeEnd="{(m << 11) + 2047}">')
        for mi, miname, subs in mids:
            x.append(f'    <GroupRange Name={quoteattr(miname)} RangeStart="{max(1, ga_int(m, mi, 0))}" RangeEnd="{ga_int(m, mi, 255)}">')
            for s, sname, dpt, sp in subs:
                addr = f"{m}/{mi}/{s}"
                x.append(f'      <GroupAddress Name={quoteattr(sname)} Address="{addr}" DPTs="{dpt}" Description={quoteattr("Utilisée par " + sp)} />')
                rows.append([addr, mname, miname, sname, dpt.replace("DPST-", "").replace("-", ".", 1).replace("-", "."), sp])
            x.append('    </GroupRange>')
        x.append('  </GroupRange>')
    x.append('</GroupAddress-Export>')
    with open(os.path.join(HERE, "plan_adresses_groupe.xml"), "w", encoding="utf-8") as f:
        f.write("\n".join(x) + "\n")
    with open(os.path.join(HERE, "plan_adresses_groupe.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Adresse", "Groupe principal", "Groupe intermédiaire", "Nom", "DPT", "Sous-projets"])
        w.writerows(rows)
    print(len(rows), "adresses de groupe")


if __name__ == "__main__":
    main()
