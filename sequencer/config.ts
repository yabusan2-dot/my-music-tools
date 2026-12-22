// config.ts
import { phraseDatabase, type PhraseItem } from './phrases';

export const state = {
    isPlaying: false,
    timerId: 0,
    stepIndex: 0,
    currentMeter: 4 as 4 | 3,
    currentPhrase: 1,
    currentPreset: 'hero',
    currentSong: phraseDatabase[0] as PhraseItem,
    melody1: new Array(32).fill(0),
    melody2: new Array(32).fill(0),
    acc1: new Array(32).fill(0),
    acc2: new Array(32).fill(0),
    activeOscillators: [] as OscillatorNode[],
};

export const scaleTable1 = { 
    "ー":-1,"休":0,"シ↑":493.88,"ラ↑":440,"ソ↑":392,"ファ↑":349.23,"ミ↑":329.63,
    "レ↑":293.66,"ド↑":261.63,"シ":246.94,"ラ":220,"ソ":196,
    "ファ":174.61,"ミ":164.81,"レ":146.83,"ド":130.81 
};
export const scaleTable2 = { 
    "ー":-1,"休":0,"ラ":220,"ソ":196,"ファ":174.61,"ミ":164.81,
    "レ":146.83,"ド":130.81,"シ↓":123.47,"ラ↓":110,"ソ↓":98,
    "ファ↓":87.31,"ミ↓":82.41,"レ↓":73.42,"ド↓":65.41 
};

export interface InstrumentParams {
    vol: number;      // 音量 (0〜100)
    attack: number;   // アタック (秒)
    decay: number;    // ディケイ (秒)
    sustain: number;  // サスティン (0〜100)
    release: number;  // リリース (秒)
    harmonic: number; // 倍音ブレンド (0〜100)
    bassBoost: number;// 低音ブースト (0〜100)
    echo: number;     // 推奨エコー値
    waveType: OscillatorType;
}

export const instPresets: Record<string, InstrumentParams> = {
    piano:    { vol: 55, attack: 0.005, decay: 0.45, sustain: 5,  release: 0.25, harmonic: 60, bassBoost: 15, echo: 25, waveType: 'triangle' },
    flute:    { vol: 50, attack: 0.08, decay: 0.10, sustain: 85,  release: 0.08, harmonic: 10, bassBoost: 0,  echo: 25, waveType: 'sine' },
    strings:  { vol: 50, attack: 0.20, decay: 0.00, sustain: 100, release: 0.35, harmonic: 10, bassBoost: 0,  echo: 35, waveType: 'sawtooth' },
    guitar:   { vol: 50, attack: 0.00, decay: 0.40, sustain: 15,  release: 0.15, harmonic: 10, bassBoost: 0,  echo: 20, waveType: 'triangle' }, 
    famicom:  { vol: 50, attack: 0.01, decay: 0.15, sustain: 50,  release: 0.15, harmonic: 10, bassBoost: 0,  echo: 10, waveType: 'square' },
    organ:    { vol: 50, attack: 0.03, decay: 0.05, sustain: 100, release: 0.05, harmonic: 65, bassBoost: 15, echo: 30, waveType: 'sine' },
    musicbox: { vol: 55, attack: 0.00, decay: 0.55, sustain: 5,   release: 0.45, harmonic: 50, bassBoost: 0,  echo: 45, waveType: 'sine' },
    cembalo:  { vol: 50, attack: 0.00, decay: 0.40, sustain: 0,   release: 0.20, harmonic: 35, bassBoost: 0,  echo: 40, waveType: 'sawtooth' },
    brass:    { vol: 50, attack: 0.07, decay: 0.20, sustain: 85,  release: 0.15, harmonic: 25, bassBoost: 25, echo: 40, waveType: 'sawtooth' },
    woodbass: { vol: 60, attack: 0.01, decay: 0.35, sustain: 10,  release: 0.20, harmonic: 30, bassBoost: 80, echo: 10, waveType: 'triangle' },
    synbass:  { vol: 55, attack: 0.01, decay: 0.25, sustain: 45,  release: 0.10, harmonic: 0,  bassBoost: 90, echo: 10, waveType: 'sawtooth' }
};
