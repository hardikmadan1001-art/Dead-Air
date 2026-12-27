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
    { id: 'horizon', title: 'Beyond the horizon', frequency: 5.82, source: 'observatory', cipherShift: 11, brief: 'A weather monitoring station is receiving an unexplained coded carrier. Locate its transmitter.', fragments: ['turn the dome', 'beyond the clouds', 'follow the stars'] }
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
export function createGame(caseId = 'relay') {
    const investigation = byId(cases, caseId) || cases[0];
    return { investigation, frequency: 6, receiver: 'north', observations: [], attempts: 3, state: 'investigating', score: 0, message: investigation.brief };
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
    const delta = Math.abs(game.frequency - nearest.frequency), strength = signalStrength(nearest.source, game.receiver);
    const quality = Math.max(0, Math.round(strength * (1 - delta / .25)));
    return { quality, locked: delta <= .035, detected: delta <= .25, target: delta <= .035 && Boolean(nearest.target), message: delta <= .035 && !nearest.target ? nearest.message : null, carrier: nearest.frequency };
}
export function rotateText(text, shift) {
    return text.toUpperCase().replace(/[A-Z]/g, letter => String.fromCharCode(65 + ((letter.charCodeAt(0) - 65 + shift) % 26 + 26) % 26));
}
export function recordSignal(game) {
    const signal = scan(game);
    if (game.state !== 'investigating' || !signal.locked || !signal.target) { game.message = 'Tune to the unknown carrier before logging evidence.'; return false; }
    if (game.observations.some(entry => entry.receiver === game.receiver)) { game.message = 'This receiver has already been logged. Switch antennas.'; return false; }
    const plain = game.investigation.fragments[game.observations.length];
    const fragment = plain ? rotateText(plain, game.investigation.cipherShift) : null;
    game.observations.push({ receiver: game.receiver, strength: signalStrength(game.investigation.source, game.receiver), fragment, decoded: null });
    game.message = 'Evidence logged from ' + byId(receivers, game.receiver).name + '.'; return true;
}
export function decodeFragment(game, receiverId, shift) {
    const entry = game.observations.find(item => item.receiver === receiverId);
    if (!entry?.fragment || entry.decoded || game.state !== 'investigating' || !Number.isInteger(shift) || shift < 0 || shift > 25) return false;
    if (shift !== game.investigation.cipherShift) { game.message = 'That rotor offset does not produce a readable message.'; return false; }
    entry.decoded = rotateText(entry.fragment, -shift);
    game.message = 'Fragment decrypted. Add it to your investigation.'; return true;
}
export function candidates(game) {
    if (!game.observations.length) return [];
    return landmarks.map(site => {
        const error = game.observations.reduce((total, entry) => total + Math.abs(signalStrength(site.id, entry.receiver) - entry.strength), 0);
        return { ...site, error, match: Math.max(0, Math.round(100 - error / game.observations.length * 3)) };
    }).sort((a, b) => a.error - b.error);
}
export function identify(game, id) {
    if (game.state !== 'investigating' || game.observations.length < 2 || !game.observations.some(entry => entry.decoded) || !byId(landmarks, id)) return false;
    if (id === game.investigation.source) {
        game.state = 'solved'; game.score = game.attempts * 100 + game.observations.length * 50 + game.observations.filter(entry => entry.decoded).length * 25;
        game.message = 'Signal source confirmed at ' + byId(landmarks, id).name + '.'; return true;
    }
    game.attempts--; game.message = 'That location does not match the transmission.';
    if (!game.attempts) { game.state = 'failed'; game.message = 'Investigation closed. The source was ' + byId(landmarks, game.investigation.source).name + '.'; }
    return false;
}
