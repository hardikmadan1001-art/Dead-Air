export const receivers = [
    { id: 'north', name: 'North antenna', x: 12, y: 12 },
    { id: 'east', name: 'East rooftop', x: 94, y: 39 },
    { id: 'south', name: 'South mast', x: 49, y: 94 },
    { id: 'west', name: 'West station', x: 7, y: 62 }
];
export const landmarks = [
    { id: 'beacon', name: 'Harbor Beacon', x: 18, y: 78 },
    { id: 'archive', name: 'City Archive', x: 33, y: 24 },
    { id: 'observatory', name: 'Observatory', x: 77, y: 20 },
    { id: 'depot', name: 'Rail Depot', x: 70, y: 64 },
    { id: 'tower', name: 'Water Tower', x: 51, y: 40 },
    { id: 'market', name: 'Market Roof', x: 42, y: 72 },
    { id: 'warehouse', name: 'East Warehouse', x: 86, y: 82 },
    { id: 'cinema', name: 'Old Cinema', x: 19, y: 43 }
];
export const cases = [
    { id: 'relay', title: 'The missing relay', frequency: 7.36, source: 'tower', cipherShift: 3, brief: 'A maintenance transmitter reappeared after weeks of silence. Find where the signal is coming from.', fragments: ['above the street', 'round silhouette', 'listen for the water'] },
    { id: 'midnight', title: 'The midnight broadcast', frequency: 9.18, source: 'cinema', cipherShift: 7, brief: 'A repeated message has interrupted the local receiver network. Identify the old broadcasting site.', fragments: ['the last show ended', 'rows stand empty', 'the silver screen remains'] },
    { id: 'horizon', title: 'Beyond the horizon', frequency: 5.82, source: 'observatory', cipherShift: 11, brief: 'A weather monitoring station is receiving an unexplained coded carrier. Locate its transmitter.', fragments: ['turn the dome', 'beyond the clouds', 'follow the stars'] },
    { id: 'fog', title: 'The fog signal', frequency: 6.48, source: 'beacon', cipherType: 'morse', brief: 'A narrow carrier sends bursts of dots and dashes whenever the harbor lights flicker. Decode the message and trace its origin.', fragments: ['salt on lens', 'light turns', 'watch the tide'] },
    { id: 'dispatch', title: 'Platform zero', frequency: 11.22, source: 'depot', cipherType: 'columns', cipherWidth: 4, brief: 'A railway service channel is broadcasting scrambled groups of letters. Reassemble the columns and find the source.', fragments: ['steel footsteps', 'the final platform', 'red signal'] },
    { id: 'archive', title: 'The lost catalogue', frequency: 8.02, source: 'archive', cipherType: 'columns', cipherWidth: 5, brief: 'An unidentified carrier is repeating a catalogue of lost places. Recover the message from a broken column cipher.', fragments: ['shelves of silence', 'paper remembers', 'the oldest record'] }
];
const background = [
    { frequency: 4.76, source: 'depot', message: 'Transit maintenance loop — no new reports.' },
    { frequency: 8.44, source: 'market', message: 'Weather bulletin — clear skies over the city.' },
    { frequency: 10.66, source: 'beacon', message: 'Harbor navigation marker — routine beacon.' }
];
const byId = (items, id) => items.find(item => item.id === id);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function signalStrength(sourceId, receiverId) {
    const source = byId(landmarks, sourceId), receiver = byId(receivers, receiverId);
    return source && receiver ? Math.max(5, Math.round(100 - distance(source, receiver) * .94)) : 0;
}
export function bearingAt(sourceId, receiverId) {
    const source = byId(landmarks, sourceId), receiver = byId(receivers, receiverId);
    if (!source || !receiver) return null;
    return (Math.atan2(source.x - receiver.x, receiver.y - source.y) * 180 / Math.PI + 360) % 360;
}
export function angleDifference(a, b) { return Math.abs(((a - b + 540) % 360) - 180); }
export function caseCode(seed) { return (seed >>> 0).toString(16).padStart(8, '0').toUpperCase(); }
export function parseCaseCode(value) { return typeof value === 'string' && /^[0-9a-f]{1,8}$/i.test(value.trim()) ? Number.parseInt(value.trim(), 16) : null; }
function generatedInvestigation(seed) {
    let state = seed >>> 0;
    const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    const bank = [...cases, { source: 'market', fragments: ['morning stalls', 'voices below', 'roof above the square'] }, { source: 'warehouse', fragments: ['crates in rows', 'the loading dock', 'east of the river'] }];
    const chosen = bank[Math.floor(random() * bank.length)];
    const frequencies = Array.from({ length: 361 }, (_, i) => Math.round((4.4 + i * .02) * 100) / 100).filter(frequency => background.every(signal => Math.abs(signal.frequency - frequency) > .55));
    const frequency = frequencies[Math.floor(random() * frequencies.length)], type = ['caesar', 'morse', 'columns'][Math.floor(random() * 3)];
    const cipher = type === 'caesar' ? { cipherShift: 1 + Math.floor(random() * 25) } : type === 'columns' ? { cipherType: 'columns', cipherWidth: 3 + Math.floor(random() * 5) } : { cipherType: 'morse' };
    const noise = Object.fromEntries(receivers.map(receiver => [receiver.id, Math.floor(random() * 7) - 3]));
    return { id: 'generated', seed: seed >>> 0, title: 'Unlisted carrier ' + caseCode(seed), frequency, source: chosen.source, fragments: [...chosen.fragments], noise, ...cipher,
        brief: 'An unlisted carrier has appeared in the fictional city network. Receiver calibration is imperfect. Log three readings and decrypt two clues before confirming the source.' };
}
export function createGame(caseId = 'relay', seed = Date.now() >>> 0) {
    const investigation = caseId === 'generated' ? generatedInvestigation(seed) : byId(cases, caseId) || cases[0];
    return { investigation, frequency: 6, receiver: 'north', antenna: 'omni', bearing: 0, observations: [], bookmarks: [], ruledOut: [], notes: '', attempts: 3, state: 'investigating', score: 0, message: investigation.brief };
}
export function evidenceRequirements(game) { return game.investigation.id === 'generated' ? { readings: 3, decoded: 2 } : { readings: 2, decoded: 1 }; }
export function measuredStrength(game, receiverId) {
    return Math.max(5, Math.min(100, signalStrength(game.investigation.source, receiverId) + (game.investigation.noise?.[receiverId] || 0)));
}
export function setAntenna(game, mode) {
    if (!['omni', 'directional'].includes(mode) || game.state !== 'investigating') return false;
    game.antenna = mode; return true;
}
export function rotateAntenna(game, value) {
    if (!Number.isFinite(value) || game.state !== 'investigating') return false;
    game.bearing = ((Math.round(value) % 360) + 360) % 360; return true;
}
export function tune(game, value) {
    if (!Number.isFinite(value)) return false;
    game.frequency = Math.max(4, Math.min(12, Math.round(value * 100) / 100)); return true;
}
export function selectReceiver(game, receiverId) {
    if (!byId(receivers, receiverId)) return false;
    game.receiver = receiverId; return true;
}
export function scan(game) {
    const broadcasts = [...background, { frequency: game.investigation.frequency, source: game.investigation.source, target: true }];
    const nearest = broadcasts.sort((a, b) => Math.abs(game.frequency - a.frequency) - Math.abs(game.frequency - b.frequency))[0];
    const delta = Math.abs(game.frequency - nearest.frequency), strength = nearest.target ? measuredStrength(game, game.receiver) : signalStrength(nearest.source, game.receiver);
    const difference = angleDifference(game.bearing, bearingAt(nearest.source, game.receiver));
    const gain = game.antenna === 'directional' ? .25 + .75 * Math.cos(difference * Math.PI / 360) ** 2 : 1;
    const quality = Math.max(0, Math.round(strength * gain * (1 - delta / .25))), locked = delta <= .035;
    return { quality, locked, detected: delta <= .25, target: locked && Boolean(nearest.target), aligned: locked && game.antenna === 'directional' && difference <= 10, message: locked && !nearest.target ? nearest.message : null, carrier: nearest.frequency };
}
function carrierFrequencies(game) { return [...background.map(signal => signal.frequency), game.investigation.frequency].sort((a, b) => a - b); }
export function seekCarrier(game, direction) {
    if (game.state !== 'investigating' || ![-1, 1].includes(direction)) return false;
    const frequencies = carrierFrequencies(game);
    const next = direction === 1 ? frequencies.find(value => value > game.frequency + .035) ?? frequencies[0] : [...frequencies].reverse().find(value => value < game.frequency - .035) ?? frequencies.at(-1);
    tune(game, next); game.message = 'Seek locked on ' + game.frequency.toFixed(2) + ' MHz.'; return true;
}
export function bookmarkCarrier(game) {
    const signal = scan(game);
    if (game.state !== 'investigating' || !signal.locked || game.bookmarks.includes(signal.carrier)) return false;
    game.bookmarks.push(signal.carrier); game.bookmarks.sort((a, b) => a - b);
    game.message = 'Carrier saved in receiver memory.'; return true;
}
export function jumpBookmark(game, frequency) {
    if (game.state !== 'investigating' || !game.bookmarks.includes(frequency)) return false;
    tune(game, frequency); game.message = 'Recalled ' + frequency.toFixed(2) + ' MHz from memory.'; return true;
}
export function removeBookmark(game, frequency) {
    if (!game.bookmarks.includes(frequency)) return false;
    game.bookmarks = game.bookmarks.filter(value => value !== frequency); game.message = 'Carrier removed from memory.'; return true;
}
export function rotateText(text, shift) {
    return text.toUpperCase().replace(/[A-Z]/g, letter => String.fromCharCode(65 + ((letter.charCodeAt(0) - 65 + shift) % 26 + 26) % 26));
}
export const morseCodes = ['.-', '-...', '-.-.', '-..', '.', '..-.', '--.', '....', '..', '.---', '-.-', '.-..', '--', '-.', '---', '.--.', '--.-', '.-.', '...', '-', '..-', '...-', '.--', '-..-', '-.--', '--..'];
const normalize = text => String(text).trim().replace(/\s+/g, ' ').toUpperCase();
export function morsePulses(text) {
    if (typeof text !== 'string' || !text.trim()) return [];
    const words = text.trim().split(/\s*\/\s*/).map(word => word.split(/\s+/));
    if (words.some(word => word.some(letter => !/^[.-]{1,5}$/.test(letter)))) return [];
    const pulses = [];
    for (const [wordIndex, word] of words.entries()) {
        for (const [letterIndex, letter] of word.entries()) {
            for (const [index, symbol] of [...letter].entries()) {
                pulses.push({ on: true, units: symbol === '.' ? 1 : 3, label: symbol === '.' ? 'DOT' : 'DASH' });
                if (index < letter.length - 1) pulses.push({ on: false, units: 1, label: 'SYMBOL GAP' });
            }
            if (letterIndex < word.length - 1) pulses.push({ on: false, units: 3, label: 'LETTER GAP' });
        }
        if (wordIndex < words.length - 1) pulses.push({ on: false, units: 7, label: 'WORD GAP' });
    }
    return pulses;
}
export function encodeMessage(investigation, text) {
    const plain = normalize(text);
    if (investigation.cipherType === 'morse') return plain.split(' ').map(word => [...word].map(letter => morseCodes[letter.charCodeAt(0) - 65]).join(' ')).join(' / ');
    if (investigation.cipherType === 'columns') {
        const letters = plain.replaceAll(' ', '·'), width = investigation.cipherWidth;
        let encoded = '';
        for (let column = 0; column < width; column++) for (let index = column; index < letters.length; index += width) encoded += letters[index];
        return encoded;
    }
    return rotateText(plain, investigation.cipherShift);
}
export function decodePreview(investigation, fragment, key) {
    if (!fragment) return '';
    if (investigation.cipherType === 'morse') return typeof key === 'string' ? normalize(key) : '';
    if (!Number.isInteger(key)) return '';
    if (investigation.cipherType === 'columns') {
        if (key < 2 || key > 8) return '';
        const rows = Math.floor(fragment.length / key), extra = fragment.length % key, result = [];
        let offset = 0;
        for (let column = 0; column < key; column++) {
            const length = rows + (column < extra ? 1 : 0);
            for (let row = 0; row < length; row++) result[row * key + column] = fragment[offset++];
        }
        return result.join('').replaceAll('·', ' ');
    }
    return key >= 0 && key <= 25 ? rotateText(fragment, -key) : '';
}
export function recordSignal(game) {
    const signal = scan(game);
    if (game.state !== 'investigating' || !signal.locked || !signal.target) { game.message = 'Tune to the unknown carrier before logging evidence.'; return false; }
    if (game.observations.some(entry => entry.receiver === game.receiver)) { game.message = 'This receiver has already been logged. Switch antennas.'; return false; }
    const plain = game.investigation.fragments[game.observations.length];
    const fragment = plain ? encodeMessage(game.investigation, plain) : null;
    game.observations.push({ receiver: game.receiver, strength: measuredStrength(game, game.receiver), fragment, decoded: null });
    game.message = 'Evidence logged from ' + byId(receivers, game.receiver).name + '.'; return true;
}
export function captureBearing(game) {
    const signal = scan(game), entry = game.observations.find(item => item.receiver === game.receiver);
    if (game.state !== 'investigating' || !entry || !signal.target || !signal.aligned) { game.message = 'Log the unknown carrier, then align the directional antenna.'; return false; }
    entry.bearing = game.bearing;
    game.message = 'Bearing recorded: ' + String(game.bearing).padStart(3, '0') + '° at ' + byId(receivers, game.receiver).name + '.';
    return true;
}
export function decodeFragment(game, receiverId, key) {
    const entry = game.observations.find(item => item.receiver === receiverId);
    if (!entry?.fragment || entry.decoded || game.state !== 'investigating') return false;
    const preview = decodePreview(game.investigation, entry.fragment, key);
    const expected = normalize(game.investigation.fragments[game.observations.indexOf(entry)]);
    if (preview !== expected) {
        game.message = game.investigation.cipherType === 'morse' ? 'The translation does not match the intercepted code.' : game.investigation.cipherType === 'columns' ? 'Try a different column width.' : 'That rotor offset does not produce a readable message.';
        return false;
    }
    entry.decoded = preview;
    game.message = 'Fragment decrypted. Add it to your investigation.'; return true;
}
export function compareEvidence(game, siteId) {
    if (!byId(landmarks, siteId)) return [];
    return game.observations.map(entry => {
        const predicted = signalStrength(siteId, entry.receiver);
        return { receiver: entry.receiver, measured: entry.strength, predicted, difference: entry.strength - predicted,
            bearingDifference: Number.isFinite(entry.bearing) ? Math.round(angleDifference(entry.bearing, bearingAt(siteId, entry.receiver))) : null };
    });
}
export function candidates(game) {
    if (!game.observations.length) return [];
    return landmarks.map(site => {
        const comparison = compareEvidence(game, site.id);
        const strengthError = comparison.reduce((total, entry) => total + Math.abs(entry.difference), 0);
        const bearingError = comparison.reduce((total, entry) => total + (entry.bearingDifference ?? 0), 0);
        const error = Math.round(strengthError + bearingError * .35);
        return { ...site, error, match: Math.max(0, Math.round(100 - error / game.observations.length * 3)), excluded: game.ruledOut.includes(site.id) };
    }).sort((a, b) => Number(a.excluded) - Number(b.excluded) || a.error - b.error);
}
export function toggleSuspect(game, id) {
    if (game.state !== 'investigating' || !byId(landmarks, id)) return false;
    if (game.ruledOut.includes(id)) {
        game.ruledOut = game.ruledOut.filter(site => site !== id);
        game.message = byId(landmarks, id).name + ' restored to the suspect list.';
    } else {
        game.ruledOut.push(id); game.message = byId(landmarks, id).name + ' ruled out by investigator.';
    }
    return true;
}
export function setNotes(game, text) {
    if (typeof text !== 'string') return false;
    game.notes = text.slice(0, 500); return true;
}
export function identify(game, id) {
    const required = evidenceRequirements(game);
    if (game.state !== 'investigating' || game.observations.length < required.readings || game.observations.filter(entry => entry.decoded).length < required.decoded || !byId(landmarks, id) || game.ruledOut.includes(id)) return false;
    if (id === game.investigation.source) {
        game.state = 'solved'; game.score = game.attempts * 100 + game.observations.length * 50 + game.observations.filter(entry => entry.decoded).length * 25 + game.observations.filter(entry => Number.isFinite(entry.bearing)).length * 20;
        game.message = 'Signal source confirmed at ' + byId(landmarks, id).name + '.'; return true;
    }
    game.attempts--; game.ruledOut.push(id); game.message = 'That location does not match the transmission. It has been ruled out.';
    if (!game.attempts) { game.state = 'failed'; game.message = 'Investigation closed. The source was ' + byId(landmarks, game.investigation.source).name + '.'; }
    return false;
}

