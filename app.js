import { cases, receivers, landmarks, createGame, caseCode, parseCaseCode, evidenceRequirements, caseProgress, caseReport, tune, selectReceiver, scan, seekCarrier, bookmarkCarrier, jumpBookmark, removeBookmark, setAntenna, rotateAntenna, captureBearing, recordSignal, decodeFragment, decodePreview, morseCodes, morsePulses, candidates, compareEvidence, toggleSuspect, setNotes, identify, saveInvestigation, restoreInvestigation } from './game.js';

const $ = id => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const colors = ['#d6ac68', '#8cc7aa', '#a8a6d1', '#d28f76'];
const caseList = [...cases, { id: 'generated', title: 'Generated mystery' }];
const progress = {}, records = {};
let game = createGame(), selectedSite = null, decoderReceiver = null, rotor = 0, answer = '';
try {
    const saved = JSON.parse(localStorage.getItem('dead-air-session-v1') || '{}');
    for (const investigation of caseList) {
        const restored = restoreInvestigation(saved.progress?.[investigation.id]);
        if (restored) progress[investigation.id] = saveInvestigation(restored);
        const best = saved.records?.[investigation.id];
        if (Number.isInteger(best) && best > 0 && best <= 655) records[investigation.id] = best;
    }
    if (progress[saved.active]) game = restoreInvestigation(progress[saved.active]) || game;
    if (game.investigation.cipherType === 'columns') rotor = game.observations.some(entry => entry.decoded) ? game.investigation.cipherWidth : 2;
    else if (game.observations.some(entry => entry.decoded)) rotor = game.investigation.cipherShift || 0;
} catch {}
function persistCase() {
    const id = game.investigation.id;
    progress[id] = saveInvestigation(game);
    if (game.state === 'solved') records[id] = Math.max(records[id] || 0, game.score);
    try {
        localStorage.setItem('dead-air-session-v1', JSON.stringify({ active: id, progress, records }));
        $('save-status').textContent = 'LOCAL SAVE ACTIVE';
    } catch { $('save-status').textContent = 'SESSION ONLY'; }
}
const receiverButtons = new Map(), siteNodes = new Map(), receiverNodes = new Map();
function svg(tag, attributes = {}, label = '') {
    const node = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (label) node.textContent = label;
    return node;
}
function activate(node, action) {
    node.addEventListener('click', action);
    node.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action(); }
    });
}
function setup() {
    for (const investigation of caseList) {
        const option = document.createElement('option'); option.value = investigation.id; option.textContent = investigation.title; $('case-select').append(option);
    }
    for (const [index, receiver] of receivers.entries()) {
        const button = document.createElement('button'); button.className = 'receiver-button';
        const indicator = document.createElement('i'); indicator.style.background = colors[index];
        const label = document.createElement('span'); label.textContent = receiver.name;
        button.append(indicator, label); button.addEventListener('click', () => changeReceiver(receiver.id));
        $('receiver-list').append(button); receiverButtons.set(receiver.id, button);
        const node = svg('g', { class: 'receiver-point', role: 'button', tabindex: 0, transform: 'translate(' + receiver.x + ' ' + receiver.y + ')', 'aria-label': 'Use ' + receiver.name });
        node.append(svg('circle', { class: 'receiver-halo', r: 3.4 }), svg('path', { d: 'M0 -2.5L2.4 2H-2.4Z', stroke: colors[index], fill: '#1d2623', 'stroke-width': .6 }), svg('text', { class: 'receiver-label', y: -4.2, 'text-anchor': 'middle' }, receiver.id.toUpperCase()));
        activate(node, () => changeReceiver(receiver.id)); $('map-receivers').append(node); receiverNodes.set(receiver.id, node);
    }
    for (const site of landmarks) {
        const node = svg('g', { class: 'site-point', role: 'button', tabindex: 0, transform: 'translate(' + site.x + ' ' + site.y + ')', 'aria-label': site.name });
        node.append(svg('circle', { class: 'site-halo', r: 3.2 }), svg('circle', { class: 'site-core', r: 1.5 }), svg('text', { class: 'site-label', y: -3.5, 'text-anchor': 'middle' }, site.name));
        activate(node, () => { selectedSite = site.id; render(); }); $('map-sites').append(node); siteNodes.set(site.id, node);
    }
}
function renderSpectrum() {
    let path = '';
    for (let i = 0; i <= 320; i++) {
        const frequency = 4 + i / 40, quality = scan({ ...game, frequency }).quality;
        const noise = (Math.sin(i * 2.87) + Math.cos(i * 1.79)) * 1.4 + 3;
        path += (i ? 'L' : 'M') + (i / 320 * 720).toFixed(1) + ' ' + (132 - quality * 1.14 - noise).toFixed(1);
    }
    $('spectrum-line').setAttribute('d', path);
}
function changeReceiver(id) {
    if (game.state !== 'investigating') return;
    selectReceiver(game, id); renderSpectrum(); render();
}
function changeFrequency(value) {
    if (game.state !== 'investigating') return;
    tune(game, value); render();
}
function renderMemories() {
    const state = scan(game), list = $('memory-list'), markers = $('memory-markers'); list.replaceChildren(); markers.replaceChildren();
    const saved = game.bookmarks.includes(state.carrier);
    $('save-carrier').textContent = state.locked && saved ? 'Carrier saved' : 'Save carrier';
    $('save-carrier').disabled = !state.locked || saved || game.state !== 'investigating';
    $('seek-down').disabled = $('seek-up').disabled = game.state !== 'investigating';
    if (!game.bookmarks.length) { const empty = document.createElement('small'); empty.textContent = 'No saved carriers'; list.append(empty); }
    for (const frequency of game.bookmarks) {
        const chip = document.createElement('div'), recall = document.createElement('button'), remove = document.createElement('button');
        chip.className = 'memory-chip'; recall.textContent = frequency.toFixed(2); recall.setAttribute('aria-label', 'Recall ' + frequency.toFixed(2) + ' MHz');
        recall.disabled = game.state !== 'investigating'; recall.addEventListener('click', () => { jumpBookmark(game, frequency); render(); });
        remove.textContent = '×'; remove.setAttribute('aria-label', 'Remove ' + frequency.toFixed(2) + ' MHz bookmark');
        remove.addEventListener('click', () => { removeBookmark(game, frequency); render(); });
        chip.append(recall, remove); list.append(chip);
        const x = (frequency - 4) / 8 * 720;
        markers.append(svg('line', { x1: x, x2: x, y1: 0, y2: 142, stroke: '#d6ac68', 'stroke-width': 1.5, 'stroke-dasharray': '4 5', opacity: .5 }));
    }
}
function renderRadio() {
    const signal = scan(game), position = (game.frequency - 4) / 8 * 720;
    $('frequency').textContent = game.frequency.toFixed(2); $('tuning').value = game.frequency;
    $('signal-value').textContent = String(signal.quality).padStart(2, '0') + '%'; $('signal-fill').style.width = signal.quality + '%';
    $('frequency-marker').setAttribute('x1', position); $('frequency-marker').setAttribute('x2', position);
    $('marker-dot').setAttribute('cx', position); $('marker-dot').setAttribute('cy', 132 - signal.quality * 1.14 - 3);
    $('lock-state').textContent = signal.locked ? 'CARRIER LOCKED' : signal.detected ? 'SIGNAL DETECTED' : 'SEARCHING';
    $('lock-state').classList.toggle('locked', signal.locked);
    const recorded = game.observations.find(entry => entry.receiver === game.receiver);
    const directional = game.antenna === 'directional';
    $('antenna-mode').textContent = directional ? 'DIRECTIONAL' : 'OMNI'; $('antenna-mode').setAttribute('aria-pressed', String(directional));
    $('antenna-mode').disabled = game.state !== 'investigating'; $('bearing-dial').disabled = !directional || game.state !== 'investigating';
    $('bearing-dial').value = game.bearing; $('bearing-value').textContent = String(game.bearing).padStart(3, '0') + '°';
    $('compass-needle').setAttribute('transform', 'rotate(' + game.bearing + ' 40 40)');
    $('bearing-hint').textContent = !directional ? 'Switch to directional to measure a bearing.' : !signal.target ? 'Lock the unknown carrier first.' : !recorded ? 'Log a signal reading first.' : signal.aligned ? 'Aligned. Record the bearing.' : 'Sweep the antenna for maximum signal.';
    $('bearing-hint').classList.toggle('aligned', signal.target && signal.aligned);
    $('capture-bearing').disabled = !recorded || !signal.target || !signal.aligned || game.state !== 'investigating';
    $('capture-bearing').textContent = Number.isFinite(recorded?.bearing) ? 'Update bearing' : 'Record bearing';
    const intercept = recorded ? recorded.decoded ? 'DECRYPTED: ' + recorded.decoded : recorded.fragment ? 'ENCRYPTED: ' + recorded.fragment : 'Signal reading logged. No new fragment.' : 'Unknown carrier. Log a reading to recover an encrypted fragment.';
    $('transmission').textContent = signal.locked ? signal.target ? intercept : signal.message : signal.detected ? 'Carrier nearby. Fine tune until the receiver locks.' : 'Static. Search for peaks on the spectrum.';
    $('decode-jump').disabled = !game.observations.some(entry => entry.fragment && !entry.decoded) || game.state !== 'investigating';
    $('record').disabled = !signal.target || Boolean(recorded) || game.state !== 'investigating';
    $('tuning').disabled = game.state !== 'investigating';
    document.querySelectorAll('[data-step]').forEach(button => { button.disabled = game.state !== 'investigating'; });
    for (const receiver of receivers) {
        const button = receiverButtons.get(receiver.id), logged = game.observations.some(entry => entry.receiver === receiver.id);
        button.setAttribute('aria-pressed', String(receiver.id === game.receiver)); button.classList.toggle('logged', logged); button.disabled = game.state !== 'investigating';
        receiverNodes.get(receiver.id).classList.toggle('active', receiver.id === game.receiver);
        receiverNodes.get(receiver.id).classList.toggle('logged', logged);
    }
}
const city = $('city'), cityZooms = [1, 1.5, 2.25];
let cityZoom = 0, cityView = { x: 0, y: 0, size: 100 }, cityDrag = null;
function updateCityView(cx = cityView.x + cityView.size / 2, cy = cityView.y + cityView.size / 2) {
    const zoom = cityZooms[cityZoom], size = 100 / zoom;
    cityView = { x: Math.max(0, Math.min(100 - size, cx - size / 2)), y: Math.max(0, Math.min(100 - size, cy - size / 2)), size };
    city.setAttribute('viewBox', [cityView.x, cityView.y, size, size].join(' ')); city.classList.toggle('zoomed', cityZoom > 0);
    $('city-fit').textContent = Math.round(zoom * 100) + '%'; $('city-out').disabled = cityZoom === 0; $('city-in').disabled = cityZoom === cityZooms.length - 1;
}
function resetCityView() { cityZoom = 0; updateCityView(50, 50); }
$('city-in').addEventListener('click', () => {
    if (cityZoom === cityZooms.length - 1) return;
    const focus = landmarks.find(site => site.id === selectedSite) || receivers.find(receiver => receiver.id === game.receiver), first = cityZoom === 0;
    cityZoom++; if (first) updateCityView(focus.x, focus.y); else updateCityView();
});
$('city-out').addEventListener('click', () => { if (cityZoom > 0) { cityZoom--; updateCityView(); } });
$('city-fit').addEventListener('click', resetCityView);
city.setAttribute('tabindex', '0');
city.addEventListener('pointerdown', event => {
    if (!cityZoom || event.button !== 0 || event.target.closest('.site-point, .receiver-point')) return;
    const rect = city.getBoundingClientRect();
    cityDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, cx: cityView.x + cityView.size / 2, cy: cityView.y + cityView.size / 2, scale: Math.min(rect.width, rect.height) / cityView.size };
    city.setPointerCapture(event.pointerId); city.classList.add('dragging'); event.preventDefault();
});
city.addEventListener('pointermove', event => {
    if (cityDrag?.id !== event.pointerId) return;
    updateCityView(cityDrag.cx - (event.clientX - cityDrag.x) / cityDrag.scale, cityDrag.cy - (event.clientY - cityDrag.y) / cityDrag.scale);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) city.addEventListener(event, () => { cityDrag = null; city.classList.remove('dragging'); });
city.addEventListener('keydown', event => {
    if (event.target !== city || !cityZoom || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const dx = event.key === 'ArrowLeft' ? -8 : event.key === 'ArrowRight' ? 8 : 0, dy = event.key === 'ArrowUp' ? -8 : event.key === 'ArrowDown' ? 8 : 0;
    updateCityView(cityView.x + cityView.size / 2 + dx, cityView.y + cityView.size / 2 + dy);
});
updateCityView();
function renderMap() {
    const rankings = candidates(game), match = rankings.find(site => site.id === selectedSite), site = landmarks.find(site => site.id === selectedSite);
    $('signal-rings').replaceChildren();
    for (const entry of game.observations) {
        const index = receivers.findIndex(receiver => receiver.id === entry.receiver), receiver = receivers[index];
        const radius = (100 - entry.strength) / .94;
        $('signal-rings').append(svg('circle', { cx: receiver.x, cy: receiver.y, r: radius.toFixed(2), fill: 'none', stroke: colors[index], 'stroke-width': .45, 'stroke-dasharray': '1.6 1.2', opacity: .72 }));
        if (Number.isFinite(entry.bearing)) {
            const angle = entry.bearing * Math.PI / 180;
            const point = value => (receiver.x + Math.sin(value) * 130) + ',' + (receiver.y - Math.cos(value) * 130);
            $('signal-rings').append(svg('polygon', { points: receiver.x + ',' + receiver.y + ' ' + point(angle - .175) + ' ' + point(angle + .175), fill: colors[index], opacity: .08 }));
            $('signal-rings').append(svg('line', { x1: receiver.x, y1: receiver.y, x2: receiver.x + Math.sin(angle) * 130, y2: receiver.y - Math.cos(angle) * 130, stroke: colors[index], 'stroke-width': .6, opacity: .9 }));
        }
    }
    for (const site of landmarks) {
        const node = siteNodes.get(site.id), rating = rankings.find(entry => entry.id === site.id);
        node.classList.toggle('excluded', game.ruledOut.includes(site.id));
        node.classList.toggle('selected', selectedSite === site.id); node.classList.toggle('likely', Boolean(rating && rating.match >= 90));
        node.setAttribute('aria-pressed', String(selectedSite === site.id));
    }
    $('site-name').textContent = site?.name || 'Choose a location';
    const required = evidenceRequirements(game), decoded = game.observations.filter(entry => entry.decoded).length;
    const enough = game.observations.length >= required.readings && decoded >= required.decoded;
    $('map-confidence').textContent = game.investigation.id === 'generated' ? 'CALIBRATION ±3%' : 'FICTIONAL NETWORK';
    const excluded = selectedSite && game.ruledOut.includes(selectedSite);
    $('site-fit').textContent = excluded ? 'Ruled out. Restore this location before confirming.' : !enough ? game.observations.length + '/' + required.readings + ' receiver readings · ' + decoded + '/' + required.decoded + ' decoded clues required.' : match ? match.match + '% approximate match · ' + match.error + ' reading difference' : 'Select a marked location to compare it with your evidence.';
    $('confirm-source').disabled = !selectedSite || !enough || Boolean(excluded) || game.state !== 'investigating';
    $('rule-out').textContent = excluded ? 'Restore candidate' : 'Rule out location';
    $('rule-out').disabled = !selectedSite || game.state !== 'investigating';
}
function renderSuspects() {
    const ranked = candidates(game), list = $('suspect-list'); list.replaceChildren();
    for (const site of ranked.length ? ranked : landmarks) {
        const button = document.createElement('button'); button.className = 'suspect-row';
        const excluded = game.ruledOut.includes(site.id), label = document.createElement('span'), fit = document.createElement('strong');
        button.setAttribute('aria-pressed', String(site.id === selectedSite)); button.classList.toggle('excluded', excluded);
        label.textContent = site.name; fit.textContent = excluded ? 'RULED OUT' : Number.isFinite(site.match) ? site.match + '%' : 'NO DATA';
        button.append(label, fit); button.addEventListener('click', () => { selectedSite = site.id; render(); }); list.append(button);
    }
    const details = compareEvidence(game, selectedSite), comparison = $('comparison-list'); comparison.replaceChildren();
    $('comparison-title').textContent = landmarks.find(site => site.id === selectedSite)?.name || 'Select a candidate';
    if (!details.length) { const empty = document.createElement('p'); empty.textContent = 'Select a candidate and log a measurement to compare it.'; comparison.append(empty); }
    else {
        const header = document.createElement('div'); header.className = 'comparison-row table-head';
        for (const text of ['RECEIVER', 'LOGGED', 'EXPECTED', 'DIFF.']) { const span = document.createElement('span'); span.textContent = text; header.append(span); }
        comparison.append(header);
        for (const entry of details) {
            const row = document.createElement('div'); row.className = 'comparison-row';
            for (const text of [receivers.find(receiver => receiver.id === entry.receiver).name, entry.measured + '%', entry.predicted + '%', (entry.difference > 0 ? '+' : '') + entry.difference + '%' + (entry.bearingDifference === null ? '' : ' · ' + entry.bearingDifference + '°')]) {
                const span = document.createElement('span'); span.textContent = text; row.append(span);
            }
            comparison.append(row);
        }
    }
    if ($('case-notes').value !== game.notes) $('case-notes').value = game.notes;
    $('note-count').textContent = game.notes.length + ' / 500';
}
let pulsePlayback = null, pulseFrame = 0;
function pulseKey(entry) { return game.investigation.id + ':' + (game.investigation.seed ?? '-') + ':' + entry.receiver + ':' + entry.fragment; }
function stopPulseReplay(completed = false) {
    if (pulseFrame) cancelAnimationFrame(pulseFrame);
    pulseFrame = 0; pulsePlayback = null;
    $('morse-led').classList.remove('lit'); $('morse-play').textContent = 'Replay signal'; $('morse-rate').disabled = false;
    $('morse-pulse-label').textContent = completed ? 'END OF FRAGMENT' : 'READY'; $('morse-progress').style.width = completed ? '100%' : '0%';
}
function updateMorsePlayer(entry, morse) {
    const available = morse && Boolean(entry?.fragment);
    $('morse-player').hidden = !available;
    if (pulsePlayback && (!available || pulsePlayback.key !== pulseKey(entry))) stopPulseReplay();
    $('morse-play').disabled = !available;
}
function pulseFrameStep(time) {
    if (!pulsePlayback) return;
    if (pulsePlayback.start === null) pulsePlayback.start = time;
    const elapsed = time - pulsePlayback.start, pulse = pulsePlayback.timeline.find(item => elapsed < item.end);
    if (!pulse) { stopPulseReplay(true); return; }
    $('morse-led').classList.toggle('lit', pulse.on); $('morse-pulse-label').textContent = pulse.label;
    $('morse-progress').style.width = Math.min(100, elapsed / pulsePlayback.total * 100) + '%';
    pulseFrame = requestAnimationFrame(pulseFrameStep);
}
function togglePulseReplay() {
    if (pulsePlayback) { stopPulseReplay(); return; }
    const entry = game.observations.find(item => item.receiver === decoderReceiver);
    if (game.investigation.cipherType !== 'morse' || !entry?.fragment) return;
    let total = 0; const unit = Number($('morse-rate').value), pulses = morsePulses(entry.fragment);
    if (!pulses.length) return;
    const timeline = pulses.map(pulse => ({ ...pulse, end: total += pulse.units * unit }));
    pulsePlayback = { key: pulseKey(entry), timeline, start: null, total };
    $('morse-play').textContent = 'Stop replay'; $('morse-rate').disabled = true; pulseFrame = requestAnimationFrame(pulseFrameStep);
}
function renderDecoder() {
    const entries = game.observations.filter(entry => entry.fragment), select = $('decoder-select');
    if (!entries.some(entry => entry.receiver === decoderReceiver)) decoderReceiver = entries.find(entry => !entry.decoded)?.receiver || entries[0]?.receiver || null;
    select.replaceChildren();
    for (const entry of entries) {
        const option = document.createElement('option'); option.value = entry.receiver;
        option.textContent = receivers.find(receiver => receiver.id === entry.receiver).name + (entry.decoded ? ' ✓' : ''); select.append(option);
    }
    if (!entries.length) { const option = document.createElement('option'); option.textContent = 'No fragments received'; select.append(option); }
    if (decoderReceiver) select.value = decoderReceiver;
    const entry = entries.find(item => item.receiver === decoderReceiver), morse = game.investigation.cipherType === 'morse', columns = game.investigation.cipherType === 'columns';
    updateMorsePlayer(entry, morse);
    const inactive = !entry || Boolean(entry.decoded) || game.state !== 'investigating';
    $('decoder-kind').textContent = morse ? 'MORSE / TRANSLATE' : columns ? 'COLUMN CIPHER / REASSEMBLE' : 'ALPHABET ROTOR / DECODE';
    $('decoder-title').textContent = morse ? 'Morse translator' : columns ? 'Column reassembler' : 'Message decoder';
    $('rotor-readout').hidden = morse; $('rotor-wrap').hidden = morse; $('morse-answer').hidden = !morse; $('morse-reference').hidden = !morse;
    $('rotor-label').textContent = columns ? 'COLUMN WIDTH' : 'ROTATE ALPHABET BACK'; $('rotor-range').textContent = columns ? '2–8' : '0–25';
    $('rotor').min = columns ? 2 : 0; $('rotor').max = columns ? 8 : 25;
    $('rotor').setAttribute('aria-label', columns ? 'Column width' : 'Decoder rotor offset');
    $('rotor').value = rotor; $('rotor-value').textContent = String(rotor).padStart(2, '0');
    $('decoder-raw').textContent = entry?.fragment || 'WAITING FOR TRANSMISSION';
    $('decoder-preview').textContent = entry ? entry.decoded || decodePreview(game.investigation, entry.fragment, morse ? answer : rotor) || 'TYPE TRANSLATION' : 'WAITING FOR FRAGMENT';
    $('decoder-preview').classList.toggle('decoded', Boolean(entry?.decoded));
    const input = $('morse-input'); if (input.value !== (entry?.decoded || answer)) input.value = entry?.decoded || answer;
    $('decoder-instruction').textContent = morse ? 'Use the reference to translate dots and dashes. A slash marks a new word.' : columns ? 'Change the number of columns to reassemble the scrambled phrase. Dots represent spaces.' : 'Rotate the alphabet until the preview becomes a readable phrase.';
    const grid = $('morse-grid');
    if (!grid.childElementCount) for (const [index, code] of morseCodes.entries()) { const cell = document.createElement('span'); cell.textContent = String.fromCharCode(65 + index) + ' ' + code; grid.append(cell); }
    $('decode-apply').disabled = inactive || (morse && !answer.trim());
    $('rotor').disabled = inactive; input.disabled = inactive; select.disabled = !entries.length;
}
function renderEvidence() {
    const fragments = $('fragments'); fragments.replaceChildren();
    for (let i = 0; i < 3; i++) {
        const row = document.createElement('div'), index = document.createElement('small'), text = document.createElement('span'), entry = game.observations[i];
        row.className = 'fragment' + (entry?.decoded ? ' recovered' : entry?.fragment ? ' encrypted' : ''); index.textContent = String(i + 1).padStart(2, '0');
        text.textContent = entry?.decoded || entry?.fragment || 'Awaiting intercepted fragment'; row.append(index, text); fragments.append(row);
    }
    $('fragment-count').textContent = String(game.observations.filter(entry => entry.decoded).length).padStart(2, '0') + ' / 03';
    renderDecoder();
    $('evidence-count').textContent = String(game.observations.length).padStart(2, '0') + ' READINGS';
    const table = $('evidence-table'); table.replaceChildren();
    if (!game.observations.length) { const empty = document.createElement('p'); empty.textContent = 'No evidence logged. Find the carrier, then switch receiver stations.'; table.append(empty); }
    for (const entry of game.observations) {
        const row = document.createElement('div'), station = document.createElement('span'), reading = document.createElement('strong');
        row.className = 'evidence-row'; station.textContent = receivers.find(receiver => receiver.id === entry.receiver).name;
        reading.textContent = entry.strength + '%' + (Number.isFinite(entry.bearing) ? ' · ' + String(entry.bearing).padStart(3, '0') + '°' : '');
        row.append(station, reading); table.append(row);
    }
    $('case-result').hidden = game.state === 'investigating';
    $('result-title').textContent = game.state === 'solved' ? 'Source confirmed.' : 'Investigation closed.';
    $('result-detail').textContent = game.state === 'solved' ? game.score + ' points · ' + game.observations.length + ' receiver readings · ' + game.attempts + ' confirmations left' : game.message;
}
function renderArchive() {
    const list = $('archive-list'); list.replaceChildren();
    $('archive-count').textContent = Object.keys(records).length + ' / ' + caseList.length + ' SOLVED';
    for (const [index, investigation] of caseList.entries()) {
        const saved = progress[investigation.id], button = document.createElement('button'); button.className = 'archive-row';
        button.setAttribute('aria-pressed', String(investigation.id === game.investigation.id));
        const number = document.createElement('small'), label = document.createElement('div'), name = document.createElement('strong'), detail = document.createElement('small'), best = document.createElement('b');
        number.textContent = String(index + 1).padStart(2, '0'); name.textContent = investigation.title;
        detail.textContent = saved?.state === 'solved' ? 'CASE SOLVED' : saved?.state === 'failed' ? 'UNSOLVED / REPLAY' : saved?.observations.length ? saved.observations.length + (saved.observations.length === 1 ? ' reading logged' : ' readings logged') : 'No evidence logged';
        best.textContent = records[investigation.id] ? records[investigation.id] + ' PTS' : '—';
        label.append(name, detail); button.append(number, label, best);
        button.addEventListener('click', () => chooseCase(investigation.id)); list.append(button);
    }
}
const guideActions = {
    tune: ['Find an unknown carrier on the spectrum. Seek or fine-tune until it locks.', 'Tune radio'],
    log: ['The unknown transmission is locked. Log a reading from this receiver.', 'Log reading'],
    switch: ['Switch to an antenna that has not been logged yet.', 'Switch antenna'],
    decode: ['Open the decoder and unlock enough fragments to verify the message.', 'Open decoder'],
    identify: ['Compare the candidate locations, then confirm the matching source.', 'Inspect map'],
    archive: ['Case solved. Your result is saved in the investigation archive.', 'View archive'],
    retry: ['Confirmations exhausted. Restart the case to investigate again.', 'Restart case']
};
function renderGuide() {
    const progress = caseProgress(game), active = { tune: 'signal', log: 'readings', switch: 'readings', decode: 'decoded', identify: 'confirmed' }[progress.next];
    for (const [key, done] of Object.entries(progress.steps)) {
        const step = $('guide-' + key); step.classList.toggle('done', done); step.classList.toggle('current', active === key);
        if (active === key) step.setAttribute('aria-current', 'step'); else step.removeAttribute('aria-current');
    }
    $('guide-readings-count').textContent = progress.readings + '/' + progress.required.readings;
    $('guide-decoded-count').textContent = progress.decoded + '/' + progress.required.decoded;
    $('guide-description').textContent = guideActions[progress.next][0]; $('guide-action').textContent = guideActions[progress.next][1];
}
function jumpTo(id) { const element = $(id); element.scrollIntoView({ behavior: 'smooth', block: 'center' }); element.focus({ preventScroll: true }); }
$('guide-action').addEventListener('click', () => {
    const next = caseProgress(game).next;
    if (next === 'tune') jumpTo('tuning');
    else if (next === 'log') jumpTo('record');
    else if (next === 'switch') {
        const receiver = receivers.find(item => !game.observations.some(entry => entry.receiver === item.id));
        if (receiver) changeReceiver(receiver.id); jumpTo(scan(game).target ? 'record' : 'tuning');
    } else if (next === 'decode') jumpTo('decoder-select');
    else if (next === 'identify') jumpTo('city');
    else if (next === 'archive') $('archive-list').scrollIntoView({ behavior: 'smooth', block: 'center' });
    else if (next === 'retry') jumpTo('reset-case');
});
function render() {
    const seed = game.investigation.id === 'generated' ? game.investigation.seed : progress.generated?.seed;
    $('challenge-code').textContent = Number.isInteger(seed) ? caseCode(seed) : 'NO CASE CODE';
    $('copy-code').disabled = !Number.isInteger(seed);
    $('case-select').value = game.investigation.id; $('case-title').textContent = game.investigation.title; $('brief').textContent = game.investigation.brief;
    $('attempts').textContent = String(game.attempts).padStart(2, '0'); $('status-tag').textContent = game.state === 'investigating' ? 'OPEN CASE' : 'CASE CLOSED';
    $('case-state').textContent = game.state === 'solved' ? 'SOLVED' : game.state === 'failed' ? 'UNSOLVED' : 'IN PROGRESS'; $('message').textContent = game.message;
    persistCase(); renderRadio(); renderMemories(); renderMap(); renderEvidence(); renderSuspects(); renderArchive(); renderGuide();
}
function setCase(next) {
    $('include-notes').checked = false;
    game = next; selectedSite = null; decoderReceiver = null; answer = '';
    const discovered = game.observations.some(entry => entry.decoded);
    rotor = game.investigation.cipherType === 'columns' ? discovered ? game.investigation.cipherWidth : 2 : discovered ? game.investigation.cipherShift || 0 : 0;
    resetCityView();
    renderSpectrum(); render();
}
function resetCase(id = game.investigation.id) { setCase(createGame(id, game.investigation.seed)); }
$('generate-case').addEventListener('click', () => { setCase(createGame('generated')); $('code-status').textContent = 'New unlisted carrier generated.'; });
$('load-code').addEventListener('click', () => {
    const seed = parseCaseCode($('case-code-input').value);
    if (seed === null) { $('code-status').textContent = 'Enter an 8-digit hexadecimal case code (0–9, A–F).'; return; }
    const existing = progress.generated;
    setCase(existing?.seed === seed ? restoreInvestigation(existing) || createGame('generated', seed) : createGame('generated', seed));
    $('code-status').textContent = 'Signal case ' + caseCode(seed) + ' loaded.';
});
function chooseCase(id) {
    if (id === game.investigation.id) return;
    setCase(restoreInvestigation(progress[id]) || createGame(id));
}
$('case-select').addEventListener('change', event => chooseCase(event.target.value));
$('reset-case').addEventListener('click', () => resetCase());
$('record').addEventListener('click', () => {
    if (recordSignal(game) && game.observations.at(-1).fragment) { decoderReceiver = game.receiver; answer = ''; }
    render();
});
$('decoder-select').addEventListener('change', event => { decoderReceiver = event.target.value; answer = ''; renderDecoder(); });
$('rotor').addEventListener('input', event => { rotor = Number(event.target.value); renderDecoder(); });
$('morse-input').addEventListener('input', event => { answer = event.target.value; renderDecoder(); });
$('decode-apply').addEventListener('click', () => { decodeFragment(game, decoderReceiver, game.investigation.cipherType === 'morse' ? answer : rotor); render(); });
$('decode-jump').addEventListener('click', () => { $('decoder-panel').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
$('confirm-source').addEventListener('click', () => { identify(game, selectedSite); render(); });
$('tuning').addEventListener('input', event => changeFrequency(Number(event.target.value)));
document.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => changeFrequency(game.frequency + Number(button.dataset.step))));
$('spectrum').addEventListener('click', event => { const rect = $('spectrum').getBoundingClientRect(); changeFrequency(4 + (event.clientX - rect.left) / rect.width * 8); });
setup(); renderSpectrum(); render();
$('antenna-mode').addEventListener('click', () => { setAntenna(game, game.antenna === 'omni' ? 'directional' : 'omni'); renderSpectrum(); render(); });
$('bearing-dial').addEventListener('input', event => { rotateAntenna(game, Number(event.target.value)); renderSpectrum(); render(); });
$('capture-bearing').addEventListener('click', () => { captureBearing(game); render(); });
$('rule-out').addEventListener('click', () => { toggleSuspect(game, selectedSite); render(); });
$('case-notes').addEventListener('input', event => { setNotes(game, event.target.value); $('note-count').textContent = game.notes.length + ' / 500'; persistCase(); });
$('seek-down').addEventListener('click', () => { seekCarrier(game, -1); render(); });
$('seek-up').addEventListener('click', () => { seekCarrier(game, 1); render(); });
$('save-carrier').addEventListener('click', () => { bookmarkCarrier(game); render(); });
$('morse-play').addEventListener('click', togglePulseReplay);
document.addEventListener('visibilitychange', () => { if (document.hidden && pulsePlayback) stopPulseReplay(); });
$('download-report').addEventListener('click', () => {
    const report = caseReport(game, $('include-notes').checked);
    const url = URL.createObjectURL(new Blob([report], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url;
    link.download = 'dead-air-' + (game.investigation.id === 'generated' ? caseCode(game.investigation.seed) : game.investigation.id) + '-report.txt';
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    game.message = 'Field report downloaded locally.'; render();
});
$('copy-code').addEventListener('click', async () => {
    const seed = game.investigation.id === 'generated' ? game.investigation.seed : progress.generated?.seed;
    if (!Number.isInteger(seed)) return;
    const code = caseCode(seed);
    try { await navigator.clipboard.writeText(code); $('code-status').textContent = 'Case code ' + code + ' copied.'; }
    catch { const input = $('case-code-input'); input.value = code; input.focus(); input.select(); $('code-status').textContent = 'Case code selected. Copy it from the input.'; }
});
$('download-report').addEventListener('click', () => { $('include-notes').checked = false; });
window.addEventListener('keydown', event => {
    if (game.state !== 'investigating' || event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === '[' || event.key === ']') { event.preventDefault(); seekCarrier(game, event.key === '[' ? -1 : 1); render(); }
    else if (event.key.toLowerCase() === 'm') { event.preventDefault(); bookmarkCarrier(game); render(); }
});
