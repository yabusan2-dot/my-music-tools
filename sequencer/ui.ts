// ui.ts
import { scaleTable1, scaleTable2, state, instPresets } from './config';
import { phraseDatabase } from './phrases';
import { up, getOscType, setVal, applyPhraseToSequencer } from './audio';

function copyC() {
    const inputBox = document.getElementById('cText') as HTMLPreElement | null;
    if (inputBox && inputBox.textContent) {
        navigator.clipboard.writeText(inputBox.textContent);
    }
}

export function drawWaveIcon(t: 1 | 2) {
    const v = getOscType('type' + t);
    let p = "";
    if (v === 'sine') p = "M 5,13 Q 15,2 25,13 T 45,13";
    else if (v === 'square') p = "M 5,21 L 5,5 L 25,5 L 25,21 L 45,21";
    else if (v === 'sawtooth') p = "M 5,21 L 25,5 L 25,21 L 45,5";
    else if (v === 'triangle') p = "M 5,21 L 15,5 L 35,21 L 45,5";
    const inh = document.getElementById('wavePreview' + t);
    if (inh) {
        inh.innerHTML = `<svg width="50" height="26"><path d="${p}" class="wave-svg${t}"/></svg>`;
    }
}

export function rebuildSequencerUI() {
    const npm = (state.currentMeter === 4) ? 8 : 6;
    const total = npm * state.currentPhrase;

    for (let t = 1; t <= 2; t++) {
        const box = document.getElementById(`t${t}-main-box`);
        if (box) {
            box.innerHTML = '';
            box.style.gridTemplateColumns = `repeat(${npm}, 1fr)`;

            const tbl = (t === 1) ? scaleTable1 : scaleTable2;

            for (let i = 0; i < total; i++) {
                const d = document.createElement('div');
                d.className = 'note-box';
                d.id = `t${t}-box-${i}`;

                d.innerHTML = `<span class="note-num">${i + 1}</span>` +
                    `<div class="acc-group">` +
                    `<button class="acc-btn" id="t${t}-flat-${i}" onclick="toggleAcc(${t},${i},-1)">♭</button>` +
                    `<select id="t${t}-s-${i}" class="${t === 1 ? 't1-sel' : 't2-sel'}"></select>` +
                    `<button class="acc-btn" id="t${t}-sharp-${i}" onclick="toggleAcc(${t},${i},1)">♯</button>` +
                    `</div>`;
                box.appendChild(d);

                const sel = document.getElementById(`t${t}-s-${i}`);
                if (sel) {
                    sel.addEventListener('change', () => up(0));
                    Object.entries(tbl).forEach(([n, freq]) => {
                        const o = document.createElement('option');
                        o.value = String(freq);
                        o.textContent = n;
                        sel.appendChild(o);
                    });
                }
            }
        }
    }
}

// 楽器プリセットが選ばれた時の処理（audio.tsからも呼べるようexport）
export function setadsr(trackNum: 1 | 2) {
    const instSelect = document.getElementById('inst' + trackNum) as HTMLSelectElement | null;
    if (!instSelect) return;

    const selectedPreset = instSelect.value;
    if (selectedPreset === 'custom') return;

    const params = instPresets[selectedPreset];
    if (!params) return;

    setVal('vol' + trackNum, params.vol);
    setVal('atk' + trackNum, params.attack);
    setVal('dec' + trackNum, params.decay);
    setVal('sas' + trackNum, params.sustain);
    setVal('res' + trackNum, params.release);
    setVal('harm' + trackNum, params.harmonic);
    setVal('low' + trackNum, params.bassBoost);
    setVal('echo' + trackNum, params.echo);

    const typeSelect = document.getElementById('type' + trackNum) as HTMLSelectElement | null;
    if (typeSelect) {
        typeSelect.value = params.waveType;
        drawWaveIcon(trackNum);
    }
}

export function filterPhrases() {
    const keyword = ((document.getElementById('search-keyword') as HTMLInputElement | null)?.value || '').trim().toLowerCase();
    const category = (document.getElementById('search-category') as HTMLSelectElement | null)?.value || '';

    const matched = phraseDatabase.filter(item => {
        // カテゴリ絞り込み
        if (category === '__NOTE__') {
            if (!item.note) return false;
        } else if (category) {
            if (!item.tags.includes(category)) return false;
        }

        // フリーワード検索（曲名・タグ・メモ・楽器名を横断検索）
        if (keyword) {
            const haystack = [item.title, ...item.tags, item.note || '', item.inst1, item.inst2].join(' ').toLowerCase();
            if (!haystack.includes(keyword)) return false;
        }
        return true;
    });

    const resultDiv = document.getElementById('search-results');
    if (!resultDiv) return;
    resultDiv.innerHTML = '';

    if (matched.length === 0) {
        resultDiv.innerHTML = '<div style="grid-column: 1 / -1; color:#ff7675; font-size:0.78rem; padding:4px;">一致するフレーズがありません</div>';
        return;
    }

    matched.forEach(song => {
        const btn = document.createElement('button');
        btn.className = 'preset';
        if (state.currentPreset === song.id) {
            btn.style.background = '#00bcd4';
            btn.style.color = '#1e1e24';
        }
        const memoBadge = song.note ? '📝 ' : '';
        btn.textContent = `${memoBadge}${song.title}`;
        btn.title = `タグ: ${song.tags.join(', ')}\n楽器: ${song.inst1} / ${song.inst2}${song.note ? '\nメモ: ' + song.note : ''}`;
        btn.onclick = () => {
            applyPhraseToSequencer(song);
            filterPhrases();
        };
        resultDiv.appendChild(btn);
    });
}


// HTMLの onclick="..." から呼ばれる関数をグローバルに公開する
Object.assign(window, {
    drawWaveIcon,
    copyC,
    setadsr,
    filterPhrases
});
