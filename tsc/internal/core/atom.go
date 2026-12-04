package core

import (
	"hash/maphash"
	"strings"
	"sync"
	"sync/atomic"
)

// Atom is an interned string ID. Atom(0) is always "".
type Atom uint32

const (
	atomShardBits = 6
	atomShardCnt  = 1 << atomShardBits

	atomChunkShift = 15 // 32768 atoms per chunk
	atomChunkSize  = 1 << atomChunkShift
	atomChunkMask  = atomChunkSize - 1
	atomMaxChunks  = 2048 // up to 67M distinct atoms

	atomSlabSize = 256 * 1024
)

type atomTable struct {
	mask  uint64
	slots []atomic.Uint64 // 0 = empty, else (hash32 << 32) | uint64(atom)
}

type atomShard struct {
	table atomic.Pointer[atomTable]
	mu    sync.Mutex
	count int
	_     [128 - 8 - 8 - 8]byte // cache-line padding
}

var (
	atomSeed    = maphash.MakeSeed()
	atomShards  [atomShardCnt]atomShard
	atomChunk0  *[atomChunkSize]string // immutable pointer to chunk 0 initialized in init()
	atomChunks  [atomMaxChunks]atomic.Pointer[[atomChunkSize]string]
	atomChunkMu sync.Mutex
	atomNext    atomic.Uint32
)

func init() {
	atomChunk0 = new([atomChunkSize]string)
	atomChunks[0].Store(atomChunk0)
	for i := range atomShards {
		tbl := &atomTable{
			mask:  1023,
			slots: make([]atomic.Uint64, 1024),
		}
		atomShards[i].table.Store(tbl)
	}
}

// String returns the string value for this Atom without taking any locks.
// Index 0 of chunk 0 holds "", so Atom(0) needs no special case.
func (a Atom) String() string {
	if a < atomChunkSize {
		return atomChunk0[a]
	}
	chunk := atomChunks[a>>atomChunkShift].Load()
	return chunk[a&atomChunkMask]
}

func leUint32Str(s string) uint32 {
	_ = s[3]
	return uint32(s[0]) | uint32(s[1])<<8 | uint32(s[2])<<16 | uint32(s[3])<<24
}

func leUint64Str(s string) uint64 {
	_ = s[7]
	return uint64(s[0]) | uint64(s[1])<<8 | uint64(s[2])<<16 | uint64(s[3])<<24 |
		uint64(s[4])<<32 | uint64(s[5])<<40 | uint64(s[6])<<48 | uint64(s[7])<<56
}

// hashAtomString hashes s quickly with an inline fast path up to 32 bytes
// (covering >99% of TypeScript identifiers and property names without maphash).
func hashAtomString(s string) uint64 {
	n := len(s)
	if n <= 16 {
		var a, b uint64
		if n >= 8 {
			a = leUint64Str(s)
			b = leUint64Str(s[n-8:])
		} else if n >= 4 {
			a = uint64(leUint32Str(s))
			b = uint64(leUint32Str(s[n-4:]))
		} else if n > 0 {
			a = uint64(s[0]) | (uint64(s[n>>1]) << 8) | (uint64(s[n-1]) << 16)
		}
		v := (a ^ (uint64(n) * 0x9e3779b97f4a7c15)) * 0xbf58476d1ce4e5b9
		v ^= b * 0x94d049bb133111eb
		v ^= v >> 30
		v *= 0xbf58476d1ce4e5b9
		v ^= v >> 27
		v *= 0x94d049bb133111eb
		v ^= v >> 31
		return v
	}
	if n <= 32 {
		v := (leUint64Str(s) ^ (uint64(n) * 0x9e3779b97f4a7c15)) * 0xbf58476d1ce4e5b9
		v ^= leUint64Str(s[8:]) * 0x94d049bb133111eb
		v ^= leUint64Str(s[n-16:]) * 0x9e3779b97f4a7c15
		v ^= leUint64Str(s[n-8:]) * 0xbf58476d1ce4e5b9
		v ^= v >> 30
		v *= 0xbf58476d1ce4e5b9
		v ^= v >> 27
		v *= 0x94d049bb133111eb
		v ^= v >> 31
		return v
	}
	return maphash.String(atomSeed, s)
}