export function saveInvestigation(game) {
    return {
        version: 1, caseId: game.investigation.id, seed: game.investigation.seed ?? null, frequency: game.frequency, receiver: game.receiver, antenna: game.antenna, bearing: game.bearing,
        observations: game.observations.map(entry => ({ receiver: entry.receiver, decoded: Boolean(entry.decoded), bearing: Number.isFinite(entry.bearing) ? entry.bearing : null })),
        bookmarks: [...game.bookmarks], ruledOut: [...game.ruledOut], notes: game.notes, attempts: game.attempts, state: game.state
    };
}
export function restoreInvestigation(saved) {
    if (saved?.version !== 1 || (saved.caseId !== 'generated' && !byId(cases, saved.caseId)) || !byId(receivers, saved.receiver) || !['omni', 'directional'].includes(saved.antenna)) return null;
    if (saved.caseId === 'generated' && (!Number.isInteger(saved.seed) || saved.seed < 0 || saved.seed > 0xffffffff)) return null;
    if (!Number.isFinite(saved.frequency) || saved.frequency < 4 || saved.frequency > 12 || !Number.isInteger(saved.bearing) || saved.bearing < 0 || saved.bearing > 359) return null;
    if (!['investigating', 'solved', 'failed'].includes(saved.state) || !Number.isInteger(saved.attempts) || saved.attempts < 0 || saved.attempts > 3 || (saved.state === 'failed') !== (saved.attempts === 0)) return null;
    if (!Array.isArray(saved.observations) || saved.observations.length > receivers.length) return null;
    const game = createGame(saved.caseId, saved.seed), seen = new Set();
    tune(game, game.investigation.frequency);
    for (const entry of saved.observations) {
        if (!byId(receivers, entry?.receiver) || seen.has(entry.receiver) || typeof entry.decoded !== 'boolean') return null;
        if (entry.bearing !== null && (!Number.isInteger(entry.bearing) || entry.bearing < 0 || entry.bearing > 359)) return null;
        seen.add(entry.receiver); selectReceiver(game, entry.receiver);
        if (!recordSignal(game)) return null;
        const key = game.investigation.cipherType === 'morse' ? game.investigation.fragments[game.observations.length - 1] : game.investigation.cipherType === 'columns' ? game.investigation.cipherWidth : game.investigation.cipherShift;
        if (entry.decoded && !decodeFragment(game, entry.receiver, key)) return null;
        if (entry.bearing !== null) {
            setAntenna(game, 'directional'); rotateAntenna(game, entry.bearing);
            if (!captureBearing(game)) return null;
        }
    }
    const bookmarks = saved.bookmarks ?? [];
    if (!Array.isArray(bookmarks) || new Set(bookmarks).size !== bookmarks.length || !bookmarks.every(value => carrierFrequencies(game).includes(value))) return null;
    game.bookmarks = [...bookmarks].sort((a, b) => a - b);
    const excluded = saved.ruledOut ?? [];
    if (!Array.isArray(excluded) || new Set(excluded).size !== excluded.length || !excluded.every(id => byId(landmarks, id))) return null;
    game.ruledOut = [...excluded];
    if (!setNotes(game, saved.notes ?? '')) return null;
    game.attempts = saved.attempts;
    tune(game, saved.frequency); selectReceiver(game, saved.receiver); setAntenna(game, saved.antenna); rotateAntenna(game, saved.bearing);
    if (saved.state === 'solved') {
        if (!identify(game, game.investigation.source)) return null;
    } else if (saved.state === 'failed') {
        const required = evidenceRequirements(game);
        if (game.observations.length < required.readings || game.observations.filter(entry => entry.decoded).length < required.decoded) return null;
        game.state = 'failed'; game.message = 'Investigation closed. The source was ' + byId(landmarks, game.investigation.source).name + '.';
    } else game.message = 'Investigation resumed from local storage.';
    return game;
}

