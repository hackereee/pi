#!/usr/bin/env node
import { constants, mkdir, open } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_OUTPUT_DIR = "/Users/yanchundong/develop/workspace/AI/AiDocs/AgentHarness/pi";

const helpText = `Usage:
  node scripts/write-learning-note.mjs [options] <note-name> <body...>

Arguments:
  note-name           Required note title. Also used to derive the markdown file name.
  body                Required note body. Remaining words are joined with spaces.

Options:
  -d, --dir <path>    Output directory. Default: ${DEFAULT_OUTPUT_DIR}
  -h, --help          Show this help.

Examples:
  node scripts/write-learning-note.mjs "Prompt loops" "Record the learning note body here."
  node scripts/write-learning-note.mjs --dir /tmp/pi-notes "Prompt loops" "Record the note elsewhere."
`;

export function getHelpText() {
	return helpText;
}

export function parseArgs(args) {
	let outputDir = DEFAULT_OUTPUT_DIR;
	let index = 0;

	while (index < args.length) {
		const arg = args[index];

		if (arg === "--help" || arg === "-h") {
			return {
				body: "",
				outputDir,
				shouldShowHelp: true,
				title: "",
			};
		}

		if (arg === "--dir" || arg === "-d") {
			const value = args[index + 1];
			if (!value) throw new Error(`${arg} requires a path value.`);
			outputDir = value;
			index += 2;
			continue;
		}

		if (arg.startsWith("--dir=")) {
			const value = arg.slice("--dir=".length);
			if (!value) throw new Error("--dir requires a path value.");
			outputDir = value;
			index += 1;
			continue;
		}

		if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
		break;
	}

	const title = args[index];
	if (!title) throw new Error("A note name is required.");

	const bodyParts = args.slice(index + 1);
	if (bodyParts.length === 0) throw new Error("A note body is required.");

	return {
		body: bodyParts.join(" "),
		outputDir,
		shouldShowHelp: false,
		title,
	};
}

export async function writeLearningNote({ body, outputDir, title }) {
	await mkdir(outputDir, { recursive: true });

	const baseName = slugifyTitle(title);
	const content = `# ${title}\n\n${body.trimEnd()}\n`;

	for (let suffix = 0; suffix < Number.MAX_SAFE_INTEGER; suffix += 1) {
		const fileName = suffix === 0 ? `${baseName}.md` : `${baseName}-${suffix + 1}.md`;
		const outputPath = join(outputDir, fileName);

		try {
			const fileHandle = await open(outputPath, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY);
			try {
				await fileHandle.writeFile(content, "utf8");
				return outputPath;
			} finally {
				await fileHandle.close();
			}
		} catch (error) {
			if (error && error.code === "EEXIST") continue;
			throw error;
		}
	}

	throw new Error(`Unable to create a unique note file for ${title}.`);
}

function slugifyTitle(title) {
	const slug = title
		.normalize("NFKC")
		.toLowerCase()
		.replace(/[^\p{Letter}\p{Number}]+/gu, "-")
		.replace(/^-+|-+$/g, "");

	return slug || "note";
}

async function main() {
	try {
		const parsed = parseArgs(process.argv.slice(2));
		if (parsed.shouldShowHelp) {
			process.stdout.write(getHelpText());
			return;
		}

		const outputPath = await writeLearningNote(parsed);
		process.stdout.write(`${outputPath}\n`);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		process.stderr.write(`${message}\n\n${getHelpText()}`);
		process.exitCode = 1;
	}
}

if (process.argv[1] && basename(fileURLToPath(import.meta.url)) === basename(process.argv[1])) {
	await main();
}
