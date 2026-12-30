import {GameText} from "./language";
import {MatchSetup} from "./match_setup";

/** 1台での2人対戦と、BlueをCPUが担当する1人用対戦を表します。 */
export enum GameMode {
	/** RedとBlueの両方を人間が操作する従来モードです。 */
	LocalTwoPlayer = "LocalTwoPlayer",
	/** Redを人間、BlueをCPUが操作するモードです。 */
	VsCpu = "VsCpu"
}

/** CPU探索の候補密度だけを切り替える難易度です。物理精度には影響しません。 */
export enum CpuDifficulty {
	/** 36候補を粗く探索する難易度です。 */
	Easy = "Easy",
	/** 64候補と局所探索を行う推奨難易度です。 */
	Normal = "Normal",
	/** 120候補と細かな局所探索を行う難易度です。 */
	Hard = "Hard"
}

/** タイトルで選び、Rematch後も維持する対戦設定です。 */
export class GameSessionConfig {
	/** 次の試合で両チームが使う惑星と共有ステージです。 */
	setup: MatchSetup = new MatchSetup();
	/** 現在選択中の対戦モードです。 */
	gameMode: GameMode;
	/** Vs CPUで使用する候補探索難易度です。 */
	cpuDifficulty: CpuDifficulty;

	/** 初期推奨値をVs CPU / Normalとして設定を生成します。 */
	constructor(gameMode: GameMode = GameMode.VsCpu, cpuDifficulty: CpuDifficulty = CpuDifficulty.Normal) {
		this.gameMode = gameMode;
		this.cpuDifficulty = cpuDifficulty;
	}

	/** Mode Selectionで選ばれた値を、同じ設定インスタンスへ反映します。 */
	update(gameMode: GameMode, cpuDifficulty: CpuDifficulty): void {
		this.gameMode = gameMode;
		this.cpuDifficulty = cpuDifficulty;
	}
}

/** メニューとHUDに同じ難易度を表示します。 */
export function formatCpuDifficulty(difficulty: CpuDifficulty, copy: GameText = new GameText()): string {
	if (!copy.ja) return difficulty.toUpperCase();
	if (difficulty === CpuDifficulty.Easy) return "かんたん";
	return difficulty === CpuDifficulty.Hard ? "むずかしい" : "ふつう";
}
