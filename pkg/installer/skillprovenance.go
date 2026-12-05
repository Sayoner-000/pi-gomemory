package installer

import (
	"encoding/json"
	"io"
	"math/big"
	"os"
	"path/filepath"
	"strings"
)

const memSkillMarkerFile = ".gomemory-skill.json"
const maxSkillMarkBytes = 4096

type memSkillCopy struct {
	content []byte
	version string
	path    string
}

// readLimitedRegular bounds the actual read, not only the pre-read stat.
func readLimitedRegular(path string, limit int64) ([]byte, bool) {
	info, err := os.Stat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() > limit {
		return nil, false
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, false
	}
	defer f.Close()
	fi, err := f.Stat()
	if err != nil || !fi.Mode().IsRegular() || fi.Size() > limit {
		return nil, false
	}
	b, err := io.ReadAll(io.LimitReader(f, limit+1))
	return b, err == nil && int64(len(b)) <= limit
}

// intactMemSkill implements gomemory HCD-079 C-07 on the nominal directory.
// A file symlink is allowed; a skill-directory symlink is not.
func intactMemSkill(dir, name, repo string) (memSkillCopy, bool) {
	fi, err := os.Lstat(dir)
	if err != nil || !fi.IsDir() || fi.Mode()&os.ModeSymlink != 0 {
		return memSkillCopy{}, false
	}
	path := filepath.Join(dir, "SKILL.md")
	if real, err := filepath.EvalSymlinks(path); err != nil || isUnder(real, repo) {
		return memSkillCopy{}, false
	}
	mark, ok := readLimitedRegular(filepath.Join(dir, memSkillMarkerFile), maxSkillMarkBytes)
	if !ok {
		return memSkillCopy{}, false
	}
	var fields map[string]json.RawMessage
	if json.Unmarshal(mark, &fields) != nil || fields == nil {
		return memSkillCopy{}, false
	}
	// Keep exact numeric precision: 1.00000000000000001 must not round to 1.
	schema := strings.TrimSpace(string(fields["schema"]))
	if schema == "" || schema[0] == '"' {
		return memSkillCopy{}, false
	}
	n, ok := new(big.Rat).SetString(schema)
	if !ok || n.Cmp(big.NewRat(1, 1)) != 0 {
		return memSkillCopy{}, false
	}
	var skill, hash string
	if json.Unmarshal(fields["skill"], &skill) != nil || skill != name || json.Unmarshal(fields["sha256"], &hash) != nil || len(hash) != 64 {
		return memSkillCopy{}, false
	}
	for _, c := range hash {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return memSkillCopy{}, false
		}
	}
	content, ok := readLimitedRegular(path, maxSkillBytes)
	if !ok || contentHash(content) != hash {
		return memSkillCopy{}, false
	}
	var version string
	// Missing, null or non-string versions do not invalidate the content.
	_ = json.Unmarshal(fields["mem_version"], &version)
	return memSkillCopy{content: content, version: version, path: path}, true
}

// skillVersionCompare compares exact decimal MAJOR.MINOR.PATCH, with optional v.
// Arbitrary precision avoids overflow silently changing precedence.
func skillVersionCompare(a, b string) (int, bool) {
	parse := func(s string) ([]*big.Int, bool) {
		parts := strings.Split(strings.TrimPrefix(s, "v"), ".")
		if len(parts) != 3 {
			return nil, false
		}
		nums := make([]*big.Int, 3)
		for i, p := range parts {
			if p == "" {
				return nil, false
			}
			for _, c := range p {
				if c < '0' || c > '9' {
					return nil, false
				}
			}
			nums[i] = new(big.Int)
			nums[i].SetString(p, 10)
		}
		return nums, true
	}
	x, ok := parse(a)
	if !ok {
		return 0, false
	}
	y, ok := parse(b)
	if !ok {
		return 0, false
	}
	for i := range x {
		if c := x[i].Cmp(y[i]); c != 0 {
			return c, true
		}
	}
	return 0, true
}

func selectMemSkill(home, repo, name string) (memSkillCopy, bool) {
	// This skill belongs to pi-gomemory, not the gomemory skill distribution.
	if name == "gitlab-release" {
		return memSkillCopy{}, false
	}
	var winner memSkillCopy
	found := false
	for _, src := range memSkillSources {
		candidate, ok := intactMemSkill(filepath.Join(expandHome(src, home), name), name, repo)
		if !ok {
			continue
		}
		if !found {
			winner = candidate
			found = true
			continue
		}
		if c, comparable := skillVersionCompare(candidate.version, winner.version); comparable && c > 0 {
			winner = candidate
		}
	}
	return winner, found
}
