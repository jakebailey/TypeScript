package core

import (
	"hash/maphash"
	"strings"
	"sync"
	"sync/atomic"
)

// Atom is an interned string ID. Atom(0) means "not interned" (empty, uninternable, or table full).
type Atom uint32

const (
	atomShardBits = 6
	atomShardCnt  = 1 << atomShardBits

	atomChunkShift = 15 // 32768 atoms per chunk
	atomChunkSize  = 1 << atomChunkShift
	atomChunkMask  = atomChunkSize - 1

	// Hard ceiling of 4M distinct atoms (~240 MiB max including string bytes, chunks, and shard slots)
	// so long-lived LSP and multi-tenant API processes have bounded memory growth.
	atomMaxCount  = 4 << 20
	atomMaxChunks = (atomMaxCount >> atomChunkShift) + 1

	atomMaxStringLen      = 64
	atomShardInitSlots    = 1024
	atomHashMulA          = 0x9e3779b97f4a7c15
	atomHashMulB          = 0xbf58476d1ce4e5b9
	atomHashMulC          = 0x94d049bb133111eb
	atomInternalPrefix    = 0xFE
	atomCacheSize         = 512
	atomCacheMask         = atomCacheSize - 1
	atomShardCacheLinePad = 128 - 8 - 8 - 8
)

type atomTable struct {
	mask  uint64
	slots []atomic.Uint64 // 0 = empty, else (hash32 << 32) | uint64(atom)
}

type atomShard struct {
	table atomic.Pointer[atomTable]
	mu    sync.Mutex
	count int
	_     [atomShardCacheLinePad]byte
}

var (
	atomSeed    = maphash.MakeSeed()
	atomShards  [atomShardCnt]atomShard
	atomChunk0  *[atomChunkSize]string
	atomChunks  [atomMaxChunks]atomic.Pointer[[atomChunkSize]string]
	atomChunkMu sync.Mutex
	atomNext    atomic.Uint32
)

func init() {
	atomChunk0 = new([atomChunkSize]string)
	atomChunks[0].Store(atomChunk0)
	for i := range atomShards {
		tbl := &atomTable{
			mask:  atomShardInitSlots - 1,
			slots: make([]atomic.Uint64, atomShardInitSlots),
		}
		atomShards[i].table.Store(tbl)
	}
}

// isInternableAtom rejects empty strings, strings longer than atomMaxStringLen, and
// compiler-synthesized names containing monotonic node/symbol IDs (private members,
// unique ES symbols, ambient module patterns, and printer-generated names).
func isInternableAtom(s string) bool {
	n := len(s)
	if n == 0 || n > atomMaxStringLen {
		return false
	}
	switch s[0] {
	case atomInternalPrefix:
		// Fixed internal names (\xFEcall, \xFEindex, ...) start with lowercase ASCII;
		// synthesized ID-bearing names (\xFE#<id>@..., \xFE@<id>, \xFE"<mod>"pattern@<id>) do not.
		return n >= 2 && 'a' <= s[1] && s[1] <= 'z'
	case '(':
		if strings.HasPrefix(s, "(auto@") || strings.HasPrefix(s, "(generated@") {
			return false
		}
	}
	return true
}

// String returns the string value for this Atom without taking any locks.
// Atom(0) returns "".
func (a Atom) String() string {
	if a < atomChunkSize {
		return atomChunk0[a]
	}
	chunk := atomChunks[a>>atomChunkShift].Load()
	return chunk[a&atomChunkMask]
}

// AtomCount returns the current number of interned atoms.
func AtomCount() uint32 {
	return min(atomNext.Load(), atomMaxCount)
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
		v := (a ^ (uint64(n) * atomHashMulA)) * atomHashMulB
		v ^= b * atomHashMulC
		v ^= v >> 30
		v *= atomHashMulB
		v ^= v >> 27
		v *= atomHashMulC
		v ^= v >> 31
		return v
	}
	if n <= 32 {
		v := (leUint64Str(s) ^ (uint64(n) * atomHashMulA)) * atomHashMulB
		v ^= leUint64Str(s[8:]) * atomHashMulC
		v ^= leUint64Str(s[n-16:]) * atomHashMulA
		v ^= leUint64Str(s[n-8:]) * atomHashMulB
		v ^= v >> 30
		v *= atomHashMulB
		v ^= v >> 27
		v *= atomHashMulC
		v ^= v >> 31
		return v
	}
	return maphash.String(atomSeed, s)
}

// LookupAtom looks up s in the global interner without inserting it.
// Returns (atom, true) only when s is interned with a non-zero Atom.
func LookupAtom(s string) (Atom, bool) {
	if !isInternableAtom(s) {
		return 0, false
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

// InternAtom returns the canonical non-zero Atom for s, inserting it if not present.
// Returns 0 if s is uninternable (empty, >64 bytes, or synthesized ID-bearing name)
// or if the global interner has reached its capacity ceiling.
func InternAtom(s string) Atom {
	if !isInternableAtom(s) {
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

	// Enforce hard capacity ceiling without overflowing atomChunks.
	var a Atom
	for {
		cur := atomNext.Load()
		if cur >= atomMaxCount {
			return 0
		}
		if atomNext.CompareAndSwap(cur, cur+1) {
			a = Atom(cur + 1)
			break
		}
	}

	// Clone string bytes so we never pin source file buffers.
	cloned := strings.Clone(s)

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

// AtomCache is a non-thread-safe direct-mapped cache in front of InternAtom
// for per-Binder and per-Checker reuse without global shard atomic traffic.
type atomCacheEntry struct {
	text string
	atom Atom
}

type AtomCache struct {
	entries [atomCacheSize]atomCacheEntry
}

func (c *AtomCache) Intern(s string) Atom {
	n := len(s)
	if n == 0 || n > atomMaxStringLen {
		return 0
	}
	h := uint32(n)*31 ^ uint32(s[0]) ^ (uint32(s[n>>1]) << 5) ^ (uint32(s[n-1]) << 10)
	e := &c.entries[(h^(h>>9))&atomCacheMask]
	if e.atom != 0 && e.text == s {
		return e.atom
	}
	a := InternAtom(s)
	if a != 0 {
		e.text = a.String()
		e.atom = a
	}
	return a
}
