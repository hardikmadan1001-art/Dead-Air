import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, tune, selectReceiver, scan, recordSignal, decodeFragment, rotateText, candidates, identify, signalStrength, bearingAt, angleDifference, setAntenna, rotateAntenna, captureBearing, cases, receivers } from '../game.js';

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
        for (const receiver of receivers.slice(0, 3)) assert.ok(decodeFragment(game, receiver.id, investigation.cipherShift));
        assert.ok(identify(game, investigation.source)); assert.equal(game.state, 'solved'); assert.equal(game.score, 525);
    }
});

test('wrong guesses consume attempts and close the case after three errors', () => {
    const game = createGame(); tune(game, 7.36); recordSignal(game); selectReceiver(game, 'east'); recordSignal(game); decodeFragment(game, 'north', 3);
    for (let i = 0; i < 3; i++) assert.equal(identify(game, 'beacon'), false);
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
