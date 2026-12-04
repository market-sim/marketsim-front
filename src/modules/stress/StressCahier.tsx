import { useState } from "react";
import { SectionHeader } from "../../shared/ui";

const STYLE = `
.cahier{font-family:Arial,Helvetica,sans-serif;color:#111 !important;background:#fff !important;line-height:1.5;font-size:13px}.cahier *{color:#111 !important}.cahier th{color:#111 !important}.cahier code{color:#0f172a !important}.cahier .note *{color:#78350f !important}
.cahier h1{font-size:22px;margin:0 0 4px}
.cahier h2{font-size:16px;margin:22px 0 6px;border-bottom:2px solid #2563eb;padding-bottom:3px}
.cahier h3{font-size:13px;margin:12px 0 4px}
.cahier table{border-collapse:collapse;width:100%;margin:6px 0}
.cahier th,.cahier td{border:1px solid #cbd5e1;padding:5px 8px;text-align:left;vertical-align:top}
.cahier th{background:#eff6ff}
.cahier code{background:#f1f5f9;padding:1px 4px;border-radius:3px}
.cahier .note{background:#fffbeb;border:1px solid #fcd34d;padding:8px;border-radius:6px;margin:8px 0}
.cahier ul{margin:4px 0 4px 18px;padding:0}
`;

