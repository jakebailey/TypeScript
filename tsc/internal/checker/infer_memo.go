package checker

import (
	"os"
	"slices"
	"sync"
)

const (
	inferMemoMaxInfos = 8
	inferMemoMinSteps = 16
)

type inferMemoMode uint8

const (
	inferMemoOn inferMemoMode = iota
	inferMemoOff
	inferMemoShadow
)

var (
	inferMemoModeOnce sync.Once
	inferMemoModeVal  inferMemoMode
)

func getInferMemoMode() inferMemoMode {
	inferMemoModeOnce.Do(func() {
		switch os.Getenv("TS_GO_INFER_MEMO") {
		case "0", "off":
			inferMemoModeVal = inferMemoOff
		case "shadow":
			inferMemoModeVal = inferMemoShadow
		default:
			if os.Getenv("TS_GO_MEMO_SHADOW") == "1" {
				inferMemoModeVal = inferMemoShadow
			} else {
				inferMemoModeVal = inferMemoOn
			}
		}
	})
	return inferMemoModeVal
}

type inferInfoOutcome struct {
	candidates       []*Type
	contraCandidates []*Type
	priority         InferencePriority
	topLevel         bool
}

type inferMemoEntry struct {
	keyWords []uint32
	infos    []inferInfoOutcome
	cleared  bool
}

type inferMemoEffects struct {
	created                 uint32
	instantiationCount      uint32
	totalInstantiationCount uint32
	diagnostics             uint32
	impure                  uint32
	transient               uint32
}

type inferMemo struct {
	mode        inferMemoMode
	inited      bool
	entries     map[CacheHashKey][]inferMemoEntry
	longTargets map[TypeId]struct{}
	keyPool     [][]uint32
	steps       uint32
}

func (c *Checker) inferMemoEffectsNow() inferMemoEffects {
	return inferMemoEffects{
		created:                 c.TypeCount + c.SymbolCount + c.SignatureCount,
		instantiationCount:      c.instantiationCount,
		totalInstantiationCount: c.TotalInstantiationCount,
		diagnostics:             c.diagnosticAdds,
		impure:                  c.unionImpureReductions,
		transient:               c.transientReads,
	}
}

func (c *Checker) inferMemoOutcome(n *InferenceState) []inferInfoOutcome {
	out := make([]inferInfoOutcome, len(n.inferences))
	for i, info := range n.inferences {
		out[i] = inferInfoOutcome{
			candidates:       slices.Clone(info.candidates),
			contraCandidates: slices.Clone(info.contraCandidates),
			priority:         info.priority,
			topLevel:         info.topLevel,
		}
	}
	return out
}

func (c *Checker) inferMemoWalk(n *InferenceState, source *Type, target *Type) bool {
	saveReliability := c.reliabilityFlags
	c.reliabilityFlags = 0
	c.inferFromTypes(n, source, target)
	set := c.reliabilityFlags != 0
	c.reliabilityFlags |= saveReliability
	return set
}

