// audio.ts
import { state, scaleTable1, scaleTable2 } from './config';
import { phraseDatabase, type PhraseItem, normalizePhrase } from './phrases';
import { rebuildSequencerUI, drawWaveIcon, setadsr, filterPhrases } from './ui';

export const getOscType = (id: string): OscillatorType => {
    const el = document.getElementById(id) as HTMLSelectElement | null;
    return (el ? el.value : 'sine') as OscillatorType;
};

const getStr = (id: string): string => {
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    return el ? el.value : '';
};

const getNum = (id: string): number => {
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    return el ? parseFloat(el.value) : 0;
};

export const setVal = (id: string, val: string | number): void => {
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    if (el) el.value = String(val);
};

const actx = new AudioContext();
const getV = (id: string): string | number => {
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    if (!el) return 0;
    return (id === 'type1' || id === 'type2') ? el.value : parseFloat(el.value);
};

function readAllDataFromUI() {
    const npm = (state.currentMeter === 4) ? 8 : 6;
    const total = npm * state.currentPhrase;
    state.melody1 = new Array(total).fill(0);
    state.melody2 = new Array(total).fill(0);
    for (let i = 0; i < total; i++) {
        const e1 = document.getElementById(`t1-s-${i}`) as HTMLInputElement | HTMLSelectElement | null;
        const e2 = document.getElementById(`t2-s-${i}`) as HTMLInputElement | HTMLSelectElement | null;
        if (e1 && e1.value !== "") state.melody1[i] = parseFloat(e1.value);
        if (e2 && e2.value !== "") state.melody2[i] = parseFloat(e2.value);
    }
}

export function up(truckno: 0 | 1 | 2 = 0) {
    ['vol', 'tempo', 'echo', 'vol1', 'atk1', 'dec1', 'sas1', 'res1', 'harm1', 'low1', 'echo1', 'vol2', 'atk2', 'dec2', 'sas2', 'res2', 'harm2', 'low2', 'echo2'].forEach(k => {
        const el = document.getElementById('v-' + k);
        const input = document.getElementById(k) as HTMLInputElement | null;
        if (el && input) el.textContent = input.value;
    });
    readAllDataFromUI();
    genC();

    if (truckno === 0) return;
    const rtn = document.getElementById('inst' + truckno) as HTMLSelectElement | null;
    if (rtn) rtn.value = 'custom';
}

export function toggleAcc(t: number, i: number, v: number) {
    const arr = (t === 1) ? state.acc1 : state.acc2;
    arr[i] = (arr[i] === v) ? 0 : v;
    refreshAccUI();
    up(0);
    if (!state.isPlaying) {
        const ctx = actx;
        let f = (t === 1) ? state.melody1[i] : state.melody2[i];
        if (f > 0) {
            if (arr[i] === 1) f *= 1.059463; else if (arr[i] === -1) f /= 1.059463;
            playNote(ctx, f, getV('type' + t) as OscillatorType, getV('echo') as number, getV('vol') as number, ctx.currentTime, 0.2, t);
        }
    }
}

function refreshAccUI() {
    const total = ((state.currentMeter === 4) ? 8 : 6) * state.currentPhrase;
    for (let t = 1; t <= 2; t++) {
        const arr = (t === 1) ? state.acc1 : state.acc2;
        for (let i = 0; i < total; i++) {
            const f = document.getElementById(`t${t}-flat-${i}`);
            const s = document.getElementById(`t${t}-sharp-${i}`);
            if (f && s) {
                f.classList.toggle('flat-on', arr[i] === -1);
                s.classList.toggle('sharp-on', arr[i] === 1);
            }
        }
    }
}

