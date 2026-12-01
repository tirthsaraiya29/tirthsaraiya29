import { readFile, rename, writeFile } from "node:fs/promises";

const runId = process.env.GITHUB_RUN_ID;
const runAttempt = process.env.GITHUB_RUN_ATTEMPT ?? "1";

const isNumeric = (value) =>
  typeof value === "string" && /^[0-9]+$/.test(value);

if (!isNumeric(runId)) {
  throw new Error("GITHUB_RUN_ID must be a numeric workflow run ID.");
}

if (!isNumeric(runAttempt)) {
  throw new Error("GITHUB_RUN_ATTEMPT must be a numeric workflow run attempt.");
}

const readmePath = "README.md";
const temporaryPath = `${readmePath}.tmp`;
const startMarker = "<!-- GENERATED_STATS_CARDS:START -->";
const endMarker = "<!-- GENERATED_STATS_CARDS:END -->";

const readme = await readFile(readmePath, "utf8");
const startCount = readme.split(startMarker).length - 1;
const endCount = readme.split(endMarker).length - 1;

if (startCount !== 1 || endCount !== 1) {
  throw new Error(
    `Expected exactly one statistics marker pair; found ${startCount} start and ${endCount} end markers.`,
  );
}

const start = readme.indexOf(startMarker);
const end = readme.indexOf(endMarker);

if (end <= start) {
  throw new Error("The generated statistics markers are missing or out of order.");
}

const cacheKey = `${runId}-${runAttempt}`;
const block = `${startMarker}
  <img height="170" src="./profile/stats.svg?v=${cacheKey}" alt="GitHub statistics" />
  <img height="170" src="./profile/top-langs.svg?v=${cacheKey}" alt="Most used languages" />
  ${endMarker}`;

const updated =
  readme.slice(0, start) +
  block +
  readme.slice(end + endMarker.length);

if (updated === readme) {
  console.log("README statistics image URLs already use this workflow run.");
} else {
  await writeFile(temporaryPath, updated, "utf8");
  await rename(temporaryPath, readmePath);
  console.log(`Updated README image cache-buster to workflow run ${cacheKey}.`);
}
