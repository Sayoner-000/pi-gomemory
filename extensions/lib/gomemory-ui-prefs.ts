import fs from "node:fs";
import path from "node:path";

export function uiPrefsPath(homeDir: string): string {
	return path.join(homeDir, ".pi-gomemory", "ui.json");
}

/** Cambia una preferencia sin reemplazar enlaces ni pisar un archivo ilegible. */
export function writeUiPref(homeDir: string, field: "header_style" | "tool_view", value: string): void {
	const prefsPath = uiPrefsPath(homeDir);
	const entry = fs.lstatSync(prefsPath, { throwIfNoEntry: false });
	let target = prefsPath;
	let prefs: Record<string, unknown> = {};
	let mode = 0o600;
	if (entry) {
		if (entry.isSymbolicLink()) target = fs.realpathSync(prefsPath);
		const info = fs.statSync(target);
		if (!info.isFile()) throw new Error(`${prefsPath} no es un archivo regular`);
		mode = info.mode & 0o777;
		const parsed: unknown = JSON.parse(fs.readFileSync(target, "utf8"));
		if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
			throw new Error(`${prefsPath} no contiene un objeto JSON`);
		}
		prefs = parsed as Record<string, unknown>;
	}

	const dir = path.dirname(target);
	fs.mkdirSync(dir, { recursive: true });
	// El temporal vive en el mismo sistema de archivos y en un directorio privado.
	const stage = fs.mkdtempSync(path.join(dir, ".ui-prefs-"));
	try {
		const file = path.join(stage, "ui.json");
		fs.writeFileSync(file, `${JSON.stringify({ ...prefs, [field]: value }, null, 2)}\n`, { mode: 0o600, flag: "wx" });
		fs.chmodSync(file, mode);
		fs.renameSync(file, target);
	} finally {
		fs.rmSync(stage, { recursive: true, force: true });
	}
}
