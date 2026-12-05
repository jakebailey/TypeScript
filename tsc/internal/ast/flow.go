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
	// 0 = Unknown (must check against every reference, e.g. for-in variable or uninterned identifier)
	FlowFlagsAssignmentNotIdentifier FlowFlags = 1 << 14
	FlowFlagsAssignmentName          FlowFlags = 2 << 14
	FlowFlagsAssignmentAccessRoot    FlowFlags = 3 << 14
	FlowFlagsAssignmentTargetMask    FlowFlags = 3 << 14
)

// FlowNode

type FlowNode struct {
	Flags       FlowFlags
	TargetAtom  core.Atom // Root identifier atom for FlowFlagsAssignment (fits in alignment padding)
	Node        *Node     // Associated AST node
	Antecedent  *FlowNode // Antecedent for all but FlowLabel
	Antecedents *FlowList // Linked list of antecedents for FlowLabel
}

// ComputeFlowAssignmentTarget classifies an assignment flow node's target for fast skipping during narrowing.
func ComputeFlowAssignmentTarget(target *Node) (FlowFlags, core.Atom) {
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
			atom := target.AsIdentifier().TextAtom()
			if atom == 0 {
				return 0, 0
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
				atom := name.AsIdentifier().TextAtom()
				if atom == 0 {
					return 0, 0
				}
				return FlowFlagsAssignmentName, atom
			}
			return FlowFlagsAssignmentNotIdentifier, 0
		default:
			return FlowFlagsAssignmentNotIdentifier, 0
		}
	}
	return FlowFlagsAssignmentNotIdentifier, 0
}

type FlowList struct {
	Flow *FlowNode
	Next *FlowList
}

type FlowLabel = FlowNode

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
	Target      *FlowLabel // Target label
	Antecedents *FlowList  // Temporary antecedent list
}

var _ [0 - unsafe.Offsetof(FlowReduceLabelData{}.Node)]byte

func NewFlowReduceLabelData(target *FlowLabel, antecedents *FlowList) *Node {
	node := &FlowReduceLabelData{}
	node.Target = target
	node.Antecedents = antecedents
	return newNode(kindFlowReduceLabelData, node.AsNode(), NodeFactoryHooks{})
}