const BODY = `
<div class="cahier">
<h1>Cahier de calcul du module M7 : Stress Testing bancaire</h1>
<div>Projet MarketSim AI, moteur <b>PEDAGOGICAL_V1</b></div>
<div class="note"><b>Avertissement.</b> Tous les paramètres et seuils de ce document sont des hypothèses pédagogiques internes au simulateur. Ils ne constituent pas des seuils réglementaires officiels de la BCT ou de Bâle. Les banques sont fictives.</div>

<h2>1. Objectif</h2>
<p>Appliquer un scénario de crise (choc sur le PIB, les taux d'intérêt et le crédit) à une banque simulée, puis mesurer l'effet sur trois ratios : solvabilité (CET1), liquidité à 30 jours (LCR) et financement stable (NSFR). Le verdict final est PASS, WARN ou FAIL.</p>

<h2>2. Données d'entrée</h2>
<table>
<tr><th>Donnée</th><th>Signification</th></tr>
<tr><td>Fonds propres de base (CET1)</td><td>Capital de meilleure qualité qui absorbe les pertes</td></tr>
<tr><td>Actifs pondérés par le risque (RWA)</td><td>Actifs de la banque pondérés selon leur risque</td></tr>
<tr><td>Actifs liquides de haute qualité (HQLA)</td><td>Actifs vendables immédiatement en cas de crise</td></tr>
<tr><td>Sorties nettes de trésorerie à 30 jours</td><td>Argent qui sort moins argent qui entre sur 30 jours</td></tr>
<tr><td>Financement stable disponible (ASF)</td><td>Ressources stables de la banque (dépôts durables, capital)</td></tr>
<tr><td>Financement stable requis (RSF)</td><td>Financement stable exigé par les actifs détenus</td></tr>
<tr><td>Exposition au moment du défaut (EAD)</td><td>Montant exposé au risque de défaut</td></tr>
<tr><td>Probabilité de défaut (PD)</td><td>Part des emprunteurs qui ne remboursent pas (0 à 1)</td></tr>
<tr><td>Perte en cas de défaut (LGD)</td><td>Part du prêt perdue en cas de défaut (0 à 1)</td></tr>
<tr><td>Portefeuille obligataire et duration modifiée</td><td>Sensibilité de la valeur des obligations aux taux</td></tr>
<tr><td>Réserve de partage des profits</td><td>Réserve absorbant les pertes de marge (jeu Profit Sharing)</td></tr>
<tr><td>Ratio de prêts non performants (NPL)</td><td>Saisi mais non utilisé par PEDAGOGICAL_V1</td></tr>
</table>

<h2>3. Paramètres du scénario</h2>
<p>Chaque scénario fournit un choc de PIB (%), un choc de taux (points de %) et un choc de crédit (%), plus une sévérité. Seuls les chocs défavorables (négatifs) de PIB et de crédit sont retenus : <code>adverse = max(-choc, 0) / 100</code>.</p>
<table>
<tr><th>Sévérité</th><th>Multiplicateur m</th><th>Décote HQLA</th><th>Hausse des sorties 30 j</th><th>Hausse du RSF</th></tr>
<tr><td>MODERATE</td><td>1</td><td>2 %</td><td>5 %</td><td>2 %</td></tr>
<tr><td>HIGH</td><td>1,25</td><td>5 %</td><td>10 %</td><td>5 %</td></tr>
<tr><td>SEVERE</td><td>1,5</td><td>10 %</td><td>20 %</td><td>10 %</td></tr>
<tr><td>EXTREME</td><td>2</td><td>15 %</td><td>30 %</td><td>15 %</td></tr>
</table>

<h2>4. Formules du moteur</h2>
<h3>4.1 Risque de crédit</h3>
<ul>
<li><code>PD après = min(45 %, PD + m × (0,50 × PIB adverse + 0,05 × crédit adverse))</code></li>
<li><code>LGD après = min(80 %, LGD + m × 0,40 × PIB adverse)</code></li>
<li><code>Perte attendue = PD × LGD × EAD</code></li>
<li><code>Perte de crédit = max(perte attendue après - perte attendue avant, 0)</code></li>
</ul>
<h3>4.2 Risque de taux (jeu INTEREST_BOOK uniquement)</h3>
<ul>
<li><code>Variation de valeur = - duration × (choc de taux / 100) × portefeuille obligataire</code></li>
<li><code>Perte de taux = max(- variation de valeur, 0)</code> : une baisse de taux ne crée aucun gain dans le modèle (choix prudent).</li>
</ul>
<h3>4.3 Risque de marge (jeu PROFIT_SHARING uniquement)</h3>
<ul>
<li><code>Pression = m × (2 × PIB adverse + 0,5 × crédit adverse)</code></li>
<li><code>Perte de marge = réserve × min(1, pression)</code></li>
</ul>
<p>Les deux jeux de contraintes sont exclusifs : une banque subit soit la perte de taux, soit la perte de marge, jamais les deux.</p>
<h3>4.4 Capital et actifs pondérés</h3>
<ul>
<li><code>Capital après = CET1 - perte de crédit - (perte de taux ou perte de marge)</code></li>
<li><code>RWA après = RWA × (1 + 2 × (PD après - PD avant))</code></li>
</ul>
<h3>4.5 Les trois ratios</h3>
<ul>
<li><code>CET1 = capital / RWA × 100</code> (après stress : capital après / RWA après)</li>
<li><code>LCR = HQLA / sorties nettes 30 j × 100</code> (après : HQLA × (1 - décote) / (sorties × (1 + hausse)))</li>
<li><code>NSFR = ASF / RSF × 100</code> (après : ASF / (RSF × (1 + hausse)))</li>
</ul>

<h2>5. Règles de décision</h2>
<table>
<tr><th>Ratio</th><th>FAIL si</th><th>WARN si</th><th>PASS si</th></tr>
<tr><td>CET1</td><td>&lt; 8 %</td><td>&lt; 10 %</td><td>&ge; 10 %</td></tr>
<tr><td>LCR</td><td>&lt; 100 %</td><td>&lt; 110 %</td><td>&ge; 110 %</td></tr>
<tr><td>NSFR</td><td>&lt; 100 %</td><td>&lt; 105 %</td><td>&ge; 105 %</td></tr>
</table>
<p><b>Règle de décision (principe du maillon faible).</b> Le pire des trois ratios décide du verdict, dans cet ordre :</p>
<ul>
<li><b>FAIL</b> : au moins un ratio est strictement inférieur à son seuil FAIL (CET1 &lt; 8 %, LCR &lt; 100 % ou NSFR &lt; 100 %). Les deux autres ratios, même excellents, ne compensent pas.</li>
<li><b>WARN</b> : sinon, au moins un ratio est strictement inférieur à son seuil WARN (CET1 &lt; 10 %, LCR &lt; 110 % ou NSFR &lt; 105 %).</li>
<li><b>PASS</b> : sinon, c'est-à-dire si les trois ratios atteignent leur seuil WARN en même temps (CET1 &ge; 10 %, LCR &ge; 110 % et NSFR &ge; 105 %).</li>
</ul>
<p>Les comparaisons sont strictes : un ratio exactement égal à un seuil ne le franchit pas (CET1 = 8,00 % n'est pas un FAIL, CET1 = 10,00 % n'est pas un WARN).</p>
<table>
<tr><th>CET1</th><th>LCR</th><th>NSFR</th><th>Verdict</th><th>Raison</th></tr>
<tr><td>7 %</td><td>150 %</td><td>120 %</td><td>FAIL</td><td>CET1 &lt; 8 %</td></tr>
<tr><td>9 %</td><td>150 %</td><td>120 %</td><td>WARN</td><td>CET1 &lt; 10 %, aucun seuil FAIL franchi</td></tr>
<tr><td>12 %</td><td>105 %</td><td>120 %</td><td>WARN</td><td>LCR &lt; 110 %</td></tr>
<tr><td>12 %</td><td>95 %</td><td>120 %</td><td>FAIL</td><td>LCR &lt; 100 %</td></tr>
<tr><td>12 %</td><td>150 %</td><td>120 %</td><td>PASS</td><td>aucun seuil franchi</td></tr>
</table>

<h2>6. Exemple chiffré : banque solide sous COVID-19</h2>
<p>Banque : CET1 = 180, RWA = 1 000, HQLA = 400, sorties = 200, ASF = 900, RSF = 650, EAD = 500, PD = 3 %, LGD = 45 %. Scénario COVID : SEVERE (m = 1,5), PIB -3,8 %, crédit -25 %, taux -1,5 point.</p>
<table>
<tr><th>Étape</th><th>Calcul</th><th>Résultat</th></tr>
<tr><td>Variation de PD</td><td>1,5 × (0,50 × 0,038 + 0,05 × 0,25)</td><td>+4,725 points</td></tr>
<tr><td>PD après</td><td>3 % + 4,725 points</td><td>7,725 %</td></tr>
<tr><td>LGD après</td><td>45 % + 1,5 × 0,40 × 3,8 %</td><td>47,28 %</td></tr>
<tr><td>Perte attendue avant</td><td>0,03 × 0,45 × 500</td><td>6,75</td></tr>
<tr><td>Perte attendue après</td><td>0,07725 × 0,4728 × 500</td><td>18,26</td></tr>
<tr><td>Perte de crédit</td><td>18,26 - 6,75</td><td>11,51</td></tr>
<tr><td>Perte de taux</td><td>taux en baisse : aucune perte</td><td>0</td></tr>
<tr><td>Capital après</td><td>180 - 11,51</td><td>168,49</td></tr>
<tr><td>RWA après</td><td>1 000 × (1 + 2 × 0,04725)</td><td>1 094,5</td></tr>
<tr><td>CET1 après</td><td>168,49 / 1 094,5</td><td>15,39 %</td></tr>
<tr><td>LCR après</td><td>400 × 0,90 / (200 × 1,20)</td><td>150 %</td></tr>
<tr><td>NSFR après</td><td>900 / (650 × 1,10)</td><td>125,87 %</td></tr>
<tr><td>Verdict</td><td>aucun seuil WARN franchi</td><td>PASS</td></tr>
</table>

<h2>7. Partie intelligence artificielle</h2>
<p>Un arbre de décision (modèle ML_SURROGATE_V1) a été entraîné à imiter le moteur : 20 000 banques aléatoires, verdicts calculés par les formules ci-dessus, 80 % pour l'entraînement et 20 % pour le test. Précision mesurée sur 4 000 banques jamais vues : 91,4 %. Il sert à la prédiction instantanée et à l'analyse « et si ? ». Le moteur déterministe reste la référence.</p>

<h2>8. Limites assumées</h2>
<ul>
<li>Paramètres et seuils pédagogiques, non réglementaires ; banques et scénarios fictifs.</li>
<li>Le ratio NPL est saisi mais n'est pas utilisé par le moteur.</li>
<li>Une baisse de taux ne génère aucun gain de valorisation.</li>
<li>Le jeu Profit Sharing ignore le risque de taux.</li>
<li>L'IA n'a aucune donnée réelle derrière elle, se trompe davantage sur WARN, et ses classes d'entraînement sont déséquilibrées (beaucoup plus de FAIL).</li>
<li>Le moteur est déterministe : même banque, même scénario, même résultat.</li>
</ul>
</div>
`;

