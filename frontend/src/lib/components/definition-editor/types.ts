/** The whole game as a table, or one question at a time. */
export type EditorView = 'overview' | 'questions';

export type FlatStepItem = {
	roundIndex: number;
	stepIndex: number;
	roundId: string;
	roundTitle: string;
	step: StepDefinition;
	stepKey: string;
	stepId: string;
	globalIndex: number;
};
