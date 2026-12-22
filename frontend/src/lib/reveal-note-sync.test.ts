import { expect, it } from 'vitest';
import { applyControllerPatch, applyHostPatch } from './runtime-sync';

const patch = (revision: number, changes: RuntimePatchEvent['changes']): RuntimePatchEvent => ({
	type_: 'runtime_patch',
	base_revision: revision - 1,
	revision,
	changes
});

it('takes the note away again when the next question starts', () => {
	const display = { lastRevision: 1 } as HostGameState;
	applyHostPatch(display, patch(2, { revealed_note: 'The Night Watch' }));
	expect(display.revealedNote).toBe('The Night Watch');
	applyHostPatch(display, patch(3, { revealed_note: null }));
	expect(display.revealedNote).toBeUndefined();

	const phone = { lastRevision: 1 } as ControllerState;
	applyControllerPatch(phone, patch(2, { host_note: 'The Night Watch' }));
	expect(phone.hostNote).toBe('The Night Watch');
	applyControllerPatch(phone, patch(3, { host_note: null }));
	expect(phone.hostNote).toBeUndefined();
});
