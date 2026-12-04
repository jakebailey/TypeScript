package ast

import (
	"unsafe"

	"github.com/microsoft/TypeScript/tsc/internal/core"
)

// FlowFlags

type FlowFlags uint32

const (
	FlowFlagsUnreachable    FlowFlags = 1 << 0  // Unreachable code
	FlowFlagsStart          FlowFlags = 1 << 1  // Start of flow graph
	FlowFlagsBranchLabel    FlowFlags = 1 << 2  // Non-looping junction
	FlowFlagsLoopLabel      FlowFlags = 1 << 3  // Looping junction
	FlowFlagsAssignment     FlowFlags = 1 << 4  // Assignment
	FlowFlagsTrueCondition  FlowFlags = 1 << 5  // Condition known to be true
	FlowFlagsFalseCondition FlowFlags = 1 << 6  // Condition known to be false
	FlowFlagsSwitchClause   FlowFlags = 1 << 7  // Switch statement clause
	FlowFlagsArrayMutation  FlowFlags = 1 << 8  // Potential array mutation
	FlowFlagsCall           FlowFlags = 1 << 9  // Potential assertion call
	FlowFlagsReduceLabel    FlowFlags = 1 << 10 // Temporarily reduce antecedents of label
	FlowFlagsReferenced     FlowFlags = 1 << 11 // Referenced as antecedent once
	FlowFlagsShared         FlowFlags = 1 << 12 // Referenced as antecedent more than once
	FlowFlagsNonNullish     FlowFlags = 1 << 13 // With FalseCondition, falsy but not nullish left operand of ?? or ??=
	FlowFlagsLabel                    = FlowFlagsBranchLabel | FlowFlagsLoopLabel
	FlowFlagsCondition                = FlowFlagsTrueCondition | FlowFlagsFalseCondition

	// Assignment target classification stored on FlowFlagsAssignment nodes:
	// 0 = Unknown (must check against every reference, e.g. for-in variable)
	FlowFlagsAssignmentNotIdentifier FlowFlags = 1 << 14
	FlowFlagsAssignmentName          FlowFlags = 2 << 14
	FlowFlagsAssignmentAccessRoot    FlowFlags = 3 << 14
	FlowFlagsAssignmentTargetMask    FlowFlags = 3 << 14
)

// FlowId identifies a FlowNode within its owning SourceFile's FlowNodes slice.

type FlowId uint32

const (
	NoFlow          FlowId = 0
	UnreachableFlow FlowId = 1
)

// FlowNode is 12 bytes with zero Go pointers (100% noscan).
// Stored per-SourceFile in SourceFile.FlowNodes (index 0 = NoFlow, index 1 = UnreachableFlow).
// Associated AST nodes live in the parallel slice SourceFile.FlowNodeAST.
// Label antecedents live contiguously in SourceFile.FlowAntecedents[Payload : Payload+uint32(Antecedent)].
type FlowNode struct {
	Flags      FlowFlags
	Antecedent FlowId // Single antecedent FlowId; for FlowFlagsLabel: antecedent count
	Payload    uint32 // For FlowFlagsAssignment: TargetAtom; for FlowFlagsLabel: start offset in FlowAntecedents
}

func (sf *SourceFile) FlowNode(id FlowId) *FlowNode {
	return &sf.FlowNodes[id]
}

func (sf *SourceFile) FlowASTNode(id FlowId) *Node {
	return sf.FlowNodeAST[id]
}

func (sf *SourceFile) LabelAntecedents(id FlowId) []FlowId {
	f := sf.FlowNodes[id]
	return sf.FlowAntecedents[f.Payload : f.Payload+uint32(f.Antecedent)]
}

// ComputeFlowAssignmentTarget classifies an assignment flow node's target for fast skipping during narrowing.
func ComputeFlowAssignmentTarget(target *Node) (FlowFlags, core.Atom) {
	return ComputeFlowAssignmentTargetCached(target, nil)
}

func ComputeFlowAssignmentTargetCached(target *Node, cache *core.AtomCache) (FlowFlags, core.Atom) {
	access := false
	for target != nil {
		switch target.Kind {
		case KindParenthesizedExpression, KindNonNullExpression:
			target = target.Expression()
		case KindPropertyAccessExpression, KindElementAccessExpression:
			access = true
			target = target.Expression()
		case KindBinaryExpression:
			b := target.AsBinaryExpression()
			if IsAssignmentExpression(target, false) {
				target = b.Left
			} else if b.OperatorToken.Kind == KindCommaToken {
				target = b.Right
			} else {
				return FlowFlagsAssignmentNotIdentifier, 0
			}
		case KindIdentifier:
			var atom core.Atom
			if cache != nil {
				atom = target.AsIdentifier().TextAtomCached(cache)
			} else {
				atom = target.AsIdentifier().TextAtom()
			}
			if access {
				return FlowFlagsAssignmentAccessRoot, atom
			}
			return FlowFlagsAssignmentName, atom
		case KindVariableDeclaration, KindBindingElement:
			if access {
				return FlowFlagsAssignmentNotIdentifier, 0
			}
			// A for-in variable also narrows the iterated expression.
			if target.Kind == KindVariableDeclaration && target.Parent != nil && target.Parent.Parent != nil && target.Parent.Parent.Kind == KindForInStatement {
				return 0, 0
			}
			name := target.Name()
			if name != nil && name.Kind == KindIdentifier {
				if cache != nil {
					return FlowFlagsAssignmentName, name.AsIdentifier().TextAtomCached(cache)
				}
				return FlowFlagsAssignmentName, name.AsIdentifier().TextAtom()
			}
			return FlowFlagsAssignmentNotIdentifier, 0
		default:
			return FlowFlagsAssignmentNotIdentifier, 0
		}
	}
	return FlowFlagsAssignmentNotIdentifier, 0
}

const (
	kindFlowSwitchClauseData Kind = KindCount + 1 + iota
	kindFlowReduceLabelData
)

// FlowSwitchClauseData (synthetic AST node for FlowFlagsSwitchClause)

type FlowSwitchClauseData struct {
	NodeBase
	SwitchStatement *Node
	ClauseStart     int32 // Start index of case/default clause range
	ClauseEnd       int32 // End index of case/default clause range
}

var _ [0 - unsafe.Offsetof(FlowSwitchClauseData{}.Node)]byte

func NewFlowSwitchClauseData(switchStatement *Node, clauseStart int, clauseEnd int) *Node {
	node := &FlowSwitchClauseData{}
	node.SwitchStatement = switchStatement
	node.ClauseStart = int32(clauseStart)
	node.ClauseEnd = int32(clauseEnd)
	return newNode(kindFlowSwitchClauseData, node.AsNode(), NodeFactoryHooks{})
}

func (node *FlowSwitchClauseData) IsEmpty() bool {
	return node.ClauseStart == node.ClauseEnd
}

// FlowReduceLabelData (synthetic AST node for FlowFlagsReduceLabel)

type FlowReduceLabelData struct {
	NodeBase
	Target       FlowId // Target label
	ReducedLabel FlowId // Label holding temporary antecedent list
}

var _ [0 - unsafe.Offsetof(FlowReduceLabelData{}.Node)]byte

func NewFlowReduceLabelData(target FlowId, reducedLabel FlowId) *Node {
	node := &FlowReduceLabelData{}
	node.Target = target
	node.ReducedLabel = reducedLabel
	return newNode(kindFlowReduceLabelData, node.AsNode(), NodeFactoryHooks{})
}
