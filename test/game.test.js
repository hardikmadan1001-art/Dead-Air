import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, caseCode, parseCaseCode, evidenceRequirements, caseProgress, caseReport, measuredStrength, tune, selectReceiver, scan, seekCarrier, bookmarkCarrier, jumpBookmark, removeBookmark, recordSignal, decodeFragment, rotateText, encodeMessage, decodePreview, morsePulses, candidates, compareEvidence, toggleSuspect, setNotes, identify, signalStrength, bearingAt, angleDifference, setAntenna, rotateAntenna, captureBearing, saveInvestigation, restoreInvestigation, cases, receivers } from '../game.js';

test('the receiver clamps tuning to its fictional frequency band', () => {
    const game = createGame();
    assert.ok(tune(game, 20)); assert.equal(game.frequency, 12);
    assert.ok(tune(game, 3)); assert.equal(game.frequency, 4);
    assert.ok(tune(game, 7.364)); assert.equal(game.frequency, 7.36);
    assert.equal(tune(game, NaN), false);
});

test('decoy carriers and unknown signals can be distinguished by tuning', () => {
    const game = createGame();
    tune(game, 4.76); assert.equal(scan(game).locked, true); assert.equal(scan(game).target, false);
    assert.match(scan(game).message, /Transit maintenance/);
    assert.equal(recordSignal(game), false);
    tune(game, 7.2); assert.equal(scan(game).detected, true); assert.equal(scan(game).locked, false);
    tune(game, 7.36); assert.equal(scan(game).target, true);
});

test('evidence is unique per receiver and matches physical signal strength', () => {
    const game = createGame(); tune(game, 7.36);
    assert.ok(recordSignal(game)); assert.equal(game.observations[0].strength, signalStrength('tower', 'north'));
    assert.equal(recordSignal(game), false); assert.equal(game.observations.length, 1);
    assert.ok(selectReceiver(game, 'east')); assert.ok(recordSignal(game));
    assert.equal(game.observations.length, 2);
    assert.equal(candidates(game)[0].id, 'tower'); assert.equal(candidates(game)[0].match, 100);
});

test('every case is solvable by recording and decoding evidence from different antennas', () => {
    for (const investigation of cases) {
        const game = createGame(investigation.id); tune(game, investigation.frequency);
        assert.equal(identify(game, investigation.source), false); assert.equal(game.attempts, 3);
        for (const receiver of receivers.slice(0, 3)) { assert.ok(selectReceiver(game, receiver.id)); assert.ok(recordSignal(game)); }
        assert.equal(candidates(game)[0].id, investigation.source);
        assert.equal(identify(game, investigation.source), false);
        for (const [index, receiver] of receivers.slice(0, 3).entries()) {
            const key = investigation.cipherType === 'morse' ? investigation.fragments[index] : investigation.cipherType === 'columns' ? investigation.cipherWidth : investigation.cipherShift;
            assert.ok(decodeFragment(game, receiver.id, key));
        }
        assert.ok(identify(game, investigation.source)); assert.equal(game.state, 'solved'); assert.equal(game.score, 525);
    }
});

test('wrong guesses consume attempts and close the case after three errors', () => {
    const game = createGame(); tune(game, 7.36); recordSignal(game); selectReceiver(game, 'east'); recordSignal(game); decodeFragment(game, 'north', 3);
    assert.equal(identify(game, 'beacon'), false); assert.equal(game.attempts, 2);
    assert.equal(identify(game, 'beacon'), false); assert.equal(game.attempts, 2);
    for (const id of ['archive', 'depot']) assert.equal(identify(game, id), false);
    assert.equal(game.attempts, 0); assert.equal(game.state, 'failed');
    assert.equal(identify(game, 'tower'), false);
});

test('rotor wraps around the alphabet and rejects wrong keys without using confirmations', () => {
    assert.equal(rotateText('XYZ 12', 3), 'ABC 12'); assert.equal(rotateText('ABC', -3), 'XYZ');
    const game = createGame(); tune(game, 7.36); assert.ok(recordSignal(game));
    const entry = game.observations[0]; assert.equal(entry.fragment, 'DERYH WKH VWUHHW');
    assert.equal(decodeFragment(game, 'north', 2), false); assert.equal(entry.decoded, null); assert.equal(game.attempts, 3);
    assert.ok(decodeFragment(game, 'north', 3)); assert.equal(entry.decoded, 'ABOVE THE STREET');
    assert.equal(decodeFragment(game, 'north', 3), false);
});

