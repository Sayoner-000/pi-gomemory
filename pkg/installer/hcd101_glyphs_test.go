package installer

import (
	"bytes"
	"compress/gzip"
	"encoding/binary"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"testing"
)

// ttfCoverage lee la tabla cmap (formatos 4 y 12) de una fuente TrueType y
// devuelve el conjunto de puntos de código que dibuja.
func ttfCoverage(data []byte) (map[rune]bool, error) {
	if len(data) < 12 {
		return nil, fmt.Errorf("fuente truncada")
	}
	be := binary.BigEndian
	numTables := int(be.Uint16(data[4:6]))
	var cmap []byte
	for i := 0; i < numTables; i++ {
		rec := data[12+16*i : 12+16*(i+1)]
		if string(rec[0:4]) == "cmap" {
			off, ln := be.Uint32(rec[8:12]), be.Uint32(rec[12:16])
			cmap = data[off : off+ln]
		}
	}
	if cmap == nil {
		return nil, fmt.Errorf("sin tabla cmap")
	}
	cov := map[rune]bool{}
	n := int(be.Uint16(cmap[2:4]))
	for i := 0; i < n; i++ {
		sub := cmap[be.Uint32(cmap[4+8*i+4:4+8*i+8]):]
		switch be.Uint16(sub[0:2]) {
		case 4:
			segX2 := int(be.Uint16(sub[6:8]))
			ends, starts := sub[14:], sub[16+segX2:]
			deltas, ranges := sub[16+2*segX2:], sub[16+3*segX2:]
			for s := 0; s < segX2/2; s++ {
				end, start := rune(be.Uint16(ends[2*s:])), rune(be.Uint16(starts[2*s:]))
				delta, rangeOff := be.Uint16(deltas[2*s:]), int(be.Uint16(ranges[2*s:]))
				for c := start; c <= end && c != 0xFFFF; c++ {
					gid := uint16(0)
					if rangeOff == 0 {
						gid = uint16(c) + delta
					} else if p := 2*s + rangeOff + 2*int(c-start); p+2 <= len(ranges) {
						if g := be.Uint16(ranges[p:]); g != 0 {
							gid = g + delta
						}
					}
					if gid != 0 {
						cov[c] = true
					}
				}
			}
		case 12:
			groups := int(be.Uint32(sub[12:16]))
			for g := 0; g < groups; g++ {
				rec := sub[16+12*g:]
				for c := rune(be.Uint32(rec[0:4])); c <= rune(be.Uint32(rec[4:8])); c++ {
					cov[c] = true
				}
			}
		}
	}
	return cov, nil
}

// codeGlyphs devuelve los glifos (U+2000 en adelante y escapes \uXXXX de uso
// privado) que aparecen en cadenas de código, sin comentarios.
func codeGlyphs(src string) []rune {
	var out []rune
	var quote byte
	for i := 0; i < len(src); i++ {
		c := src[i]
		if quote == 0 {
			switch {
			case c == '/' && i+1 < len(src) && src[i+1] == '/':
				for i < len(src) && src[i] != '\n' {
					i++
				}
			case c == '/' && i+1 < len(src) && src[i+1] == '*':
				end := strings.Index(src[i+2:], "*/")
				if end < 0 {
					return out
				}
				i += end + 3
			case c == '"' || c == '\'' || c == '`':
				quote = c
			}
			continue
		}
		if c == '\\' && i+1 < len(src) {
			if src[i+1] == 'u' && i+6 <= len(src) {
				if v, err := strconv.ParseUint(src[i+2:i+6], 16, 32); err == nil && v >= 0xE000 && v <= 0xF8FF {
					out = append(out, rune(v))
				}
			}
			i++
			continue
		}
		if c == quote || (c == '\n' && quote != '`') {
			quote = 0
			continue
		}
		if c >= 0x80 {
			r, size := []rune(src[i:min(len(src), i+4)])[0], 0
			size = len(string(r))
			if r >= 0x2000 && r != 0x2028 && r != 0x2029 {
				out = append(out, r)
			}
			i += size - 1
		}
	}
	return out
}

// GLYPHS_UNICODE es el juego para terminales sin Nerd Font: la fuente es
// desconocida, así que queda fuera de esta comprobación.
func withoutUnicodeGlyphSet(src string) string {
	start := strings.Index(src, "export const GLYPHS_UNICODE")
	if start < 0 {
		return src
	}
	end := strings.Index(src[start:], "};")
	if end < 0 {
		return src
	}
	return src[:start] + src[start+end+2:]
}

func TestHCD101GlyphCoverage(t *testing.T) {
	_, file, _, _ := runtime.Caller(0)
	root := filepath.Join(filepath.Dir(file), "..", "..")

	fonts := map[string]map[rune]bool{}
	gzs, _ := filepath.Glob(filepath.Join(root, "pkg", "installer", "fonts_assets", "*.ttf.gz"))
	if len(gzs) != 4 {
		t.Fatalf("esperaba 4 fuentes embebidas, hay %d", len(gzs))
	}
	for _, p := range gzs {
		raw, err := os.ReadFile(p)
		if err != nil {
			t.Fatal(err)
		}
		zr, err := gzip.NewReader(bytes.NewReader(raw))
		if err != nil {
			t.Fatal(err)
		}
		data, err := io.ReadAll(zr)
		if err != nil {
			t.Fatal(err)
		}
		cov, err := ttfCoverage(data)
		if err != nil {
			t.Fatalf("%s: %v", p, err)
		}
		fonts[strings.TrimSuffix(filepath.Base(p), "NerdFont-Regular.ttf.gz")] = cov
	}

	files, _ := filepath.Glob(filepath.Join(root, "extensions", "*.ts"))
	libfiles, _ := filepath.Glob(filepath.Join(root, "extensions", "lib", "*.ts"))
	files = append(files, libfiles...)
	gofiles, _ := filepath.Glob(filepath.Join(root, "pkg", "tui", "*.go"))
	missing := map[string][]string{}
	for _, f := range append(files, gofiles...) {
		if strings.HasSuffix(f, "_test.go") {
			continue
		}
		raw, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		for _, r := range codeGlyphs(withoutUnicodeGlyphSet(string(raw))) {
			for name, cov := range fonts {
				// Symbols Nerd Font solo aporta iconos de uso privado.
				if name == "Symbols" && (r < 0xE000 || r > 0xF8FF) {
					continue
				}
				if !cov[r] {
					key := fmt.Sprintf("U+%04X %c", r, r)
					if !strings.Contains(strings.Join(missing[key], ","), name+"@"+filepath.Base(f)) {
						missing[key] = append(missing[key], name+"@"+filepath.Base(f))
					}
				}
			}
		}
	}
	if len(missing) > 0 {
		keys := make([]string, 0, len(missing))
		for k := range missing {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			t.Errorf("%s sin glifo en: %s", k, strings.Join(missing[k], ", "))
		}
	}

	var scannedLib bool
	for _, f := range files {
		if strings.Contains(filepath.ToSlash(f), "/extensions/lib/") {
			scannedLib = true
			break
		}
	}
	if !scannedLib {
		t.Fatalf("TestHCD101GlyphCoverage debe escanear también extensions/lib/*.ts (HCD-104)")
	}
}
