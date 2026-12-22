let maxSteps = 16; 
let isPlaying = false;
let currentStep = 0;

let trackIds = ['kick', 'snare', 'clhat', 'ophat', 'crash', 'mtom']; 
const trackLabels = { kick: '🥁Kick', snare: '💥 Snare', clhat: '✨ Clhat', ophat: '✨ Ophat', crash: '✨ crash', mtom: '✨ Tom'};

const buffers = new Map();
const trackVolumes = new Map();

let mixBus = null;
let recorder = null;
let distortion = null;
let reverb = null;

// 💡 再生ループオブジェクトをグローバルで保持する
let playerLoop = null;

function initAudio() {
    if (!mixBus) {
        // (中略：既存の mixBus, recorder, distortion, reverb 等の初期化)
        mixBus = new Tone.Volume(0);
        recorder = new Tone.Recorder();
        
        distortion = new Tone.Distortion(0.5); distortion.wet.value = 0;
        reverb = new Tone.Reverb(2.5); reverb.wet.value = 0;

        trackIds.forEach(id => { initTrackVolume(id); });
        mixBus.connect(recorder);
        mixBus.chain(distortion, reverb, Tone.Destination);
        // ====================================================
        // 💡 【本質的な改善】Tone.Loop をここでハンダ付けして初期化する
        // ====================================================
        playerLoop = new Tone.Loop((time) => {
            // 現在の再生ステップ位置（currentStep）の進行と発音処理（中身はこれまでのままでOKです）
            document.querySelectorAll('.step').forEach(el => el.classList.remove('current'));
            // 💡 playerLoop 内の、発音ループ処理を本質的な形へ修正！
            trackIds.forEach(type => {
                const steps = document.querySelectorAll(`.step[data-type="${type}"]`);
                if (steps[currentStep]) steps[currentStep].classList.add('current');
                if (steps[currentStep] && buffers.has(type)) {
        
                    // マスに設定されている強弱ステート（1:強 / 2:弱 / 0:休）を取得
                    const stepState = parseInt(steps[currentStep].dataset.value || "0");
                    const isStrong = steps[currentStep].classList.contains('active-strong') || steps[currentStep].classList.contains('active');
                    //const isWeak = steps[currentStep].classList.contains('active-weak') || stepState === 2;
                    const isWeak = steps[currentStep].classList.contains('active-weak');
                    if (isStrong || isWeak) {
                        initAudio();
                        // 1. プレイヤーを生成して各トラックのボリュームノードへ接続
                        const player = new Tone.Player(buffers.get(type)).connect(trackVolumes.get(type));
            
                        if (document.getElementById('fxSelect').value === 'crush') { 
                        player.playbackRate = 0.5; 
                        }
                        // ====================================================
                        // 💡 【本質的な改善】引数ではなく、Player自身のvolume（デシベル）を書き換える！
                        // ====================================================
                        if (isWeak) {
                            // 弱拍（2）の時は、音量をガクッと下げる（例: -12デシベル、またはお好みの音量感に調整）
                            player.volume.value = -12; 
                            } else {
                            // 強拍（1）の時は、標準の0デシベル（減衰なし）
                            player.volume.value = 0; 
                        }
                        // ⭕️ 正しい仕様：引数は「time」のみ（または3つまで）で安全に発音！
                        player.start(time);
                    }
                }
            });

            currentStep = (currentStep + 1) % maxSteps;
            
        }, "16n"); // 👈 初期状態の歩幅は16分音符
        
        playerLoop.start(0); // Transportが動き出した時に連動してループが回るように予約
    }
}

function sliderValueToDb(value) {
    const val = parseFloat(value);
    if (val === 0) return -Infinity;
    return (val - 50) * (val < 50 ? 0.8 : 0.24);
}

