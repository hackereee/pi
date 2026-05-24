import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { DEFAULT_OUTPUT_DIR, parseArgs, writeLearningNote } from "./write-learning-note.mjs";

const scriptPath = fileURLToPath(new URL("./write-learning-note.mjs", import.meta.url));

test("parseArgs requires a note name and body", () => {
	assert.throws(() => parseArgs([]), /note name/);
	assert.throws(() => parseArgs(["architecture"]), /body/);
});

test("parseArgs uses the default output directory", () => {
	assert.deepEqual(parseArgs(["architecture", "Use small modules."]), {
		body: "Use small modules.",
		outputDir: DEFAULT_OUTPUT_DIR,
		shouldShowHelp: false,
		title: "architecture",
	});
});

test("parseArgs accepts a custom output directory and joins body words", () => {
	assert.deepEqual(parseArgs(["--dir", "/tmp/notes", "architecture", "Use", "small", "modules."]), {
		body: "Use small modules.",
		outputDir: "/tmp/notes",
		shouldShowHelp: false,
		title: "architecture",
	});
});

test("writeLearningNote creates a markdown note and avoids overwriting existing files", async () => {
	const outputDir = await mkdtemp(join(tmpdir(), "pi-learning-notes-"));

	try {
		const firstPath = await writeLearningNote({
			body: "Keep behavior testable.",
			outputDir,
			title: "Agent Notes",
		});
		const secondPath = await writeLearningNote({
			body: "Prefer explicit inputs.",
			outputDir,
			title: "Agent Notes",
		});

		assert.equal(firstPath, join(outputDir, "agent-notes.md"));
		assert.equal(secondPath, join(outputDir, "agent-notes-2.md"));
		assert.equal(await readFile(firstPath, "utf8"), "# Agent Notes\n\nKeep behavior testable.\n");
		assert.equal(await readFile(secondPath, "utf8"), "# Agent Notes\n\nPrefer explicit inputs.\n");
	} finally {
		await rm(outputDir, { force: true, recursive: true });
	}
});

test("--help prints usage without requiring note data", () => {
	const result = spawnSync(process.execPath, [scriptPath, "--help"], {
		encoding: "utf8",
	});

	assert.equal(result.status, 0);
	assert.match(result.stdout, /Usage:/);
	assert.match(result.stdout, /--dir/);
	assert.match(result.stdout, new RegExp(DEFAULT_OUTPUT_DIR.replaceAll("/", "\\/")));
	assert.equal(result.stderr, "");
});
