// global.d.ts
// 他のJSファイル（app.jsなど）で定義されているグローバル変数の宣言

//declare let currentMeter: number;
//declare let currentPhrase: number;
//declare let melody1: number[];
//declare let melody2: number[];

//declare let activeOscillators : any[];

// 他にも app.js や config.js から使っている変数や関数があれば、ここに追加していく
// 例: declare const SOME_CONFIG: string;
// 例: declare function updateUI(): void;

// global.d.ts
//declare const tPresets: {
//    hero: number;
//    town: number;
//    dark: number;
//    stg: number;
//    battle: number;
//    puzzle: number;
//};

// 「tPresetsのキーどれか1つ」を表す便利な型エイリアスを作っておく
//type PresetName = keyof typeof tPresets;


// global.d.ts
// 修正前: declare let currentMeter: number;
// 修正後:
//declare let currentMeter: 4 | 3;

// global.d.ts
// 修正前: declare let currentPreset: string;
// 修正後:
//declare let currentPreset: PresetName;