function initTrackVolume(id) {
    if (trackVolumes.has(id)) return;
    const slider = document.getElementById(`vol-${id}`);
    const initialSliderVal = slider ? slider.value : 50;
    if (mixBus) {
        const volNode = new Tone.Volume(sliderValueToDb(initialSliderVal)).connect(mixBus);
        trackVolumes.set(id, volNode);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const promises = trackIds.map(id => {
        return new Promise((resolve) => {
            createTrackDOM(id, trackLabels[id]);
            resolve();
        });
    });
    
    Promise.all(promises).then(() => {
        loadDefaultWav('kick', 'kick.wav');
        loadDefaultWav('snare', 'snare.wav');
        loadDefaultWav('clhat', 'cl-hat.wav');
        loadDefaultWav('ophat', 'op-hat.wav');
        loadDefaultWav('crash', 'crash.wav');
        loadDefaultWav('mtom', 'M-tom.wav');
    });
});

function loadDefaultWav(type, fileName) {
    const zone = document.getElementById(`drop-${type}`);
    if (!zone) return; 
    
    zone.textContent = "自動読み込み中...";
    fetch(fileName)
        .then(response => { if (!response.ok) throw new Error(); return response.arrayBuffer(); })
        .then(arrayBuffer => Tone.getContext().decodeAudioData(arrayBuffer))
        .then(buffer => { 
            buffers.set(type, buffer);
            zone.textContent = fileName + " (既定)"; 
            zone.classList.add('loaded'); 
        })
        .catch(err => { zone.innerHTML = `${trackLabels[type]}<br>を選択`; });
}

function changeTimeSignature(sv) {

// 💡 拍子が変わったら、まずは安全にTransportを停止して状態をリセット！
    if (isPlaying) {
        Tone.Transport.stop();
        isPlaying = false;
        document.querySelectorAll('.step').forEach(el => el.classList.remove('current'));
    }

    const ts = document.getElementById('timeSigSelect').value;
    const is = document.getElementById('inputSelect').value;
    
// ====================================================
    // 💡 【本質的な改善】ループの interval（歩幅）を直接指定してガチャンと切り替える！
    // ====================================================
    //if (playerLoop) {
        // 3連符モード（-tri）なら "12t"、通常モードなら "16n" へ、ループオブジェクト自体の時間を直接上書き！
    //    playerLoop.interval = ts.includes('-tri') ? "8t" : "16n";
    //}

    // 💡 1小節あたりの基本ステップ数を割り出す
    let stepsPerBar = 16;
    if (ts === '4')     stepsPerBar = 16;
    if (ts === '3')     stepsPerBar = 12;
    if (ts === '4-tri') stepsPerBar = 12;
    if (ts === '3-tri') stepsPerBar = 9;

    // 💡 【新設】すべてのトラックのステップコンテナに対して、区切り色のクラスをリアクティブに付け替える！
    const isTriple = ts.includes('-tri');
    document.querySelectorAll('.step-container').forEach(container => {
        container.classList.toggle('mode-triple', isTriple);
        container.classList.toggle('mode-even', !isTriple);
    });

    // 全体の最大ステップ数を一発決定！
    maxSteps = stepsPerBar * is;

    if (is === '1') {
    document.getElementById('loopSelect2').style.visibility="hidden";
    document.getElementById('loopSelect2').value="clear";
    document.getElementById('loopSelect3').style.visibility="hidden";
    document.getElementById('loopSelect3').value="clear";
    document.getElementById('loopSelect4').style.visibility="hidden";
    document.getElementById('loopSelect4').value="clear";
    }else if (is === '2') {
    document.getElementById('loopSelect2').style.visibility="visible";
    document.getElementById('loopSelect3').style.visibility="hidden";
    document.getElementById('loopSelect3').value="clear";
    document.getElementById('loopSelect4').style.visibility="hidden";
    document.getElementById('loopSelect4').value="clear";
    }else if (is === '3') {
    document.getElementById('loopSelect2').style.visibility="visible";
    document.getElementById('loopSelect3').style.visibility="visible";
    document.getElementById('loopSelect4').style.visibility="hidden";
    document.getElementById('loopSelect4').value="clear";
    }else if (is === '4') {
    document.getElementById('loopSelect2').style.visibility="visible";
    document.getElementById('loopSelect3').style.visibility="visible";
    document.getElementById('loopSelect4').style.visibility="visible";
    }
    
    // 画面上の全64マスに対して、今回の最大ステップ数を超えた分をマスク（disabled）する
    document.querySelectorAll('.step').forEach(step => {
        step.classList.remove('disabled');
        const idx = parseInt(step.dataset.index); // データセット参照で安全に同期
        if (idx >= maxSteps) {
            step.classList.remove('active-strong');
            step.classList.remove('active-weak');
            step.classList.add('disabled');
        }
    });

    if (sv === 1) {
    document.getElementById('loopSelect1').value="clear";
    document.getElementById('loopSelect2').value="clear";
    document.getElementById('loopSelect3').value="clear";
    document.getElementById('loopSelect4').value="clear";

    document.querySelectorAll('.step').forEach(el => {
        if (!el.classList.contains('disabled')) {
            if (el.classList.contains('active-strong'))el.classList.remove('active-strong');
            if (el.classList.contains('active-weak'))el.classList.remove('active-weak');
            //el.classList.add('disabled');
        }
    });

    }
    currentStep = 0;
}