function playNote(
    ctx: BaseAudioContext,
    f: number,
    type: OscillatorType,
    echo: number,
    vol: number,
    time: number,
    dur: number,
    trackNum: number
) {
    if (f === 0 || isNaN(f)) return;

    const atk = Math.max(0.005, getNum('atk' + trackNum));
    const dec = Math.max(0.005, getNum('dec' + trackNum));
    const sas = getNum('sas' + trackNum) / 100;
    const res = Math.max(0.01, getNum('res' + trackNum));

    const harm = getNum('harm' + trackNum) / 100;
        // ★ トラック2（ベース）だけは設定値の半分（0.5倍）にスケーリング
    const baseBalance = (trackNum === 2) ? 0.5 : 1.0;
    const tvol = getNum('vol' + trackNum) / 50 * baseBalance;
    const tlow = getNum('low' + trackNum) / 100;

    let fac = 0.05;
    if (type === 'sine') fac = 0.20;
    else if (type === 'triangle') fac = 0.15;

    let pitchFactor = 1.0;
    if (f < 440) {
        pitchFactor = Math.min(6.0, 1.0 + (Math.log2(440 / f) * 4));
    }

    const peakVol = Math.max(0.001, fac * (vol / 100) * pitchFactor * tvol * 0.5);
    const sustainVol = Math.max(0.001, peakVol * sas);

    const applyAdsr = (gainParam: AudioParam, maxV: number, susV: number) => {
        const atkEnd = time + atk;
        const decEnd = atkEnd + dec;
        const noteEnd = time + dur;
        const relEnd = noteEnd + res;

        gainParam.setValueAtTime(0.0001, time);

        if (noteEnd <= atkEnd) {
            const ratio = dur / atk;
            const reachedVol = Math.max(0.001, maxV * ratio);
            gainParam.linearRampToValueAtTime(reachedVol, noteEnd);
            gainParam.exponentialRampToValueAtTime(0.0001, relEnd);
        } else if (noteEnd <= decEnd) {
            gainParam.linearRampToValueAtTime(maxV, atkEnd);
            const decProgress = (noteEnd - atkEnd) / dec;
            const reachedVol = Math.max(0.001, maxV - (maxV - susV) * decProgress);
            gainParam.linearRampToValueAtTime(reachedVol, noteEnd);
            gainParam.exponentialRampToValueAtTime(0.0001, relEnd);
        } else {
            gainParam.linearRampToValueAtTime(maxV, atkEnd);
            gainParam.linearRampToValueAtTime(susV, decEnd);
            gainParam.setValueAtTime(susV, noteEnd);
            gainParam.exponentialRampToValueAtTime(0.0001, relEnd);
        }
    };

    const totalEndTime = time + dur + res;

    const mG = ctx.createGain();
    mG.gain.setValueAtTime(1.0, time);
    mG.connect(ctx.destination);

    let out: AudioNode = mG;
    if (echo > 0) {
        const d = ctx.createDelay();
        d.delayTime.setValueAtTime(0.15, time);
        const fG = ctx.createGain();
        fG.gain.setValueAtTime(echo, time);
        d.connect(fG);
        fG.connect(d);
        fG.connect(mG);
        out = d;
    }

    const lowBoostFilter = ctx.createBiquadFilter();
    lowBoostFilter.type = "lowshelf";
    lowBoostFilter.frequency.setValueAtTime(200, time);
    lowBoostFilter.gain.setValueAtTime(20 * tlow, time);

    const baseGain = ctx.createGain();
    applyAdsr(baseGain.gain, peakVol, sustainVol);

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, time);
    osc.connect(lowBoostFilter);
    lowBoostFilter.connect(baseGain);
    baseGain.connect(mG);

    const trackEchoSend = getNum('echo' + trackNum) / 100;
    let sendGain: GainNode | null = null;
    if (echo > 0 && trackEchoSend > 0) {
        sendGain = ctx.createGain();
        sendGain.gain.setValueAtTime(trackEchoSend, time);
        baseGain.connect(sendGain);
        sendGain.connect(out);
    }

    osc.start(time);
    osc.stop(totalEndTime + 0.05);
    state.activeOscillators.push(osc);

    osc.onended = () => {
        try {
            osc.disconnect();
            baseGain.disconnect();
            if (echo > 0) out.disconnect();
        } catch (e) { }
    };

    if (harm > 0) {
        const harmOsc = ctx.createOscillator();
        const harmGain = ctx.createGain();
        applyAdsr(harmGain.gain, peakVol * harm, sustainVol * harm);

        harmOsc.type = 'sine';
        harmOsc.frequency.setValueAtTime(f * 2, time);
        harmOsc.connect(harmGain);
        harmGain.connect(mG);
        if (sendGain) harmGain.connect(sendGain);

        harmOsc.start(time);
        harmOsc.stop(totalEndTime + 0.05);
        state.activeOscillators.push(harmOsc);

        harmOsc.onended = () => {
            try {
                harmOsc.disconnect();
                harmGain.disconnect();
            } catch (e) { }
        };
    }
}

