import {CollisionEvent, CollisionEventKind} from "./collision";
import {GameMode} from "./game_session";
import {MatchResult} from "./match_controller";

/** 描画だけを切り替え、物理・予測計算・得点状態を変更しない表示設定です。 */
export class TrajectoryVisibility {
	/** 予測線を描く場合はtrueです。 */
	predictionVisible: boolean = true;
	/** 実軌跡を描く場合はtrueです。 */
	trailsVisible: boolean = true;

	/** 予測線表示を反転します。 */
	togglePrediction(): void {
		this.predictionVisible = !this.predictionVisible;
	}

	/** 実軌跡表示を反転します。 */
	toggleTrails(): void {
		this.trailsVisible = !this.trailsVisible;
	}
}

/** 重力で接触し続ける同じペアの反発を、音・光に限って一度の衝突として扱います。 */
export class CollisionCueFilter {
	/** 30fpsで0.5秒。演出の長さと、別の衝突として扱う無接触時間を揃えます。 */
	static readonly DurationFrames: number = 15;
	/** 最後の接触からの経過を数えるための現在フレームです。 */
	private frame: number = 0;
	/** ペアごとの直近の接触フレーム。物理側の通知列や軌跡には手を加えません。 */
	private recent: Array<[CollisionEvent, number]> = [];

	/** 接触のないフレームも進め、別の相手や太陽への吸収は独立して通知します。 */
	takeFrame(events: CollisionEvent[]): CollisionEvent[] {
		++this.frame;
		if (this.recent.length) {
			this.recent = this.recent.filter(([, last]) => this.frame - last < CollisionCueFilter.DurationFrames);
		}
		if (!events.length) return events;
		return events.filter((event): boolean => {
			if (event.kind === CollisionEventKind.StoneCentralBody) return true;
			for (const pair of this.recent) {
				const prior = pair[0];
				if ((prior.firstBody === event.firstBody && prior.secondBody === event.secondBody)
					|| (prior.firstBody === event.secondBody && prior.secondBody === event.firstBody)) {
					pair[1] = this.frame;
					return false;
				}
			}
			this.recent.push([event, this.frame]);
			return true;
		});
	}
}

/** 実ゲーム衝突だけから生成し、Predictionに音や演出副作用を持たせない通知です。 */
export class CollisionPresentationEvent {
	/** 画面へ短時間表示する英語文言です。 */
	readonly text: string;
	/** 既存SEを一度再生する対象ならtrueです。 */
	readonly shouldPlaySound: boolean;
	/** 吸収をStone反発より強く描く場合はtrueです。 */
	readonly isAbsorption: boolean;

	/** ActualのCollisionEventを描画向けの値へ変換します。 */
	constructor(event: CollisionEvent) {
		this.isAbsorption = event.kind === CollisionEventKind.StoneCentralBody;
		this.text = this.isAbsorption ? "ABSORBED!" : "HIT!";
		this.shouldPlaySound = true;
	}
}

/** MatchResultを中央overlay向けの簡潔な英語文言へ変換します。 */
export function formatMatchResult(result: MatchResult): string {
	if (result === MatchResult.RedWin) return "RED WINS";
	if (result === MatchResult.BlueWin) return "BLUE WINS";
	return "DRAW";
}

/** 対CPU戦ではRed/BlueをYOU/CPUへ読み替え、Local 2Pの従来文言を維持します。 */
export function formatMatchResultForMode(result: MatchResult, gameMode: GameMode): string {
	if (gameMode === GameMode.LocalTwoPlayer) return formatMatchResult(result);
	if (result === MatchResult.RedWin) return "YOU WIN";
	if (result === MatchResult.BlueWin) return "CPU WINS";
	return "DRAW";
}

/** 経過秒を0～1へclampし、HUD以外の物理状態を変更せず進捗率を返します。 */
export function calculateSimulationProgress(elapsedSeconds: number, durationSeconds: number): number {
	if (durationSeconds <= 0) return 0;
	return Math.max(0, Math.min(1, elapsedSeconds / durationSeconds));
}