function addNewTrackPrompt() {
    const name = prompt("追加したい音源や楽器の名前を入力してください:", "Percussion");
    if (name === null || name.trim() === "") return;
    const id = "track_" + Date.now();
    trackIds.push(id);
    trackLabels[id] = "🎵 " + name;
    
    createTrackDOM(id, trackLabels[id]);
    if (mixBus) { initTrackVolume(id); }
}

function createTrackDOM(id, labelText) {
    const container = document.getElementById('tracks-container');
    const row = document.createElement('div');
    row.classList.add('row');
    row.id = `${id}-row`;
    
    row.innerHTML = `
        <div class="track-control">
            <div class="drop-zone" id="drop-${id}">${labelText}<br>を選択</div>
            <div>🔊 <input type="range" class="vol-slider" id="vol-${id}" min="0" max="100" value="50"></div>
        </div>
        <input type="file" id="file-${id}" class="hidden-file-input" accept="audio/*">
        <div class="step-container"></div>
    `;
    container.appendChild(row);
    
    const stepContainer = row.querySelector('.step-container');

    // 💡 【新設】新しく作られたコンテナに対しても、現在の拍子（-triが含まれるか）を見て初期クラスをハンダ付け！
    const ts = document.getElementById('timeSigSelect').value;
    stepContainer.classList.add(ts.includes('-tri') ? 'mode-triple' : 'mode-even');

    for (let i = 0; i < 64; i++) {
        const btn = document.createElement('div');
        btn.classList.add('step');
        btn.dataset.type = id;
        btn.dataset.index = i;

// 💡 変更後：0(休) ➔ 1(強) ➔ 2(弱) ➔ 0(休) の3状態をトグルさせる
        btn.addEventListener('click', () => {
            if (btn.classList.contains('active-strong')) {
                // 【状態1:強】の時にクリックされたら ➔ 【状態2:弱】へシフト
                btn.classList.remove('active-strong');
                btn.classList.add('active-weak');
                btn.dataset.value = "2"; // 内部データに強弱フラグ「2」をラッチ
            } else if (btn.classList.contains('active-weak')) {
                // 【状態2:弱】の時にクリックされたら ➔ 【状態0:休符】へリセット
                btn.classList.remove('active-weak');
                btn.dataset.value = "0";
            } else {
                // 【状態0:休符】の時にクリックされたら ➔ 【状態1:強】へシフト
                btn.classList.add('active-strong');
                btn.dataset.value = "1";
            }
        });

        stepContainer.appendChild(btn);
    }
    
    if (maxSteps === 48) {
        stepContainer.querySelectorAll('.step').forEach(step => {
            if (parseInt(step.dataset.index) >= 12) step.classList.add('disabled');
        });
    }

    row.querySelector('.vol-slider').addEventListener('input', (e) => {
        initAudio();
        if (trackVolumes.has(id)) { 
            trackVolumes.get(id).volume.value = sliderValueToDb(e.target.value); 
        }
    });
    setupTrack(id);
        changeTimeSignature(0);
}

