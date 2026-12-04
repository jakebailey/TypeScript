package checker

import (
	"encoding/binary"
	"os"
	"sync"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/zeebo/xxh3"
)

const (
	unionCacheBits     = 10
	unionCacheSize     = 1 << unionCacheBits
	unionCacheMaxWords = 8
)

type unionCacheMode uint8

const (
	unionCacheOn unionCacheMode = iota
	unionCacheOff
	unionCacheShadow
)

var (
	unionCacheModeOnce sync.Once
	unionCacheModeVal  unionCacheMode
)

func getUnionCacheMode() unionCacheMode {
	unionCacheModeOnce.Do(func() {
		switch os.Getenv("TS_GO_UNION_CACHE") {
		case "0", "off":
			unionCacheModeVal = unionCacheOff
		case "shadow":
			unionCacheModeVal = unionCacheShadow
		default:
			if os.Getenv("TS_GO_MEMO_SHADOW") == "1" {
				unionCacheModeVal = unionCacheShadow
			} else {
				unionCacheModeVal = unionCacheOn
			}
		}
	})
	return unionCacheModeVal
}

type unionCacheSlot struct {
	key    [unionCacheMaxWords]uint32
	meta   uint32 // 0 = empty; else 1 | reduction<<1 | wordCount<<3 | inputCount<<7
	result *Type
}

type unionCacheLongKey struct {
	hash CacheHashKey
	meta uint32
}

type unionCacheLongEntry struct {
	words  []uint32
	result *Type
}

type unionCache struct {
	mode   unionCacheMode
	inited bool
	slots  []unionCacheSlot
	long   map[unionCacheLongKey][]unionCacheLongEntry
	probe  []uint32
}

func (c *Checker) getUnionTypeFrontCached(types []*Type, unionReduction UnionReduction, alias *TypeAlias) *Type {
	uc := &c.unionCache
	if !uc.inited {
		uc.mode = getUnionCacheMode()
		uc.inited = true
	}
	if uc.mode == unionCacheOff {
		return c.getUnionTypeExUncached(types, unionReduction, alias, nil)
	}

	probe := uc.probe[:0]
	for _, t := range types {
		probe = append(probe, uint32(t.id))
	}
	if alias != nil {
		// Use symbol ID; ensure alias symbol has a stable ID.
		symId := ast.GetSymbolId(alias.getSymbol(c))
		probe = append(probe, uint32(symId), uint32(symId>>32))
		for _, a := range alias.typeArgIds(c) {
			probe = append(probe, uint32(a))
		}
	}
	uc.probe = probe

	nWords := len(probe)
	meta := uint32(1) | (uint32(unionReduction) << 1) | (uint32(nWords) << 3) | (uint32(len(types)) << 7)
	short := nWords <= unionCacheMaxWords && nWords < 16

	var key [unionCacheMaxWords]uint32
	var index int
	var longKey unionCacheLongKey

	if short {
		copy(key[:], probe)
		h := uint64(meta)
		for _, w := range probe {
			h = (h ^ uint64(w)) * 0x9E3779B97F4A7C15
		}
		h ^= h >> 29
		index = int(h >> (64 - unionCacheBits))
		if len(uc.slots) == 0 {
			uc.slots = make([]unionCacheSlot, unionCacheSize)
		}
		slot := &uc.slots[index]
		if slot.meta == meta && slot.key == key {
			if uc.mode == unionCacheShadow {
				fresh := c.getUnionTypeExUncached(types, unionReduction, alias, nil)
				if fresh != slot.result {
					panic("TS_GO_UNION_CACHE=shadow: union cache mismatch")
				}
			}
			return slot.result
		}
	} else {
		longKey = unionCacheLongKey{hash: hashUint32Slice(probe), meta: meta}
		if entries := uc.long[longKey]; len(entries) != 0 {
			for i := range entries {
				if equalUint32Slices(entries[i].words, probe) {
					res := entries[i].result
					if uc.mode == unionCacheShadow {
						fresh := c.getUnionTypeExUncached(types, unionReduction, alias, nil)
						if fresh != res {
							panic("TS_GO_UNION_CACHE=shadow: long union cache mismatch")
						}
					}
					return res
				}
			}
		}
	}

	typeCount := c.TypeCount
	instCount := c.instantiationCount
	totalInst := c.TotalInstantiationCount
	impure := c.unionImpureReductions
	diags := c.diagnosticAdds
	transient := c.transientReads

	result := c.getUnionTypeExUncached(types, unionReduction, alias, nil)

	created := c.TypeCount != typeCount && !(c.TypeCount == typeCount+1 && uint32(result.id) == c.TypeCount)
	if !created && instCount == c.instantiationCount && totalInst == c.TotalInstantiationCount &&
		impure == c.unionImpureReductions && diags == c.diagnosticAdds &&
		transient == c.transientReads && result != c.errorType {
		if short {
			uc.slots[index] = unionCacheSlot{key: key, meta: meta, result: result}
		} else {
			if uc.long == nil {
				uc.long = make(map[unionCacheLongKey][]unionCacheLongEntry)
			}
			words := make([]uint32, len(probe))
			copy(words, probe)
			uc.long[longKey] = append(uc.long[longKey], unionCacheLongEntry{words: words, result: result})
		}
	}
	return result
}

func hashUint32Slice(words []uint32) CacheHashKey {
	n := len(words)
	if n == 0 {
		return CacheHashKey{}
	}
	var stackBuf [64]byte
	var b []byte
	if n*4 <= len(stackBuf) {
		b = stackBuf[:n*4]
	} else {
		b = make([]byte, n*4)
	}
	for i, w := range words {
		binary.LittleEndian.PutUint32(b[i*4:], w)
	}
	return CacheHashKey(xxh3.Hash128(b))
}

func equalUint32Slices(a, b []uint32) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}