function playTracks(ctx: AudioContext, vol: number, currentStepDuration: number) {
    const totalLoopLength = ((state.currentMeter === 4) ? 8 : 6) * state.currentPhrase;
    const now = ctx.currentTime;
    const run = (mel: number[], acc: number[], ty: OscillatorType, tNum: number) => {
        let f = mel[state.stepIndex];
        if (f <= 0 || isNaN(f)) return;
        let tied = 0;
        for (let j = state.stepIndex + 1; j < totalLoopLength; j++) {
            if (mel[j] === -1) tied++; else break;
        }
        const dur = currentStepDuration * (1 + tied) * 0.9;
        if (acc[state.stepIndex] === 1) f *= 1.059463;
        else if (acc[state.stepIndex] === -1) f /= 1.059463;
        playNote(ctx, f, ty, getNum('echo'), vol, now, dur, tNum);
    };
    run(state.melody1, state.acc1, getV('type1') as OscillatorType, 1);
    run(state.melody2, state.acc2, getV('type2') as OscillatorType, 2);
}

function changeTempo() {
    clearInterval(state.timerId);
    if (!state.isPlaying) return;
    ['vol', 'tempo', 'echo', 'atk1', 'dec1', 'harm1', 'atk2', 'dec2', 'harm2'].forEach(k => {
        const el = document.getElementById('v-' + k);
        const input = document.getElementById(k) as HTMLInputElement | null;
        if (el && input) el.textContent = input.value;
    });
    readAllDataFromUI();
    const step = 60 / (getV('tempo') as number) / 2;
    const totalLoopLength = ((state.currentMeter === 4) ? 8 : 6) * state.currentPhrase;
    state.timerId = setInterval(() => {
        document.querySelectorAll('.note-box').forEach(b => b.classList.remove('active'));
        if (state.melody1.length === 0) return;
        state.stepIndex = state.stepIndex % totalLoopLength;
        const b1 = document.getElementById('t1-box-' + state.stepIndex);
        const b2 = document.getElementById('t2-box-' + state.stepIndex);
        if (b1) b1.classList.add('active');
        if (b2) b2.classList.add('active');
        playTracks(actx, getV('vol') as number, step);
        state.stepIndex = (state.stepIndex + 1) % totalLoopLength;
    }, step * 1000);
}

function togglePlay() {
    const input = document.getElementById('pBtn') as HTMLButtonElement | null;
    if (state.isPlaying) {
        clearInterval(state.timerId); state.isPlaying = false;
        if (input) input.textContent = '▶ BGMを再生する';
        document.querySelectorAll('.note-box').forEach(b => b.classList.remove('active'));
        state.activeOscillators.forEach(osc => { try { osc.stop(); osc.disconnect(); } catch (e) { } });
        state.activeOscillators = [];
    } else {
        if (actx.state === 'suspended') actx.resume(); state.isPlaying = true; state.stepIndex = 0;
        if (input) input.textContent = '⏹ 停止する'; changeTempo();
    }
}

function saveData() {
    readAllDataFromUI();
    const slot = getNum('saveSlot');
    const compositionData = {
        meter: state.currentMeter, phrase: state.currentPhrase, preset: state.currentPreset,
        m1: state.melody1, m2: state.melody2, a1: state.acc1, a2: state.acc2,
        t1: getStr('type1'), t2: getStr('type2'),
        vol: getNum('vol'), tempo: getNum('tempo'), echo: getNum('echo'),
        atk1: getNum('atk1'), dec1: getNum('dec1'), harm1: getNum('harm1'),
        atk2: getNum('atk2'), dec2: getNum('dec2'), harm2: getNum('harm2')
    };
    localStorage.setItem('js_bgm_slot_' + slot, JSON.stringify(compositionData));
    alert('📥 スロット ' + slot + ' に楽譜とシンセ設定を完全に記憶しました！');
}

