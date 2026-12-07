import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createSampleModel } from "../fixtures/report-sample.mjs";
import { renderDetailedReport } from "../src/report-html.mjs";
const destination = fileURLToPath(new URL("../../public/reports-sample.html", import.meta.url));
await writeFile(destination, renderDetailedReport(createSampleModel()).replace("</head>", '<link rel="stylesheet" href="./typography.css?v=20261207-type1"></head>'), "utf8");
console.log("보고서 샘플 생성 완료");
