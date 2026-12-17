// Runs every test/*.test.js against index.html.
//
// The page keeps its state in top-level `let` / `const` variables, which are not
// reachable from outside the page's own <script>. So each test file is appended to the
// end of that script and the page is loaded in jsdom (a DOM for Node, no browser needed).
// Nothing is drawn or heard here: these tests cover the rules, not the look or the sound.
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const page = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const helpers = fs.readFileSync(path.join(__dirname, "helpers.js"), "utf8");
const cut = page.lastIndexOf("</script>");
const files = fs.readdirSync(__dirname).filter(f => f.endsWith(".test.js")).sort();

let passed = 0;
let failed = 0;
for (const file of files) {
  const body = fs.readFileSync(path.join(__dirname, file), "utf8");
  const html = page.slice(0, cut) +
    `\n;(function () {\nconst results = [];\nwindow.__results = results;\n${helpers}\n${body}\nwindow.__finished = true;\n})();\n` +
    page.slice(cut);

  const pageErrors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("log", (...args) => console.log(...args));
  virtualConsole.on("jsdomError", e => {
    // jsdom has no audio or canvas; the page already copes with both being absent
    if (!/Not implemented/.test(e.message)) pageErrors.push(e.detail && e.detail.stack ? e.detail.stack : e.message);
  });
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole,
    url: "http://localhost/"
  });

  console.log(file);
  const results = dom.window.__results || [];
  for (const r of results) {
    if (r.error) {
      failed++;
      console.log(`  FAIL  ${r.name}\n        ${r.error.split("\n").join("\n        ")}`);
    } else {
      passed++;
      console.log(`  ok    ${r.name}`);
    }
  }
  if (!dom.window.__finished || pageErrors.length) {
    failed++;
    console.log(`  FAIL  ${file} did not run to the end\n        ${pageErrors.join("\n        ")}`);
  }
  dom.window.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