function loadData() {
    const slot = getNum('saveSlot');
    const raw = localStorage.getItem('js_bgm_slot_' + slot);
    if (!raw) { alert('スロット ' + slot + ' にデータがありません。'); return; }
    const d = JSON.parse(raw);
    state.currentMeter = d.meter; state.currentPhrase = d.phrase; state.currentPreset = d.preset;
    state.melody1 = d.m1; state.melody2 = d.m2;
    state.acc1 = d.a1 ? d.a1 : new Array(32).fill(0); state.acc2 = d.a2 ? d.a2 : new Array(32).fill(0);
    setVal('type1', d.t1); setVal('type2', d.t2);
    setVal('vol', d.vol); setVal('tempo', d.tempo); setVal('echo', d.echo);
    if (d.atk1) {
        setVal('atk1', d.atk1); setVal('dec1', d.dec1); setVal('harm1', d.harm1);
        setVal('atk2', d.atk2); setVal('dec2', d.dec2); setVal('harm2', d.harm2);
    }
    document.getElementById('m-4')?.classList.toggle('active', state.currentMeter === 4);
    document.getElementById('m-3')?.classList.toggle('active', state.currentMeter === 3);
    for (let i = 1; i <= 4; i++) { document.getElementById('p-' + i)?.classList.toggle('active', i === state.currentPhrase); }
    rebuildSequencerUI();
    const npm = (state.currentMeter === 4) ? 8 : 6, total = npm * state.currentPhrase;
    for (let t = 1; t <= 2; t++) {
        const tr = (t === 1) ? state.melody1 : state.melody2;
        for (let i = 0; i < total; i++) {
            const sel = document.getElementById(`t${t}-s-${i}`) as HTMLSelectElement | null;
            if (sel && i < tr.length) {
                sel.value = String(tr[i]);
            }
        }
    }
    refreshAccUI(); drawWaveIcon(1); drawWaveIcon(2);
    if (state.isPlaying) { changeTempo(); } else { up(0); }
    alert('📤 スロット ' + slot + ' のシンセ＆楽譜を完全ロードしました！');
}

