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
export function bearingAt(sourceId, receiverId) {
    const source = byId(landmarks, sourceId), receiver = byId(receivers, receiverId);
    if (!source || !receiver) return null;
    return (Math.atan2(source.x - receiver.x, receiver.y - source.y) * 180 / Math.PI + 360) % 360;
}
export function angleDifference(a, b) { return Math.abs(((a - b + 540) % 360) - 180); }
export function createGame(caseId = 'relay') {
    const investigation = byId(cases, caseId) || cases[0];
    return { investigation, frequency: 6, receiver: 'north', antenna: 'omni', bearing: 0, observations: [], attempts: 3, state: 'investigating', score: 0, message: investigation.brief };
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
    const delta = Math.abs(game.frequency - nearest.frequency), strength = signalStrength(nearest.source, game.receiver);
    const difference = angleDifference(game.bearing, bearingAt(nearest.source, game.receiver));
    const gain = game.antenna === 'directional' ? .25 + .75 * Math.cos(difference * Math.PI / 360) ** 2 : 1;
    const quality = Math.max(0, Math.round(strength * gain * (1 - delta / .25))), locked = delta <= .035;
    return { quality, locked, detected: delta <= .25, target: locked && Boolean(nearest.target), aligned: locked && game.antenna === 'directional' && difference <= 10, message: locked && !nearest.target ? nearest.message : null, carrier: nearest.frequency };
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
export function captureBearing(game) {
    const signal = scan(game), entry = game.observations.find(item => item.receiver === game.receiver);
    if (game.state !== 'investigating' || !entry || !signal.target || !signal.aligned) { game.message = 'Log the unknown carrier, then align the directional antenna.'; return false; }
    entry.bearing = game.bearing;
    game.message = 'Bearing recorded: ' + String(game.bearing).padStart(3, '0') + '° at ' + byId(receivers, game.receiver).name + '.';
    return true;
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
        const strengthError = game.observations.reduce((total, entry) => total + Math.abs(signalStrength(site.id, entry.receiver) - entry.strength), 0);
        const bearingError = game.observations.reduce((total, entry) => total + (Number.isFinite(entry.bearing) ? angleDifference(entry.bearing, bearingAt(site.id, entry.receiver)) : 0), 0);
        const error = Math.round(strengthError + bearingError * .35);
        return { ...site, error, match: Math.max(0, Math.round(100 - error / game.observations.length * 3)) };
    }).sort((a, b) => a.error - b.error);
}
export function identify(game, id) {
    if (game.state !== 'investigating' || game.observations.length < 2 || !game.observations.some(entry => entry.decoded) || !byId(landmarks, id)) return false;
    if (id === game.investigation.source) {
        game.state = 'solved'; game.score = game.attempts * 100 + game.observations.length * 50 + game.observations.filter(entry => entry.decoded).length * 25 + game.observations.filter(entry => Number.isFinite(entry.bearing)).length * 20;
        game.message = 'Signal source confirmed at ' + byId(landmarks, id).name + '.'; return true;
    }
    game.attempts--; game.message = 'That location does not match the transmission.';
    if (!game.attempts) { game.state = 'failed'; game.message = 'Investigation closed. The source was ' + byId(landmarks, game.investigation.source).name + '.'; }
    return false;
}

export function saveInvestigation(game) {
    return {
        version: 1, caseId: game.investigation.id, frequency: game.frequency, receiver: game.receiver, antenna: game.antenna, bearing: game.bearing,
        observations: game.observations.map(entry => ({ receiver: entry.receiver, decoded: Boolean(entry.decoded), bearing: Number.isFinite(entry.bearing) ? entry.bearing : null })),
        attempts: game.attempts, state: game.state
    };
}
export function restoreInvestigation(saved) {
    if (saved?.version !== 1 || !byId(cases, saved.caseId) || !byId(receivers, saved.receiver) || !['omni', 'directional'].includes(saved.antenna)) return null;
    if (!Number.isFinite(saved.frequency) || saved.frequency < 4 || saved.frequency > 12 || !Number.isInteger(saved.bearing) || saved.bearing < 0 || saved.bearing > 359) return null;
    if (!['investigating', 'solved', 'failed'].includes(saved.state) || !Number.isInteger(saved.attempts) || saved.attempts < 0 || saved.attempts > 3 || (saved.state === 'failed') !== (saved.attempts === 0)) return null;
    if (!Array.isArray(saved.observations) || saved.observations.length > receivers.length) return null;
    const game = createGame(saved.caseId), seen = new Set();
    tune(game, game.investigation.frequency);
    for (const entry of saved.observations) {
        if (!byId(receivers, entry?.receiver) || seen.has(entry.receiver) || typeof entry.decoded !== 'boolean') return null;
        if (entry.bearing !== null && (!Number.isInteger(entry.bearing) || entry.bearing < 0 || entry.bearing > 359)) return null;
        seen.add(entry.receiver); selectReceiver(game, entry.receiver);
        if (!recordSignal(game)) return null;
        if (entry.decoded && !decodeFragment(game, entry.receiver, game.investigation.cipherShift)) return null;
        if (entry.bearing !== null) {
            setAntenna(game, 'directional'); rotateAntenna(game, entry.bearing);
            if (!captureBearing(game)) return null;
        }
    }
    game.attempts = saved.attempts;
    tune(game, saved.frequency); selectReceiver(game, saved.receiver); setAntenna(game, saved.antenna); rotateAntenna(game, saved.bearing);
    if (saved.state === 'solved') {
        if (!identify(game, game.investigation.source)) return null;
    } else if (saved.state === 'failed') {
        if (game.observations.length < 2 || !game.observations.some(entry => entry.decoded)) return null;
        game.state = 'failed'; game.message = 'Investigation closed. The source was ' + byId(landmarks, game.investigation.source).name + '.';
    } else game.message = 'Investigation resumed from local storage.';
    return game;
}