// LookupAtom looks up s in the global interner without inserting it.
// Returns (atom, true) if s has been interned (or is empty), else (0, false).
func LookupAtom(s string) (Atom, bool) {
	if len(s) == 0 {
		return 0, true
	}
	h := hashAtomString(s)
	h32 := uint32(h)
	tbl := atomShards[h>>(64-atomShardBits)].table.Load()
	mask := tbl.mask
	slots := tbl.slots
	for slot := h & mask; ; slot = (slot + 1) & mask {
		v := slots[slot].Load()
		if v == 0 {
			return 0, false
		}
		if uint32(v>>32) == h32 {
			a := Atom(v)
			if a.String() == s {
				return a, true
			}
		}
	}
}

// AtomCache is a non-thread-safe direct-mapped cache in front of InternAtom
// for per-Binder and per-Checker reuse without global shard atomic traffic.
const (
	atomCacheSize = 512
	atomCacheMask = atomCacheSize - 1
)

type atomCacheEntry struct {
	text string
	atom Atom
}

type AtomCache struct {
	entries [atomCacheSize]atomCacheEntry
}

func (c *AtomCache) Intern(s string) Atom {
	n := len(s)
	if n == 0 {
		return 0
	}
	h := uint32(n)*31 ^ uint32(s[0]) ^ (uint32(s[n>>1]) << 5) ^ (uint32(s[n-1]) << 10)
	e := &c.entries[(h^(h>>9))&atomCacheMask]
	if e.atom != 0 && e.text == s {
		return e.atom
	}
	a := InternAtom(s)
	e.text = a.String()
	e.atom = a
	return a
}

// InternAtom returns the canonical Atom for s, inserting it if not present.
func InternAtom(s string) Atom {
	if len(s) == 0 {
		return 0
	}
	h := hashAtomString(s)
	h32 := uint32(h)
	sh := &atomShards[h>>(64-atomShardBits)]
	tbl := sh.table.Load()
	mask := tbl.mask
	slots := tbl.slots
	for slot := h & mask; ; slot = (slot + 1) & mask {
		v := slots[slot].Load()
		if v == 0 {
			return sh.internSlow(s, h, h32)
		}
		if uint32(v>>32) == h32 {
			a := Atom(v)
			if a.String() == s {
				return a
			}
		}
	}
}

func (sh *atomShard) internSlow(s string, h uint64, h32 uint32) Atom {
	sh.mu.Lock()
	defer sh.mu.Unlock()

	tbl := sh.table.Load()
	mask := tbl.mask
	slots := tbl.slots
	var insertSlot uint64
	for slot := h & mask; ; slot = (slot + 1) & mask {
		v := slots[slot].Load()
		if v == 0 {
			insertSlot = slot
			break
		}
		if uint32(v>>32) == h32 {
			a := Atom(v)
			if a.String() == s {
				return a
			}
		}
	}

	// Clone string bytes so we never pin source file buffers.
	cloned := strings.Clone(s)

	a := Atom(atomNext.Add(1))
	chunkIdx := a >> atomChunkShift
	chunk := atomChunks[chunkIdx].Load()
	if chunk == nil {
		atomChunkMu.Lock()
		chunk = atomChunks[chunkIdx].Load()
		if chunk == nil {
			chunk = new([atomChunkSize]string)
			atomChunks[chunkIdx].Store(chunk)
		}
		atomChunkMu.Unlock()
	}
	chunk[a&atomChunkMask] = cloned

	entry := (uint64(h32) << 32) | uint64(a)
	sh.count++
	if sh.count*4 >= len(slots)*3 {
		newSize := uint64(len(slots) * 2)
		newMask := newSize - 1
		newSlots := make([]atomic.Uint64, newSize)
		for i := range slots {
			old := slots[i].Load()
			if old == 0 {
				continue
			}
			oldAtom := Atom(old)
			oldHash := hashAtomString(oldAtom.String())
			for ns := oldHash & newMask; ; ns = (ns + 1) & newMask {
				if newSlots[ns].Load() == 0 {
					newSlots[ns].Store(old)
					break
				}
			}
		}
		for ns := h & newMask; ; ns = (ns + 1) & newMask {
			if newSlots[ns].Load() == 0 {
				newSlots[ns].Store(entry)
				break
			}
		}
		sh.table.Store(&atomTable{mask: newMask, slots: newSlots})
	} else {
		slots[insertSlot].Store(entry)
	}
	return a
}
