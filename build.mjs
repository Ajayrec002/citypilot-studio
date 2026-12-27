import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

const template = readFileSync("src/index.template.html", "utf8");
const marker = "/*__BUNDLE__*/";
if (template.split(marker).length !== 2) throw new Error("Expected one script placeholder");
const bundle = await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  format: "iife",
  legalComments: "inline",
  write: false,
});
const script = bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const attribution = readFileSync("THREE-LICENSE.txt", "utf8").trim();
const html = template
  .replace(marker, () => script)
  .replace("</head>", () => "<!--\n" + attribution + "\n-->\n</head>");
writeFileSync("CityPilot-Studio.html", html);
