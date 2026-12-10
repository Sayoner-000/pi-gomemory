package tui

import (
	"strings"
	"testing"
)

func TestRenderMermaid(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name string
		src  string
		want []string
	}{
		{
			name: "flowchart",
			src:  "flowchart LR\n  A[Inicio] --> B[Proceso]\n  B -->|ok| C[Fin]\n",
			want: []string{"Inicio", "Proceso", "Fin", "─"},
		},
		{
			name: "sequenceDiagram",
			src:  "sequenceDiagram\n  Pi->>Go: render-diff\n  Go-->>Pi: ANSI\n",
			want: []string{"Pi", "Go", "render-diff", "ANSI"},
		},
		{
			name: "stateDiagram-v2",
			src:  "stateDiagram-v2\n  [*] --> Define\n  Define --> Approve\n",
			want: []string{"Define", "Approve"},
		},
		{
			name: "classDiagram",
			src:  "classDiagram\n  Extension --> Renderer : usa\n",
			want: []string{"Extension", "Renderer"},
		},
		{
			name: "erDiagram",
			src:  "erDiagram\n  UNIT ||--o{ TASK : contiene\n",
			want: []string{"UNIT", "TASK"},
		},
	}

	for _, tc := range cases {
		out := RenderMermaid(tc.src, 80, true)
		for _, w := range tc.want {
			if !strings.Contains(out, w) {
				t.Errorf("%s: falta %q en:\n%s", tc.name, w, out)
			}
		}
		for _, line := range strings.Split(out, "\n") {
			if vw := visibleWidth(line); vw > 80 {
				t.Errorf("%s: línea excede ancho 80 (%d): %q", tc.name, vw, line)
			}
		}
	}

	// Sintaxis no reconocida degrada a caja segura con título.
	fallback := RenderMermaid("pie title Distribución\n  \"A\" : 50\n", 60, true)
	if !strings.Contains(fallback, "╭") || !strings.Contains(fallback, "mermaid") || !strings.Contains(fallback, "Distribución") {
		t.Errorf("fallback debe devolver caja segura con fuente:\n%s", fallback)
	}
}