// 【変更】保存ボタンを押した時のデフォルト名に、3beat / 4beat を自動で差し込む指示
// 💾 パターンデータを「1と0の配列」にしてJSON保存する
function savePatternData() {
    const ts = document.getElementById('timeSigSelect').value; // "4", "3", "4-tri", "3-tri"
    const is = document.getElementById('inputSelect').value;   // 小節数
    
    // ファイル名のsuffix（末尾）を現在のモードに応じて美しく自動生成
    let beatSuffix = `${ts}beat-x${is}`;
    let fileName = prompt("保存するパターンデータ(.json)の名前を入力してください:", `rhythm-data1_${beatSuffix}`);
    if (fileName === null) return;
    if (fileName.trim() === "") fileName = `my-rhythm-pattern_${beatSuffix}`;
    
    const patternData = {
        bpm: document.getElementById('bpmInput').value,
        timeSig: ts,
        inputSel: is,
        fx: document.getElementById('fxSelect').value,
        trackIds: trackIds, 
        trackLabels: trackLabels, 
        volumes: {}, 
        steps: {}
    };

    trackIds.forEach(id => {
        patternData.volumes[id] = document.getElementById(`vol-${id}`).value;
        patternData.steps[id] = [];
        
        // 💡 全ステップをループ処理し、active-strongなら「1」、無音なら「0」を配列にプッシュ！
        document.querySelectorAll(`.step[data-type="${id}"]`).forEach(step => {
            patternData.steps[id].push(step.classList.contains('active-strong') ? 1 : step.classList.contains('active-weak') ? 2 : 0);
        });
    });

    // 💡 一時的に文字列化した配列を、前後のダブルクォーテーションごと綺麗に生配列へ復元する
    const jsonString = JSON.stringify(patternData, (k, v) => (Array.isArray(v)) ? `__ARR__${JSON.stringify(v)}__ARR__` : v, 2)
                       .replace(/"__ARR__\[(.*?)\]__ARR__"/g, (match, p1) => `[${p1.replace(/\\/g, '')}]`);


    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.download = `${fileName}.json`; 
    anchor.href = url; 
    anchor.click();
}

// 📤 「1と0の配列」で書かれたJSONパターンデータを安全に完全ロードする
function loadPatternData(event) {
    const file = event.target.files.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const patternData = JSON.parse(e.target.result);
            
            if (patternData.trackIds) {
                document.getElementById('tracks-container').innerHTML = "";
                trackIds = patternData.trackIds;
                Object.assign(trackLabels, patternData.trackLabels);
                trackIds.forEach(id => { createTrackDOM(id, trackLabels[id]); });
            }
            
            initAudio();
            
            if (patternData.timeSig) {
                document.getElementById('timeSigSelect').value = patternData.timeSig;
                changeTimeSignature(0); // 3連符などのUIマスク・区切り色を自動で再計算
            }
            
            if (patternData.inputSel) {
                document.getElementById('inputSelect').value = patternData.inputSel;
                changeTimeSignature(0); // 3連符などのUIマスク・区切り色を自動で再計算
            }

            if (patternData.bpm) { 
                document.getElementById('bpmInput').value = patternData.bpm; 
                Tone.Transport.bpm.value = patternData.bpm; 
            }
            
            if (patternData.fx) { 
                document.getElementById('fxSelect').value = patternData.fx; 
                applyFxChange(patternData.fx); 
            }
            
            trackIds.forEach(id => {
                if (patternData.volumes && patternData.volumes[id]) {
                    document.getElementById(`vol-${id}`).value = patternData.volumes[id];
                    if(trackVolumes.has(id)) trackVolumes.get(id).volume.value = sliderValueToDb(patternData.volumes[id]);
                }
                
                // 💡 ロードしたステップ配列（1か0か）を読み解き、画面に再マッピング
                if (patternData.steps && patternData.steps[id]) {
                    const steps = document.querySelectorAll(`.step[data-type="${id}"]`);
                    steps.forEach((step, index) => {
                        const val = patternData.steps[id][index];
                        // 💡 「1」であればactive-strongクラスを付与、「0」であれば除去
                        if (val === 1) {
                            step.classList.add('active-strong');
                        } else if (val === 2){
                            step.classList.add('active-weak');
                        } else {
                            step.classList.add('disable');
                        }
                    });
                }
            });
            alert('1/0ビットマップ形式のパターンを完全ロードしました！');
        } catch (err) { 
            alert('ファイルの読み込みに失敗しました。'); 
            console.error(err);
        }
    };
    reader.readAsText(file);
    event.target.value = "";
}