export default function StressCahier() {
  const [open, setOpen] = useState(false);

  const printPdf = () => {
    const w = window.open("", "_blank");
    if (!w) {
      alert("Autorise les fenêtres pop-up pour générer le PDF.");
      return;
    }
    w.document.write(
      '<!doctype html><html><head><meta charset="utf-8"><title>Cahier de calcul M7</title><style>' +
        STYLE +
        "body{margin:24px}</style></head><body>" +
        BODY +
        "</body></html>"
    );
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  };

  return (
    <div className="mt-6">
      <SectionHeader title="Cahier de calcul : règles et formules du moteur" />
      <div className="rounded-xl border border-border bg-card p-5">
        <p className="mb-4 text-sm text-muted-foreground">
          Document de référence : données d’entrée, formules, règles PASS / WARN / FAIL, exemple chiffré complet et limites assumées.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            {open ? "Masquer le cahier" : "Afficher le cahier"}
          </button>
          <button
            onClick={printPdf}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Télécharger en PDF
          </button>
        </div>
        {open && (
          <div className="cahier-paper mt-5 rounded-lg border border-border p-5" style={{ background: "#ffffff", color: "#111111" }}>
            <style>{STYLE}</style>
            <div dangerouslySetInnerHTML={{ __html: BODY }} />
          </div>
        )}
      </div>
    </div>
  );
}