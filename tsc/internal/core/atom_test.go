package core_test

import (
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"gotest.tools/v3/assert"
)

func TestAtomInternAndFilter(t *testing.T) {
	t.Parallel()

	// Normal identifiers and fixed internal names intern cleanly.
	a := core.InternAtom("fooBar")
	assert.Assert(t, a != 0)
	assert.Equal(t, a.String(), "fooBar")
	assert.Equal(t, core.InternAtom("fooBar"), a)
	got, ok := core.LookupAtom("fooBar")
	assert.Assert(t, ok)
	assert.Equal(t, got, a)

	fixedInternal := core.InternAtom("\xFEcall")
	assert.Assert(t, fixedInternal != 0)
	assert.Equal(t, fixedInternal.String(), "\xFEcall")

	// Empty, >64B, and synthesized ID-bearing names are not interned.
	uninterned := []string{
		"",
		strings.Repeat("a", 65),
		"\xFE#12345@#priv",
		"\xFE@mySym@999",
		"\xFE\"mod\"pattern@42",
		"(auto@12)",
		"(generated@34)",
	}
	for _, s := range uninterned {
		assert.Equal(t, core.InternAtom(s), core.Atom(0), "expected %q to not be interned", s)
		_, ok := core.LookupAtom(s)
		assert.Assert(t, !ok, "expected LookupAtom(%q) to return false", s)
	}

	var cache core.AtomCache
	assert.Equal(t, cache.Intern("fooBar"), a)
	assert.Equal(t, cache.Intern("fooBar"), a)
	assert.Equal(t, cache.Intern("\xFE#99@#priv"), core.Atom(0))
}
