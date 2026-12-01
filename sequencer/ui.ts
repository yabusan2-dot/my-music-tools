import { scaleTable1, scaleTable2, state, instPresets/* など */ } from './config';
// ui.ts
import { up, getOscType, setVal } from './audio';

function copyC() {
    const inputBox = document.getElementById('cText') as HTMLInputElement | null;
    if(inputBox){
        navigator.clipboard.writeText(
        inputBox.textContent
        );
    } 
}

export function drawWaveIcon(t : 1 | 2) {
    const v = getOscType('type'+t); 
    let p = "";
    if (v==='sine') p="M 5,13 Q 15,2 25,13 T 45,13"; 
    else if (v==='square') p="M 5,21 L 5,5 L 25,5 L 25,21 L 45,21"; 
    else if (v==='sawtooth') p="M 5,21 L 25,5 L 25,21 L 45,5"; 
    else if (v==='triangle') p="M 5,21 L 15,5 L 35,21 L 45,5";
    const inh = document.getElementById('wavePreview'+t);
    if(inh){
        inh.innerHTML =
        `<svg width="50" height="26"><path d="${p}" class="wave-svg${t}"/></svg>`;
    }
}

export function rebuildSequencerUI() {
    const npm = (state.currentMeter === 4) ? 8 : 6;
    const total = npm * state.currentPhrase;
    
    for (let t = 1; t <= 2; t++) {
        const box = document.getElementById(`t${t}-main-box`); 
        if(box){
            box.innerHTML = ''; 
            box.style.gridTemplateColumns = `repeat(${npm}, 1fr)`;
        
            const tbl = (t === 1) ? scaleTable1 : scaleTable2;
        
            for (let i = 0; i < total; i++) {
                const d = document.createElement('div'); 
                d.className = 'note-box'; 
                d.id = `t${t}-box-${i}`;
            
                // 🔴 改善：セレクトボックスの左右に半音切り替え用の ♭ と ♯ ボタンをサンドイッチ配置
                d.innerHTML = `<span class="note-num">${i+1}</span>` +
                              `<div class="acc-group">` +
                              `<button class="acc-btn" id="t${t}-flat-${i}" onclick="toggleAcc(${t},${i},-1)">♭</button>` +
                              `<select id="t${t}-s-${i}" class="${t===1?'t1-sel':'t2-sel'}"></select>` +
                              `<button class="acc-btn" id="t${t}-sharp-${i}" onclick="toggleAcc(${t},${i},1)">♯</button>` +
                              `</div>`;
                box.appendChild(d); 
            
                const sel = document.getElementById(`t${t}-s-${i}`);
                if(sel){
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

// 2. 楽器プリセットが選ばれた時の処理
function setadsr(trackNum : 1 | 2 ) {
    const instSelect = document.getElementById('inst' + trackNum) as HTMLSelectElement | null;
    if (!instSelect) return;

    const selectedPreset = instSelect.value; // ここは 'flute' などの楽器名（string）
    const params = instPresets[selectedPreset]; // ここで InstrumentParams が取り出せる！
    //const selectedPreset : InstrumentParams["waveType"] = instSelect.value;
    if(!params) return;
    // 「カスタム（手動）」が選ばれている場合は何もしない
    if (selectedPreset === 'custom') return;
    
    //const preset= instrumentPresets[selectedPreset];
    //if (!preset) return;
    
    // UIのスライダーの値をプリセット値に書き換える
    setVal('vol' + trackNum, params.vol);
    setVal('atk' + trackNum, params.attack);
    setVal('dec' + trackNum, params.decay);
    setVal('sas' + trackNum, params.sustain);
    setVal('res' + trackNum, params.release);
    setVal('harm' + trackNum, params.harmonic);
    setVal('low' + trackNum, params.bassBoost);
    setVal('echo' + trackNum, params.echo);

    // 波形選択（type）も楽器に合わせて自動で最適なものに変更する
    const typeSelect = document.getElementById('type' + trackNum) as HTMLInputElement | HTMLSelectElement | null;
    if (typeSelect) {
        typeSelect.value = params.waveType;
        if (typeof drawWaveIcon === 'function') drawWaveIcon(trackNum);
    }
}


// HTMLの onclick="..." から呼ばれる関数をグローバルに公開する
Object.assign(window, {
    drawWaveIcon,
    copyC,
    setadsr
});
