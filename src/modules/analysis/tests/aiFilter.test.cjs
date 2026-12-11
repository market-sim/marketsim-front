// Module 3 (phase 8) : tests de la logique pure des ecrans de l'IA (filtre du backtest, onglets).
// Pas de lanceur de tests dans le projet : comme scripts/test-logic.cjs, on transpile les modules TypeScript purs
// avec `typescript` (deja installe) et on les execute avec node:assert. Aucune dependance ajoutee.
// Lancer depuis le dossier du front : node src/modules/analysis/tests/aiFilter.test.cjs
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ANALYSIS = path.join(__dirname, "..");
const FRONT = path.join(ANALYSIS, "..", "..", "..");
const ts = require(path.join(FRONT, "node_modules/typescript"));

/** Charge un module TypeScript du dossier analysis ; « axios » est pris dans node_modules du front. */
function load(file) {
  const js = ts.transpileModule(fs.readFileSync(path.join(ANALYSIS, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const module = { exports: {} };
  const localRequire = (name) => (name === "axios" ? require(path.join(FRONT, "node_modules/axios")) : require(name));
  new Function("require", "module", "exports", js)(localRequire, module, module.exports);
  return module.exports;
}

const ai = load("aiFilter.ts");
const tabs = load("tabs.ts");
let count = 0;
const test = (name, fn) => { fn(); count++; console.log(`ok - ${name}`); };

/** Signal synthetique. */
const sig = (signalDate, decision, probability, returnRate, extra = {}) =>
  ({ signalDate, entryDate: signalDate, exitDate: signalDate, exitReason: "SIGNAL", decision, probability, returnRate, ...extra });

const SIGNALS = [
  sig("2021-01-04", "ACCEPTER", 0.55, 0.02),
  sig("2021-02-01", "IGNORER", 0.30, -0.04, { outcome: "PERTE_EVITEE" }),
  sig("2021-03-01", "HORS_DOMAINE", undefined, 0.01, { reason: "crypto" }),
  sig("2021-04-01", "IGNORER", 0.35, 0.05, { outcome: "GAIN_MANQUE" }),
  sig("2021-05-03", "ACCEPTER", 0.41, -0.01),
  sig("2021-06-01", "IGNORER", 0.20, 0, { outcome: "RESULTAT_NUL" }),
];

test("tri par date (ordre chronologique) et filtre par decision", () => {
  const all = ai.sortSignals(SIGNALS, "ALL", { key: "signalDate", direction: "asc" });
  assert.deepStrictEqual(all.map((s) => s.signalDate), SIGNALS.map((s) => s.signalDate));
  const ignored = ai.sortSignals(SIGNALS, "IGNORER", { key: "signalDate", direction: "desc" });
  assert.deepStrictEqual(ignored.map((s) => s.signalDate), ["2021-06-01", "2021-04-01", "2021-02-01"]);
});

test("tri par probabilite : la valeur absente (hors du domaine) va en fin de liste dans les deux sens", () => {
  const desc = ai.sortSignals(SIGNALS, "ALL", { key: "probability", direction: "desc" });
  assert.deepStrictEqual(desc.map((s) => s.probability), [0.55, 0.41, 0.35, 0.30, 0.20, undefined]);
  const asc = ai.sortSignals(SIGNALS, "ALL", { key: "probability", direction: "asc" });
  assert.deepStrictEqual(asc.map((s) => s.probability), [0.20, 0.30, 0.35, 0.41, 0.55, undefined]);
});

test("tri par resultat et par decision ; egalite departagee par la date", () => {
  const byReturn = ai.sortSignals(SIGNALS, "ALL", { key: "returnRate", direction: "desc" });
  assert.deepStrictEqual(byReturn.map((s) => s.returnRate), [0.05, 0.02, 0.01, 0, -0.01, -0.04]);
  const byDecision = ai.sortSignals(SIGNALS, "ALL", { key: "decision", direction: "asc" });
  assert.deepStrictEqual(byDecision.map((s) => `${s.decision}:${s.signalDate}`), [
    "ACCEPTER:2021-01-04", "ACCEPTER:2021-05-03", "IGNORER:2021-02-01", "IGNORER:2021-04-01", "IGNORER:2021-06-01",
    "HORS_DOMAINE:2021-03-01"]);
  // l'entree n'est pas modifiee
  assert.strictEqual(SIGNALS[0].signalDate, "2021-01-04");
});

test("pagination : 25 par page, page hors limites ramenee a la derniere, liste vide = 1 page", () => {
  const items = Array.from({ length: 60 }, (_, i) => i);
  assert.deepStrictEqual(ai.paginate(items, 0, 25), { items: items.slice(0, 25), page: 0, pages: 3 });
  assert.deepStrictEqual(ai.paginate(items, 2, 25).items, items.slice(50));
  assert.strictEqual(ai.paginate(items, 9, 25).page, 2);
  assert.strictEqual(ai.paginate(items, -1, 25).page, 0);
  assert.deepStrictEqual(ai.paginate([], 0, 25), { items: [], page: 0, pages: 1 });
});

test("issues des entrees ignorees et rendements moyens par decision", () => {
  assert.deepStrictEqual(ai.ignoredOutcomes(SIGNALS), { avoided: 1, missed: 1, flat: 1 });
  assert.ok(Math.abs(ai.meanReturn(SIGNALS, "ACCEPTER") - 0.005) < 1e-12);
  assert.ok(Math.abs(ai.meanReturn(SIGNALS, "IGNORER") - 0.01 / 3) < 1e-12);
  assert.strictEqual(ai.meanReturn([], "ACCEPTER"), null);
});

test("courbes : la courbe sans filtre n'est affichee que si elle est alignee sur les dates", () => {
  const rows = ai.curveRows(["d1", "d2"], [100, 110], [100, 105], [100, 120]);
  assert.deepStrictEqual(rows, [
    { date: "d1", filtered: 100, unfiltered: 100, buyHold: 100 },
    { date: "d2", filtered: 110, unfiltered: 120, buyHold: 105 }]);
  assert.ok(ai.curveRows(["d1", "d2"], [1, 2], [1, 2], [1]).every((r) => r.unfiltered === null), "longueur differente");
  assert.ok(ai.curveRows(["d1"], [1], [1], undefined).every((r) => r.unfiltered === null), "ancien backtest");
});

test("textes : probabilite et contribution", () => {
  assert.strictEqual(ai.probabilityText(0.40893516099390276), "40.9 %");
  assert.strictEqual(ai.probabilityText(undefined), "—");
  assert.strictEqual(ai.contributionText(0.41234), "+0.412");
  assert.strictEqual(ai.contributionText(-0.0871), "−0.087");
  assert.strictEqual(ai.contributionText(0), "0.000");
});

test("erreur du service IA : 503 avec « Service IA » seulement", () => {
  const err = (status, message) => ({ isAxiosError: true, response: { status, data: { message } } });
  assert.strictEqual(ai.isIaUnavailable(err(503, "Service IA arrêté : lancez ai-services/module3/start-ia.bat")), true);
  assert.strictEqual(ai.isIaUnavailable(err(503, "Le service IA ne répond pas : délai de lecture dépassé")), true);
  assert.strictEqual(ai.isIaUnavailable(err(503, "La SEC ne répond pas")), false, "autre 503");
  assert.strictEqual(ai.isIaUnavailable(err(400, "Service IA")), false);
  assert.strictEqual(ai.isIaUnavailable(new Error("x")), false);
});

test("onglets : l'administration n'existe que pour un ADMIN, ?tab=admin ramene sinon a l'analyse technique", () => {
  assert.ok(tabs.visibleTabIds("ADMIN").includes("admin"));
  for (const role of ["USER", "TRADER", undefined, null, "admin"]) {
    assert.ok(!tabs.visibleTabIds(role).includes("admin"), String(role));
    assert.strictEqual(tabs.resolveTab("admin", role), "technique", String(role));
  }
  assert.strictEqual(tabs.resolveTab("admin", "ADMIN"), "admin");
  assert.strictEqual(tabs.resolveTab("backtest", "USER"), "backtest");
  assert.strictEqual(tabs.resolveTab("inconnu", "ADMIN"), "technique");
  assert.strictEqual(tabs.visibleTabIds("USER").length, 6);
});

test("sections de l'administration : « research » reconnue, defaut = parametres par defaut", () => {
  assert.strictEqual(tabs.resolveAdminSection("research"), "research");
  assert.strictEqual(tabs.resolveAdminSection("cache"), "cache");
  assert.strictEqual(tabs.resolveAdminSection(null), "defaults");
  assert.strictEqual(tabs.resolveAdminSection("autre"), "defaults");
});

console.log(`\n${count} tests de logique du module 3 : tous passent.`);