function genC() {
    const npm = (state.currentMeter === 4) ? 8 : 6, total = npm * state.currentPhrase;
    const activeMel1 = state.melody1.slice(0, total); const activeMel2 = state.melody2.slice(0, total);
    const sA1 = state.acc1.slice(0, total); const sA2 = state.acc2.slice(0, total);
    const vl = getNum('vol'), tm = getNum('tempo'), ec = getNum('echo'), ty1 = getV('type1'), ty2 = getV('type2');
    const atk1 = getNum('atk1'), dec1 = getNum('dec1'), harm1 = getNum('harm1') / 100, atk2 = getNum('atk2'), dec2 = getNum('dec2'), harm2 = getNum('harm2') / 100;
    let ecC = ec > 0 ? `const d=ctx.createDelay(), f=ctx.createGain(); d.delayTime.setValueAtTime(0.15,now); f.gain.setValueAtTime(${ec},now); d.connect(f); f.connect(d); mG.connect(d?d:mG);` : '';
    const cTextEl = document.getElementById('cText');
    if (cTextEl) {
        cTextEl.textContent = `function startPolyBGM() {\n    const ctx = new AudioContext(), m1 = [${activeMel1.join(',')}], m2 = [${activeMel2.join(',')}], a1 = [${sA1.join(',')}], a2 = [${sA2.join(',')}];\n    let idx = 0, step = ${60 / tm / 2};\n    setInterval(() => {\n        const now = ctx.currentTime; const play = (m, acc, ty, atk, dec, harm) => {\n            let f = m[idx]; if (f <= 0) return; let tied = 0; for (let j = idx+1; j < m.length; j++) { if (m[j] === -1) tied++; else break; }\n            const dur = step * (1 + tied) * 0.9; if (acc[idx] === 1) f *= 1.059463; else if (acc[idx] === -1) f /= 1.059463;\n            const osc = ctx.createOscillator(), bG = ctx.createGain(), mG = ctx.createGain(); mG.connect(ctx.destination);\n            let fac = 0.05; if (ty==='sine') fac=0.20; else if (ty==='triangle') fac=0.15; if (f<200&&(ty==='sine'||ty==='triangle')) fac*=2.2;\n            const maxV = fac * (${vl / 100}), envD = Math.max(0.001, Math.min(dur, atk + dec));\n            bG.gain.setValueAtTime(0, now); bG.gain.linearRampToValueAtTime(maxV, now + atk); bG.gain.exponentialRampToValueAtTime(0.001, now + envD);\n            mG.gain.setValueAtTime(1.0, now); mG.gain.exponentialRampToValueAtTime(0.001, now + dur + ${ec > 0 ? (ec * 2.5).toFixed(1) : 0});\n            let out = mG; ${ecC} osc.type = ty; osc.frequency.setValueAtTime(f, now); osc.connect(bG); bG.connect(mG); osc.connect(out); osc.start(now); osc.stop(now + dur); osc.onended=()=>{try{osc.disconnect();bG.disconnect();if(ec>0)out.disconnect();}catch(e){}};\n            if (harm > 0) { const hOsc = ctx.createOscillator(), hG = ctx.createGain(); hG.gain.setValueAtTime(0, now); hG.gain.linearRampToValueAtTime(maxV * harm, now + atk); hG.gain.exponentialRampToValueAtTime(0.001, now + envD); hOsc.type = 'sine'; hOsc.frequency.setValueAtTime(f * 2, now); hOsc.connect(hG); hG.connect(mG); hOsc.connect(out); hOsc.start(now); hOsc.stop(now + dur); hOsc.onended=()=>{try{hOsc.disconnect();hG.disconnect();mG.disconnect();}catch(e){}} }\n        };\n        play(m1, a1, '${ty1}', ${atk1}, ${dec1}, ${harm1}); play(m2, a2, '${ty2}', ${atk2}, ${dec2}, ${harm2}); idx = (idx + 1) % m1.length;\n    }, step * 1000);\n}`;
    }
}