test('directional gain peaks near a source and bearings can only be captured when aligned', () => {
    const game = createGame(); tune(game, 7.36); assert.ok(recordSignal(game));
    const omni = scan(game).quality, bearing = Math.round(bearingAt('tower', 'north'));
    assert.ok(setAntenna(game, 'directional'));
    assert.ok(rotateAntenna(game, bearing + 180));
    assert.ok(scan(game).quality < omni / 2); assert.equal(captureBearing(game), false);
    assert.ok(rotateAntenna(game, bearing)); assert.equal(scan(game).quality, omni);
    assert.ok(scan(game).aligned); assert.ok(captureBearing(game));
    assert.equal(game.observations[0].bearing, bearing);
    assert.equal(candidates(game)[0].id, 'tower');
});

test('bearings wrap at 360 degrees and contribute to case scores', () => {
    const game = createGame(); tune(game, 7.36);
    assert.equal(angleDifference(359, 1), 2);
    assert.ok(rotateAntenna(game, -1)); assert.equal(game.bearing, 359);
    for (const receiver of receivers.slice(0, 2)) {
        selectReceiver(game, receiver.id); assert.ok(recordSignal(game));
        setAntenna(game, 'directional'); rotateAntenna(game, bearingAt('tower', receiver.id)); assert.ok(captureBearing(game));
    }
    assert.ok(decodeFragment(game, 'north', 3)); assert.ok(identify(game, 'tower')); assert.equal(game.score, 465);
});

test('saved investigation restores tuning, decoded clues, antenna and evidence', () => {
    const game = createGame('midnight'); tune(game, 9.18); recordSignal(game); decodeFragment(game, 'north', 7);
    setAntenna(game, 'directional'); rotateAntenna(game, bearingAt('cinema', 'north')); captureBearing(game);
    selectReceiver(game, 'west'); recordSignal(game); tune(game, 9.1);
    const snapshot = JSON.parse(JSON.stringify(saveInvestigation(game))), restored = restoreInvestigation(snapshot);
    assert.ok(restored); assert.deepEqual(saveInvestigation(restored), snapshot);
    assert.equal(restored.observations[0].decoded, game.observations[0].decoded);
    assert.equal(restored.observations[0].strength, game.observations[0].strength);
});

test('completed case scores restore from actual evidence rather than stored score claims', () => {
    const game = createGame(); tune(game, 7.36); recordSignal(game); decodeFragment(game, 'north', 3); selectReceiver(game, 'east'); recordSignal(game);
    assert.ok(identify(game, 'tower')); const snapshot = saveInvestigation(game);
    const restored = restoreInvestigation({ ...snapshot, score: 99999 });
    assert.equal(restored.state, 'solved'); assert.equal(restored.score, game.score);
    assert.equal(restoreInvestigation({ ...snapshot, observations: [] }), null);
});

test('malformed receiver and bearing data cannot introduce invalid evidence', () => {
    const game = createGame(); tune(game, 7.36); recordSignal(game); const snapshot = saveInvestigation(game);
    assert.equal(restoreInvestigation(null), null);
    assert.equal(restoreInvestigation({ ...snapshot, observations: [snapshot.observations[0], snapshot.observations[0]] }), null);
    assert.equal(restoreInvestigation({ ...snapshot, observations: [{ receiver: 'north', decoded: false, bearing: 300 }] }), null);
    assert.equal(restoreInvestigation({ ...snapshot, attempts: 5 }), null);
});

test('Morse fragments require an actual decoded phrase', () => {
    const game = createGame('fog'); tune(game, 6.48); recordSignal(game);
    assert.equal(encodeMessage(game.investigation, 'SOS'), '... --- ...');
    assert.match(game.observations[0].fragment, /^[-./ ]+$/);
    assert.equal(decodeFragment(game, 'north', 'wrong phrase'), false);
    assert.ok(decodeFragment(game, 'north', '  salt on lens '));
    assert.equal(game.observations[0].decoded, 'SALT ON LENS');
    assert.equal(restoreInvestigation(saveInvestigation(game)).observations[0].decoded, 'SALT ON LENS');
});