func (c *Checker) inferFromTypesMemo(n *InferenceState, source *Type, target *Type) {
	im := &c.inferMemo
	if !im.inited {
		im.mode = getInferMemoMode()
		im.inited = true
	}
	if im.mode == inferMemoOff {
		c.inferFromTypes(n, source, target)
		return
	}
	if _, ok := im.longTargets[target.id]; !ok {
		stepsBefore := im.steps
		c.inferFromTypes(n, source, target)
		if im.steps-stepsBefore >= inferMemoMinSteps {
			if im.longTargets == nil {
				im.longTargets = make(map[TypeId]struct{})
			}
			im.longTargets[target.id] = struct{}{}
		}
		return
	}
	if len(n.inferences) > inferMemoMaxInfos {
		c.inferFromTypes(n, source, target)
		return
	}

	var key []uint32
	if len(im.keyPool) > 0 {
		key = im.keyPool[len(im.keyPool)-1][:0]
		im.keyPool = im.keyPool[:len(im.keyPool)-1]
	}
	var contra uint32
	if n.contravariant {
		contra = 1
	}
	key = append(key, uint32(source.id), uint32(target.id), uint32(n.priority), contra, uint32(len(n.inferences)))
	for _, info := range n.inferences {
		var flags uint32
		if info.topLevel {
			flags |= 1
		}
		if info.isFixed {
			flags |= 2
		}
		key = append(key, uint32(info.typeParameter.id), uint32(info.priority), flags, uint32(info.impliedArity))
		key = append(key, uint32(len(info.candidates)))
		for _, t := range info.candidates {
			key = append(key, uint32(t.id))
		}
		key = append(key, uint32(len(info.contraCandidates)))
		for _, t := range info.contraCandidates {
			key = append(key, uint32(t.id))
		}
	}

	kh := hashUint32Slice(key)
	if bucket := im.entries[kh]; len(bucket) != 0 {
		for i := range bucket {
			if equalUint32Slices(bucket[i].keyWords, key) {
				entry := &bucket[i]
				if im.mode == inferMemoShadow {
					n.cleared = false
					before := c.inferMemoEffectsNow()
					setRel := c.inferMemoWalk(n, source, target)
					after := c.inferMemoEffectsNow()
					// Allow lazy member symbol creation difference.
					if setRel || n.cleared != entry.cleared ||
						before.instantiationCount != after.instantiationCount ||
						before.totalInstantiationCount != after.totalInstantiationCount ||
						before.diagnostics != after.diagnostics ||
						before.impure != after.impure ||
						before.transient != after.transient {
						panic("TS_GO_INFER_MEMO=shadow: infer memo effect mismatch")
					}
					outcome := c.inferMemoOutcome(n)
					for j := range outcome {
						if !slices.Equal(outcome[j].candidates, entry.infos[j].candidates) ||
							!slices.Equal(outcome[j].contraCandidates, entry.infos[j].contraCandidates) ||
							outcome[j].priority != entry.infos[j].priority ||
							outcome[j].topLevel != entry.infos[j].topLevel {
							panic("TS_GO_INFER_MEMO=shadow: infer memo outcome mismatch")
						}
					}
				} else {
					for j, info := range n.inferences {
						oc := &entry.infos[j]
						if len(oc.candidates) == 0 {
							info.candidates = nil
						} else {
							info.candidates = append(info.candidates[:0], oc.candidates...)
						}
						if len(oc.contraCandidates) == 0 {
							info.contraCandidates = nil
						} else {
							info.contraCandidates = append(info.contraCandidates[:0], oc.contraCandidates...)
						}
						info.priority = oc.priority
						info.topLevel = oc.topLevel
					}
					if entry.cleared {
						clearCachedInferences(n.inferences)
					}
				}
				im.keyPool = append(im.keyPool, key)
				return
			}
		}
	}

	countZero := c.instantiationCount == 0
	resets := c.instantiationCountResets
	n.cleared = false
	inInst := len(c.activeTypeMappersCaches) != 0
	before := c.inferMemoEffectsNow()
	stepsBefore := im.steps
	setRel := c.inferMemoWalk(n, source, target)
	steps := im.steps - stepsBefore
	after := c.inferMemoEffectsNow()
	hiddenReset := countZero && c.instantiationCountResets != resets
	if steps < inferMemoMinSteps || inInst || hiddenReset || setRel || after != before {
		im.keyPool = append(im.keyPool, key)
		return
	}
	if im.entries == nil {
		im.entries = make(map[CacheHashKey][]inferMemoEntry)
	}
	storedKey := make([]uint32, len(key))
	copy(storedKey, key)
	im.keyPool = append(im.keyPool, key)
	im.entries[kh] = append(im.entries[kh], inferMemoEntry{
		keyWords: storedKey,
		infos:    c.inferMemoOutcome(n),
		cleared:  n.cleared,
	})
}