function dlWav() {
    const npm = (state.currentMeter === 4) ? 8 : 6, total = npm * state.currentPhrase;
    const tm = getNum('tempo'), ec = getNum('echo'), rate = 44100, step = 60 / tm / 2, fullD = step * total + (ec > 0 ? ec * 2.5 : 0.5), octx = new OfflineAudioContext(1, rate * fullD, rate);
    const run = (mel: number[], acc: number[], ty: OscillatorType, tNum: number) => {
        for (let i = 0; i < total; i++) {
            let f = mel[i]; if (f <= 0) continue;
            let tied = 0; for (let j = i + 1; j < total; j++) { if (mel[j] === -1) tied++; else break; }
            const dur = step * (1 + tied) * 0.9, t = step * i;
            if (acc[i] === 1) f *= 1.059463; else if (acc[i] === -1) f /= 1.059463;
            playNote(octx, f, ty, getNum('echo'), getNum('vol'), t, dur, tNum);
        }
    };
    run(state.melody1, state.acc1, getOscType('type1'), 1); run(state.melody2, state.acc2, getOscType('type2'), 2);
    octx.startRendering().then(buf => {
        let res = buf.getChannelData(0).subarray(0, Math.floor(rate * (step * total))); const bl = res.length * 2, ab = new ArrayBuffer(44 + bl), v = new DataView(ab);
        const wS = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
        wS(0, 'RIFF'); v.setUint32(4, 36 + bl, true); wS(8, 'WAVE'); wS(12, 'fmt '); v.setUint32(16, 16, true);
        v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
        v.setUint16(32, 2, true); v.setUint16(34, 16, true); wS(36, 'data'); v.setUint32(40, bl, true);
        for (let i = 0; i < res.length; i++) { let s = Math.max(-1, Math.min(1, res[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true); }
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([v], { type: 'audio/wav' })); a.download = `duet_${state.currentMeter}b.wav`; a.click();
    });
}

// ★ 新設：PhraseItem をシーケンサーUIに流し込む統合関数
export function applyPhraseToSequencer(song: PhraseItem, keepCurrentMeter = false) {
    state.currentPreset = song.id;
    state.currentSong = song;

    if (!keepCurrentMeter || !song.scores[state.currentMeter]) {
        state.currentMeter = song.defaultMeter;
    }
    const pattern = song.scores[state.currentMeter] ?? song.scores[4] ?? song.scores[3];
    if (!pattern) return;

    document.getElementById('m-4')?.classList.toggle('active', state.currentMeter === 4);
    document.getElementById('m-3')?.classList.toggle('active', state.currentMeter === 3);

    const npm = (state.currentMeter === 4) ? 8 : 6;
    const maxLen = Math.max(pattern.t1.length, pattern.t2.length);
    const neededPhrases = Math.min(4, Math.max(1, Math.ceil(maxLen / npm)));
    state.currentPhrase = neededPhrases;
    for (let i = 1; i <= 4; i++) {
        document.getElementById('p-' + i)?.classList.toggle('active', i === state.currentPhrase);
    }

    setVal('tempo', song.bpm);
    setVal('inst1', song.inst1);
    setVal('inst2', song.inst2);
    setadsr(1);
    setadsr(2);

    rebuildSequencerUI();
    const total = npm * state.currentPhrase;
    state.melody1 = new Array(total).fill(0);
    state.melody2 = new Array(total).fill(0);
    state.acc1 = new Array(total).fill(0);
    state.acc2 = new Array(total).fill(0);

    for (let t = 1; t <= 2; t++) {
        const tr = pattern[`t${t}` as 't1' | 't2'];
        const accTr = pattern[`a${t}` as 'a1' | 'a2'];
        const tbl = (t === 1) ? scaleTable1 : scaleTable2;
        for (let i = 0; i < total; i++) {
            const sel = document.getElementById(`t${t}-s-${i}`) as HTMLSelectElement | null;
            if (!sel) continue;
            let cls = 0, min = Infinity, val = (i < tr.length) ? tr[i] : 0;
            Object.values(tbl).forEach(v => {
                let d = Math.abs(v - val);
                if (d < min) { min = d; cls = v; }
            });
            sel.value = String(cls);
            if (t === 1) {
                state.melody1[i] = cls;
                if (accTr && i < accTr.length) state.acc1[i] = accTr[i];
            } else {
                state.melody2[i] = cls;
                if (accTr && i < accTr.length) state.acc2[i] = accTr[i];
            }
        }
    }

    refreshAccUI();
    drawWaveIcon(1);
    drawWaveIcon(2);
    if (state.isPlaying) { changeTempo(); } else { up(0); }
}

// ★ 新設：ターミナルで生成した current_preview.json を読み込んで試聴ロード
async function playCurrentPreview() {
    try {
        const response = await fetch('./current_preview.json?t=' + Date.now());
        if (!response.ok) throw new Error('ファイルが見つかりません');
        //const previewSong: PhraseItem = await response.json();
        //applyPhraseToSequencer(previewSong);
        // audio.ts の playCurrentPreview 内
        const rawSong = await response.json();
        // 配列（複数曲）が来ても単体オブジェクトが来ても先頭曲をロード
        const target = Array.isArray(rawSong) ? rawSong[0] : rawSong;
        applyPhraseToSequencer(normalizePhrase(target));

    } catch (e) {
        alert('一時ファイル(current_preview.json)の読み込みに失敗しました。ターミナル側で曲が生成されているか確認してください。');
        console.error(e);
    }
}

function changeMeter(m: number) {
    state.currentMeter = m as 4 | 3;
    document.getElementById('m-4')?.classList.toggle('active', m === 4);
    document.getElementById('m-3')?.classList.toggle('active', m === 3);
    state.stepIndex = 0;
    if (state.currentSong && state.currentSong.scores[state.currentMeter]) {
        applyPhraseToSequencer(state.currentSong, true);
    } else {
        rebuildSequencerUI();
        refreshAccUI();
        if (state.isPlaying) { changeTempo(); } else { up(0); }
    }
}

function changePhrase(p: number) {
    state.currentPhrase = p;
    for (let i = 1; i <= 4; i++) {
        document.getElementById('p-' + i)?.classList.toggle('active', i === p);
    }
    state.stepIndex = 0;
    rebuildSequencerUI();
    refreshAccUI();
    if (state.isPlaying) { changeTempo(); } else { up(0); }
}

// ★ クリップボードやプロンプトからJSONを直接貼り付けて試聴ロード
function loadFromJsonPrompt() {
    const rawText = prompt('AIが出力したJSONデータ（1曲または配列）を貼り付けてください:');
    if (!rawText || !rawText.trim()) return;
    try {
        const parsed = JSON.parse(rawText);
        const target = Array.isArray(parsed) ? parsed[0] : parsed;
        applyPhraseToSequencer(normalizePhrase(target));
    } catch (e) {
        alert('JSONの解析に失敗しました。カッコ { } や [ ] が正しくコピーされているか確認してください。');
        console.error(e);
    }
}

// ★ 新設：現在編集中のシーケンサー状態を PhraseItem 形式のJSONでクリップボードへコピー
function exportPhraseJson() {
    readAllDataFromUI();
    const npm = (state.currentMeter === 4) ? 8 : 6;
    const total = npm * state.currentPhrase;

    const t1 = state.melody1.slice(0, total);
    const t2 = state.melody2.slice(0, total);
    const a1 = state.acc1.slice(0, total);
    const a2 = state.acc2.slice(0, total);

    // 半音（♭/♯）が1つでも使われている場合のみ a1, a2 をJSONに含める（データ軽量化）
    const hasA1 = a1.some(v => v !== 0);
    const hasA2 = a2.some(v => v !== 0);

    const inst1Val = getStr('inst1');
    const inst2Val = getStr('inst2');

    const scoreObj: Record<string, any> = { t1, t2 };
    if (hasA1) scoreObj.a1 = a1;
    if (hasA2) scoreObj.a2 = a2;

    // 元の曲メタデータを引き継ぎつつ、現在の編集値で更新
    const base = state.currentSong;
    const exportedItem = {
        id: base?.id || `custom_${Date.now()}`,
        title: base?.title || '新規フレーズ',
        bpm: getNum('tempo'),
        defaultMeter: state.currentMeter,
        inst1: (inst1Val && inst1Val !== 'custom') ? inst1Val : (base?.inst1 || 'piano'),
        inst2: (inst2Val && inst2Val !== 'custom') ? inst2Val : (base?.inst2 || 'woodbass'),
        tags: base?.tags ? [...base.tags] : ['新規'],
        scores: {
            // 既存の別拍子データがあれば残しつつ、現在編集中の拍子を上書き
            ...(base?.scores || {}),
            [state.currentMeter]: scoreObj
        }
    };

    const jsonStr = JSON.stringify(exportedItem, null, 2);

    // クリップボードへコピーし、確認用に下部のコード欄（cText）にも表示
    navigator.clipboard.writeText(jsonStr).then(() => {
        const cTextEl = document.getElementById('cText');
        if (cTextEl) cTextEl.textContent = jsonStr;
        alert(`📋 「${exportedItem.title}」(${state.currentMeter}拍子 / ${total}ステップ) のJSONをクリップボードにコピーしました！`);
    }).catch(err => {
        console.error('コピー失敗:', err);
        const cTextEl = document.getElementById('cText');
        if (cTextEl) cTextEl.textContent = jsonStr;
        alert('クリップボードへの自動コピーに失敗しました。画面下部のテキスト欄から手動コピーしてください。');
    });
}


Object.assign(window, {
    toggleAcc,
    togglePlay,
    saveData,
    loadData,
    dlWav,
    changeMeter,
    changePhrase,
    changeTempo,
    playCurrentPreview,
    loadFromJsonPrompt,
    exportPhraseJson, // ← 追加！
    up
});

// 初期化：最初の曲を読み込み、検索一覧を描画
applyPhraseToSequencer(phraseDatabase[0]);
filterPhrases();
