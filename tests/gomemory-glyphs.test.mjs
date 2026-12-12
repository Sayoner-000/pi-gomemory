import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import {
	GLYPHS_NERD,
	GLYPHS_UNICODE,
	hasInstalledNerdFonts,
	readConfiguredGlyphMode,
	resolveGlyphs,
} from "../extensions/gomemory-glyphs.ts";

test("readConfiguredGlyphMode lee ui.json y respeta override PI_GOMEMORY_GLYPHS", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "pi-glyphs-"));
	try {
		assert.equal(readConfiguredGlyphMode(home, {}), "auto");
		fs.mkdirSync(path.join(home, ".pi-gomemory"), { recursive: true });
		fs.writeFileSync(
			path.join(home, ".pi-gomemory", "ui.json"),
			JSON.stringify({ theme: "tokyo", glyph_style: "nerd" }),
		);
		assert.equal(readConfiguredGlyphMode(home, {}), "nerd");
		assert.equal(readConfiguredGlyphMode(home, { PI_GOMEMORY_GLYPHS: "unicode" }), "unicode");
	} finally {
		fs.rmSync(home, { recursive: true, force: true });
	}
});

test("resolveGlyphs selecciona nerd o unicode según preferencia y detección de Nerd Fonts", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "pi-glyphs-auto-"));
	const fontDir = path.join(home, "fonts");
	fs.mkdirSync(fontDir, { recursive: true });
	try {
		// Sin Nerd Fonts en fontDir, auto -> unicode.
		const env = { PI_GOMEMORY_FONT_DIR: fontDir };
		assert.equal(hasInstalledNerdFonts(home, "darwin", env), false);
		assert.deepEqual(resolveGlyphs({ homeDir: home, platform: "darwin", env }), GLYPHS_UNICODE);

		fs.mkdirSync(path.join(fontDir, "FakeNerdFont.ttf"));
		fs.writeFileSync(path.join(fontDir, "NerdFont-notes.txt"), "notes");
		assert.deepEqual(resolveGlyphs({ homeDir: home, platform: "darwin", env }), GLYPHS_UNICODE);

		// Al instalar una Nerd Font, auto -> nerd.
		fs.writeFileSync(path.join(fontDir, "JetBrainsMonoNerdFont-Regular.ttf"), "ttf");
		assert.equal(hasInstalledNerdFonts(home, "darwin", env), true);
		assert.deepEqual(resolveGlyphs({ homeDir: home, platform: "darwin", env }), GLYPHS_NERD);

		// Forzar unicode ignora las Nerd Fonts instaladas.
		assert.deepEqual(
			resolveGlyphs({ homeDir: home, platform: "darwin", env: { ...env, PI_GOMEMORY_GLYPHS: "unicode" } }),
			GLYPHS_UNICODE,
		);
	} finally {
		fs.rmSync(home, { recursive: true, force: true });
	}
});