function setupTrack(type) {
    const zone = document.getElementById(`drop-${type}`);
    const fileInput = document.getElementById(`file-${type}`);
    zone.addEventListener('click', () => { fileInput.click(); });
    fileInput.addEventListener('change', (e) => { if (e.target.files && e.target.files.length > 0) { loadAudioFile(e.target.files.item(0), zone, type); } });
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('hover'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('hover'));
    zone.addEventListener('drop', (e) => {
        e.preventDefault(); zone.classList.remove('hover');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) { loadAudioFile(e.dataTransfer.files.item(0), zone, type); }
    });
}

function loadAudioFile(file, zone, type) {
    const reader = new FileReader();
    reader.onload = async (event) => {
        try {
            const buffer = await Tone.getContext().decodeAudioData(event.target.result);
            buffers.set(type, buffer); 
            zone.textContent = file.name; 
            zone.classList.add('loaded');
        } catch (err) { alert('音声ファイルの読み込みに失敗しました。'); }
    };
    reader.readAsArrayBuffer(file);
}

document.getElementById('playBtn').addEventListener('click', async () => {
    await Tone.start(); initAudio();
    if (isPlaying) { Tone.Transport.stop(); isPlaying = false; } 
    else {
        const ts = document.getElementById('timeSigSelect').value;
        playerLoop.interval = ts.includes('-tri') ? "8t" : "16n";
        Tone.Transport.start(); 
        isPlaying = true; 
    }
});

document.getElementById('bpmInput').addEventListener('input', (e) => { Tone.Transport.bpm.value = e.target.value; });
document.getElementById('fxSelect').addEventListener('change', (e) => { initAudio(); applyFxChange(e.target.value); });
function applyFxChange(fxType) {
    if(!distortion || !reverb) return; distortion.wet.value = 0; reverb.wet.value = 0;
    if (fxType === 'dist') distortion.wet.value = 1; else if (fxType === 'reverb') reverb.wet.value = 1;
}

