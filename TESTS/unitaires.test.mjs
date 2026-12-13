import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import vm from "node:vm";

// Tests ciblés sur les fonctions réelles du module d'accueil COACH.
const racine = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const code = readFileSync(resolve(racine, "ESPACE-COACH/accueil-coach.js"), "utf8");

function chargerPresentation() {
  const message = { children: [], replaceChildren(...enfants) { this.children = enfants; } };
  const statut = { textContent: "" };
  const document = {
    getElementById(id) {
      return { "message-accueil-coach": message, "mention-statut-membre": statut }[id] ?? null;
    },
    createElement(tagName) { return { tagName, style: {}, textContent: "" }; },
    createTextNode(texte) { return { type: "texte", textContent: texte }; }
  };
  const debut = code.indexOf("  function presenterCompte(session) {");
  const fin = code.indexOf("  async function afficherMenuCoach()", debut);
  assert.ok(debut >= 0 && fin > debut, "Présentation de compte COACH introuvable");
  const contexte = { document };
  vm.runInNewContext(code.slice(debut, fin) + "\nglobalThis.presenter = presenterCompte;", contexte);
  return { presenter: contexte.presenter, message, statut };
}

function chargerConstructionUrl() {
  const ligne = code.split(/\r?\n/).find(l => l.trim().startsWith("const construireUrl = "));
  assert.ok(ligne, "Constructeur d'URL COACH introuvable");
  const contexte = {};
  vm.runInNewContext(ligne + "\nglobalThis.construire = construireUrl;", contexte);
  return contexte.construire;
}

test("COACH : le prénom du coach est prioritaire et affiché en texte", () => {
  const { presenter, message, statut } = chargerPresentation();
  presenter({ prenomcoach: "  Camille  ", prenom: "Autre" });
  assert.equal(message.children[0].textContent, "Votre compte La Clé du Parc");
  assert.equal(message.children[2].textContent, "Bonjour Camille");
  assert.equal(message.children[2].tagName, "span");
  assert.equal(statut.textContent, "ESPACE COACH");
});

test("COACH : le prénom secondaire et l'absence de prénom sont traités", () => {
  const { presenter, message } = chargerPresentation();
  presenter({ prenom: "Alex" });
  assert.equal(message.children[2].textContent, "Bonjour Alex");
  presenter({});
  assert.equal(message.children[2].textContent, "Bonjour");
});

test("COACH : le prénom ne dépasse pas 60 caractères et reste du texte", () => {
  const { presenter, message } = chargerPresentation();
  presenter({ prenomcoach: "<script>" + "A".repeat(90) });
  assert.equal(message.children[2].textContent, "Bonjour " + ("<script>" + "A".repeat(90)).slice(0, 60));
  assert.equal(Object.hasOwn(message.children[2], "innerHTML"), false);
});

test("COACH : les URL sont assemblées sans doubles séparateurs", () => {
  const url = chargerConstructionUrl();
  assert.equal(url("https://coach.example///", "//ESPACE-COACH/accueil-coach.html"), "https://coach.example/ESPACE-COACH/accueil-coach.html");
  assert.equal(url("", "ESPACE-COACH/accueil-coach.html"), "/ESPACE-COACH/accueil-coach.html");
});