export function caseProgress(game) {
    const required = evidenceRequirements(game), signal = scan(game), readings = game.observations.length, decoded = game.observations.filter(entry => entry.decoded).length;
    const steps = { signal: readings > 0 || signal.target, readings: readings >= required.readings, decoded: decoded >= required.decoded, confirmed: game.state === 'solved' };
    let next = 'identify';
    if (game.state === 'solved') next = 'archive';
    else if (game.state === 'failed') next = 'retry';
    else if (!steps.readings) {
        if (game.observations.some(entry => entry.receiver === game.receiver)) next = 'switch';
        else next = signal.target ? 'log' : 'tune';
    } else if (!steps.decoded) next = 'decode';
    return { steps, next, readings, decoded, required };
}

export function caseReport(game, includeNotes = false) {
    const progress = caseProgress(game), investigation = game.investigation;
    const lines = ['DEAD AIR / SIGNAL BUREAU', 'FICTIONAL FIELD INVESTIGATION', '', investigation.title, 'STATUS: ' + game.state.toUpperCase(), 'CONFIRMATIONS LEFT: ' + game.attempts, 'EVIDENCE: ' + progress.readings + '/' + progress.required.readings + ' readings, ' + progress.decoded + '/' + progress.required.decoded + ' decoded', ''];
    if (investigation.id === 'generated') lines.push('CASE CODE: ' + caseCode(investigation.seed), '');
    if (game.state !== 'investigating') lines.push('SOURCE: ' + byId(landmarks, investigation.source).name, 'SCORE: ' + game.score, '');
    lines.push('RECEIVER READINGS');
    if (!game.observations.length) lines.push('No readings logged.');
    for (const entry of game.observations) {
        lines.push(byId(receivers, entry.receiver).name + ': ' + entry.strength + '%' + (Number.isFinite(entry.bearing) ? ' / ' + String(entry.bearing).padStart(3, '0') + '°' : ''));
        if (entry.fragment) lines.push('  ' + (entry.decoded ? 'DECODED: ' + entry.decoded : 'ENCRYPTED: ' + entry.fragment));
    }
    lines.push('', 'RULED OUT: ' + (game.ruledOut.map(id => byId(landmarks, id).name).join(', ') || 'None'));
    if (includeNotes && game.notes) lines.push('', 'INVESTIGATOR NOTES', game.notes);
    return lines.join('\n') + '\n';
}