// 【変更】WAV書き出し時、ファイル名に 3beat / 4beat と末尾のx1、x2が綺麗に並ぶよう拡張
document.getElementById('recBtn').addEventListener('click', async () => {
    const bpm = parseFloat(document.getElementById('bpmInput').value);
    const fxType = document.getElementById('fxSelect').value;
    const loopCount = parseInt(document.getElementById('timeSigSelect').value);
    const barcount = parseInt(document.getElementById('inputSelect').value);

    const beatSuffix = (loopCount === 3) ? "3beat" : "4beat";
    
    const oneLoopDuration = (60 / bpm) * loopCount; 
    const totalDuration = oneLoopDuration * barcount; 
    
    const recBtn = document.getElementById('recBtn');
    recBtn.textContent = `${barcount}小節分出力中...`;
    recBtn.classList.add('recording');

    Tone.Offline(async (context) => {
        const offlineMixBus = new Tone.Volume(0);
        const offlineDist = new Tone.Distortion(0.5); offlineDist.wet.value = (fxType === 'dist' ? 1 : 0);
        const offlineReverb = new Tone.Reverb(2.5); offlineReverb.wet.value = (fxType === 'reverb' ? 1 : 0);
        
        offlineMixBus.chain(offlineDist, offlineReverb, context.destination);
        await offlineReverb.ready;

        const offlineTrackVols = {};
        trackIds.forEach(id => {
            const sliderVal = document.getElementById(`vol-${id}`).value;
            offlineTrackVols[id] = new Tone.Volume(sliderValueToDb(sliderVal)).connect(offlineMixBus);
        });

        let stepTime = (60 / bpm) / 4;
        const ts = document.getElementById('timeSigSelect').value;
        if (ts.includes('-tri')) stepTime = (60 / bpm) / 3;

        trackIds.forEach(type => {
            const steps = document.querySelectorAll(`.step[data-type="${type}"]`);
            steps.forEach((step, index) => {
                if (index < maxSteps && step.classList.contains('active-strong') && buffers.has(type)) {
                    const player = new Tone.Player(buffers.get(type)).connect(offlineTrackVols[type]);
                    
                    if (fxType === 'crush') { player.playbackRate = 0.5; }
                    const isStrong = steps[currentStep].classList.contains('active-strong');
                    const isWeak = steps[currentStep].classList.contains('active-weak');
                        if (isWeak) {
                            // 弱拍（2）の時は、音量をガクッと下げる（例: -12デシベル、またはお好みの音量感に調整）
                            player.volume.value = -12; 
                            } else {
                            // 強拍（1）の時は、標準の0デシベル（減衰なし）
                            player.volume.value = 0; 
                        }

                     player.start(index * stepTime);
                }
            });
        });

    }, totalDuration).then(async (buffer) => {
        const wavBlob = bufferToWav(buffer.get());
        
        // 【重要】ポップアップを開いた時点で、最初から「rhythm-loop_3beat-x2」のような名前が入力されています
        let wavName = prompt("書き出すWAVファイルの名前を入力してください:", `rhythm-loop_${beatSuffix}-x${barcount}`);
        if (wavName !== null) {
            if (wavName.trim() === "") wavName = `game-rhythm-loop_${beatSuffix}`;
            const url = URL.createObjectURL(wavBlob);
            const anchor = document.createElement("a");
            anchor.download = `${wavName}.wav`; anchor.href = url; anchor.click();
        }
        recBtn.textContent = "WAVファイル出力";
        recBtn.classList.remove('recording');
    });
});

function bufferToWav(audioBuffer) {
    const numOfChan = audioBuffer.numberOfChannels; const sampleRate = audioBuffer.sampleRate;
    const format = 1; const bitDepth = 16;
    let result;
    if (numOfChan === 2) { result = interleave(audioBuffer.getChannelData(0), audioBuffer.getChannelData(1)); } 
    else { result = audioBuffer.getChannelData(0); }
    const buffer = new ArrayBuffer(44 + result.length * 2); const view = new DataView(buffer);
    writeString(view, 0, 'RIFF'); view.setUint32(4, 36 + result.length * 2, true); writeString(view, 8, 'WAVE'); writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, format, true); view.setUint16(22, numOfChan, true); view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numOfChan * (bitDepth / 8), true); view.setUint16(32, numOfChan * (bitDepth / 8), true); view.setUint16(34, bitDepth, true);
    writeString(view, 36, 'data'); view.setUint32(40, result.length * 2, true);
    let lng = result.length; let index = 44;
    for (let i = 0; i < lng; i++) {
        let s = Math.max(-1, Math.min(1, result[i])); view.setInt16(index, s < 0 ? s * 0x8000 : s * 0x7FFF, true); index += 2;
    }
    return new Blob([view], { type: 'audio/wav' });
}
function interleave(inputL, inputR) {
    const length = inputL.length + inputR.length; const result = new Float32Array(length);
    let index = 0; let inputIndex = 0;
    while (index < length) { result[index++] = inputL[inputIndex]; result[index++] = inputR[inputIndex]; inputIndex++; }
    return result;
}
function writeString(view, offset, string) { for (let i = 0; i < string.length; i++) { view.setUint8(offset + i, string.charCodeAt(i)); } }
