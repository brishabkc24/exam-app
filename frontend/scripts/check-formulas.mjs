// Checks that every formula in the question files can be drawn by KaTeX,
// the library the app uses. A formula is whatever sits between two dollar signs.
//
//   node frontend/scripts/check-formulas.mjs               every file in backend/seed/questions
//   node frontend/scripts/check-formulas.mjs FILE [FILE]   only these files
//
// Exit code 1 means at least one formula would show as an error in the app.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import katex from "katex";

const folder = resolve(dirname(fileURLToPath(import.meta.url)), "../../backend/seed/questions");
const files =
  process.argv.length > 2
    ? process.argv.slice(2)
    : readdirSync(folder)
        .filter((name) => name.endsWith(".json"))
        .sort()
        .map((name) => join(folder, name));

let formulas = 0;
let problems = 0;
const complain = (file, number, where, message) => {
  problems += 1;
  console.log(`PROBLEM ${file.split(/[\\/]/).pop()}, question ${number}, ${where}: ${message}`);
};

for (const file of files) {
  const questions = JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""));
  questions.forEach((question, index) => {
    const parts = [
      ["the question", question.text ?? ""],
      ["the explanation", question.explanation ?? ""],
      ...(question.options ?? []).map((option, place) => [`option ${"ABCD"[place]}`, option]),
    ];
    for (const [where, text] of parts) {
      const pieces = String(text).split("$");
      if (pieces.length % 2 === 0) {
        complain(file, index + 1, where, "a $ is not closed");
        continue;
      }
      for (let at = 1; at < pieces.length; at += 2) {
        formulas += 1;
        if (!pieces[at].trim()) {
          complain(file, index + 1, where, "an empty formula ($$)");
          continue;
        }
        try {
          katex.renderToString(pieces[at], { throwOnError: true, strict: false });
        } catch (error) {
          complain(file, index + 1, where, `${pieces[at]}  ->  ${error.message}`);
        }
      }
    }
  });
}

console.log(`${formulas} formula(s) in ${files.length} file(s), ${problems} problem(s)`);
process.exit(problems ? 1 : 0);