test('column transposition reconstructs uneven columns and validates the chosen width', () => {
    const game = createGame('dispatch'), text = 'steel footsteps', encoded = encodeMessage(game.investigation, text);
    assert.notEqual(encoded, text.toUpperCase());
    assert.equal(decodePreview(game.investigation, encoded, 4), 'STEEL FOOTSTEPS');
    assert.notEqual(decodePreview(game.investigation, encoded, 3), 'STEEL FOOTSTEPS');
    tune(game, 11.22); recordSignal(game);
    assert.equal(decodeFragment(game, 'north', 3), false);
    assert.ok(decodeFragment(game, 'north', 4));
    assert.equal(restoreInvestigation(saveInvestigation(game)).observations[0].decoded, 'STEEL FOOTSTEPS');
});

test('case codes reproduce the same random carrier, cipher, source and calibration', () => {
    const seed = 0x0badc0de, code = caseCode(seed);
    assert.equal(code, '0BADC0DE'); assert.equal(parseCaseCode(code), seed);
    assert.equal(parseCaseCode('00000000'), 0); assert.equal(parseCaseCode('not hex'), null); assert.equal(parseCaseCode(null), null);
    const first = createGame('generated', seed), second = createGame('generated', parseCaseCode(code));
    assert.deepEqual(first.investigation, second.investigation);
    assert.notDeepEqual(first.investigation, createGame('generated', seed + 1).investigation);
    for (const receiver of receivers) assert.ok(Math.abs(measuredStrength(first, receiver.id) - signalStrength(first.investigation.source, receiver.id)) <= 3);
});

test('generated cases require three measurements and two decoded fragments', () => {
    const game = createGame('generated', 12345), investigation = game.investigation;
    assert.deepEqual(evidenceRequirements(game), { readings: 3, decoded: 2 }); tune(game, investigation.frequency);
    for (const [index, receiver] of receivers.slice(0, 2).entries()) {
        selectReceiver(game, receiver.id); assert.ok(recordSignal(game));
        const key = investigation.cipherType === 'morse' ? investigation.fragments[index] : investigation.cipherType === 'columns' ? investigation.cipherWidth : investigation.cipherShift;
        assert.ok(decodeFragment(game, receiver.id, key));
    }
    assert.equal(identify(game, investigation.source), false); assert.equal(game.attempts, 3);
    selectReceiver(game, 'south'); assert.ok(recordSignal(game)); assert.ok(identify(game, investigation.source));
    const restored = restoreInvestigation(JSON.parse(JSON.stringify(saveInvestigation(game))));
    assert.deepEqual(restored.investigation, investigation); assert.equal(restored.score, game.score); assert.equal(restored.state, 'solved');
    assert.deepEqual(restored.observations, game.observations);
});

test('suspect comparison exposes individual receiver differences and allows reversible elimination', () => {
    const game = createGame(); tune(game, 7.36); recordSignal(game); decodeFragment(game, 'north', 3); selectReceiver(game, 'east'); recordSignal(game);
    assert.ok(compareEvidence(game, 'tower').every(entry => entry.difference === 0));
    assert.ok(compareEvidence(game, 'beacon').some(entry => entry.difference !== 0));
    assert.ok(toggleSuspect(game, 'tower')); assert.ok(game.ruledOut.includes('tower'));
    assert.notEqual(candidates(game)[0].id, 'tower'); assert.equal(identify(game, 'tower'), false); assert.equal(game.attempts, 3);
    assert.ok(toggleSuspect(game, 'tower')); assert.equal(candidates(game)[0].id, 'tower');
    assert.ok(identify(game, 'tower'));
});

test('private local case notes and ruled-out locations survive a saved case', () => {
    const game = createGame(); assert.ok(toggleSuspect(game, 'beacon'));
    assert.ok(setNotes(game, 'North reading suggests inland.')); const snapshot = saveInvestigation(game);
    const restored = restoreInvestigation(snapshot);
    assert.deepEqual(restored.ruledOut, ['beacon']); assert.equal(restored.notes, game.notes);
    assert.equal(restoreInvestigation({ ...snapshot, ruledOut: ['beacon', 'beacon'] }), null);
    assert.ok(setNotes(game, 'x'.repeat(600))); assert.equal(game.notes.length, 500);
});

test('seek finds the next carrier in either direction and wraps the fictional band', () => {
    const game = createGame();
    assert.ok(seekCarrier(game, 1)); assert.equal(game.frequency, 7.36); assert.ok(scan(game).target);
    assert.ok(seekCarrier(game, 1)); assert.equal(game.frequency, 8.44);
    assert.ok(seekCarrier(game, 1)); assert.equal(game.frequency, 10.66);
    assert.ok(seekCarrier(game, 1)); assert.equal(game.frequency, 4.76);
    assert.ok(seekCarrier(game, -1)); assert.equal(game.frequency, 10.66);
    assert.equal(seekCarrier(game, 0), false);
});

test('carrier memory saves only locked frequencies and restores them without duplicates', () => {
    const game = createGame(); assert.equal(bookmarkCarrier(game), false);
    tune(game, 7.34); assert.ok(bookmarkCarrier(game)); assert.equal(bookmarkCarrier(game), false);
    assert.deepEqual(game.bookmarks, [7.36]);
    seekCarrier(game, 1); assert.ok(bookmarkCarrier(game)); assert.deepEqual(game.bookmarks, [7.36, 8.44]);
    const restored = restoreInvestigation(saveInvestigation(game)); assert.deepEqual(restored.bookmarks, game.bookmarks);
    assert.ok(jumpBookmark(restored, 7.36)); assert.equal(restored.frequency, 7.36);
    assert.ok(removeBookmark(restored, 7.36)); assert.deepEqual(restored.bookmarks, [8.44]);
    assert.equal(jumpBookmark(restored, 7.36), false);
    assert.equal(restoreInvestigation({ ...saveInvestigation(game), bookmarks: [4.99] }), null);
});

test('Morse replay uses standard dot, dash, letter and word spacing', () => {
    const pulses = morsePulses('... - / .');
    assert.deepEqual(pulses.map(pulse => pulse.units), [1, 1, 1, 1, 1, 3, 3, 7, 1]);
    assert.deepEqual(pulses.map(pulse => pulse.on), [true, false, true, false, true, false, true, false, true]);
    assert.equal(pulses[5].label, 'LETTER GAP'); assert.equal(pulses[7].label, 'WORD GAP');
    assert.deepEqual(morsePulses('invalid'), []); assert.deepEqual(morsePulses(''), []);
});

test('workflow guide responds to real tuning, evidence, decoding and confirmation', () => {
    const game = createGame(); assert.equal(caseProgress(game).next, 'tune');
    tune(game, 7.36); assert.equal(caseProgress(game).next, 'log');
    recordSignal(game); assert.equal(caseProgress(game).next, 'switch');
    selectReceiver(game, 'east'); assert.equal(caseProgress(game).next, 'log');
    recordSignal(game); assert.equal(caseProgress(game).next, 'decode');
    decodeFragment(game, 'north', 3); assert.equal(caseProgress(game).next, 'identify');
    identify(game, 'tower'); assert.equal(caseProgress(game).next, 'archive');
    assert.ok(Object.values(caseProgress(game).steps).every(Boolean));
});

test('field reports reveal only collected evidence and exclude private notes unless requested', () => {
    const game = createGame(); tune(game, 7.36); recordSignal(game); setNotes(game, 'Private theory');
    const report = caseReport(game);
    assert.match(report, /ENCRYPTED: DERYH WKH VWUHHW/);
    assert.doesNotMatch(report, /Water Tower|Private theory/);
    assert.match(caseReport(game, true), /INVESTIGATOR NOTES\nPrivate theory/);
    decodeFragment(game, 'north', 3); selectReceiver(game, 'east'); recordSignal(game); identify(game, 'tower');
    assert.match(caseReport(game), /SOURCE: Water Tower/); assert.match(caseReport(game), /DECODED: ABOVE THE STREET/);
});
