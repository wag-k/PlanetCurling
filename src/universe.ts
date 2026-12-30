import {calculateAccelerations} from "./gravity";
import {MatchController, MatchState} from "./match_controller";
import {MatchSetup, planetLaunchVelocity} from "./match_setup";
import {Acceleration, Velocity} from "./motion";
import {Planet} from "./planet";
import {PlanetRenderer} from "./rendering";
import {Setting} from "./setting";
import {TrajectoryPoint, TrajectoryPredictor} from "./trajectory";

/**
 * Akashicの入力・更新周期をゲーム進行層と描画層へ接続するアプリケーション層です。
 * ターン規則はMatchController、物理計算はSimulationRunnerへ委譲します。
 */
export class Universe {
	/** Akashic非依存の試合進行とactiveStoneの管理先です。 */
	readonly matchController: MatchController;

	/** 全物理サブステップ後にだけ呼び出す描画同期先です。 */
	readonly renderer: PlanetRenderer;

	/** 入力速度の換算に使用する物理世界の幅（m）です。 */
	readonly worldWidthMeters: number;

	/** 入力速度の換算に使用する画面幅（px）です。 */
	readonly viewportWidthPixels: number;

	/** 本番世界をcloneし、同じ積分器・6時間dtで選択した年数の先を計算する予測器です。 */
	readonly trajectoryPredictor: TrajectoryPredictor;

	/** 同じAiming盤面で予測済みのドラッグx（px）です。 */
	private lastPredictedDragXPixels: number | undefined;

	/** 同じAiming盤面で予測済みのドラッグy（px）です。 */
	private lastPredictedDragYPixels: number | undefined;

	/** 予測キャッシュが属するactiveStoneの物理天体参照です。 */
	private lastPredictedBody: Planet | undefined;

	/** 表示更新のしきい値未満の微調整が、予測に未反映かを示します。 */
	private pendingPrediction: boolean = false;

	/** アプリケーション層を生成し、初期盤面の加速度をView用に評価します。 */
	constructor(
		matchController: MatchController,
		renderer: PlanetRenderer,
		worldWidthMeters: number,
		viewportWidthPixels: number
	) {
		this.matchController = matchController;
		this.renderer = renderer;
		this.worldWidthMeters = worldWidthMeters;
		this.viewportWidthPixels = viewportWidthPixels;
		this.trajectoryPredictor = new TrajectoryPredictor(
			matchController.simulationRunner.getIntegrator().kind,
			Setting.PhysicsStepSeconds,
			Setting.PredictionDurationSeconds,
			Setting.TrajectorySampleIntervalSeconds
		);
		this.refreshAccelerations();
	}

	/**
	 * Akashicの1更新分を処理します。
	 * AimingとMatchFinishedでは時間を止め、Simulatingだけを6時間固定dtで進めます。
	 */
	update(realSeconds: number): void {
		const advancing: boolean = this.matchController.state === MatchState.Simulating;
		if (advancing) {
			this.matchController.advanceSimulation(realSeconds * Setting.SimulationSecondsPerSecond);
		} else if (this.matchController.state === MatchState.TurnTransition) {
			this.matchController.completeTurnTransition();
			this.refreshAccelerations();
		}
		this.renderer.addCollisionEffects(this.matchController.consumeCollisionEvents());
		// 手番待ちでは天体・軌跡は動かず、直前の衝突演出だけが継続する場合があります。
		this.renderer.update(advancing);
	}

	/** 画面上の累積ドラッグ量を初速度へ変換し、現在のactiveStoneだけへ設定します。 */
	playerDrag(dragXPixels: number, dragYPixels: number): boolean {
		const launchVelocity = planetLaunchVelocity(
			this.matchController.planetFor(this.matchController.currentPlayer),
			dragXPixels,
			dragYPixels,
			this.worldWidthMeters,
			this.viewportWidthPixels
		);
		const updated: boolean = this.matchController.setActiveStoneVelocity(launchVelocity);
		if (updated) {
			this.updatePrediction(dragXPixels, dragYPixels, launchVelocity);
			this.renderer.update();
		}
		return updated;
	}

	/** 小惑星の縁を狙う微調整も、投球確定時には本番と同じ初速で予測を保存します。 */
	releaseActiveStone(): boolean {
		const stone = this.matchController.activeStone;
		if (this.pendingPrediction && stone && stone.body === this.lastPredictedBody) {
			this.predict(stone.body, stone.body.velocity);
		}
		return this.matchController.releaseActiveStone();
	}

	/** 試合・物理世界を初期化し、Redの1投目へ戻します。 */
	newGame(setup?: MatchSetup): void {
		this.matchController.newGame(setup);
		this.clearPredictionCache();
		this.refreshAccelerations();
	}

	/** EndTransitionを完了し、予測cacheを消して新しい中央天体と先手Stoneの加速度を同期します。 */
	completeEndTransition(): boolean {
		const completed: boolean = this.matchController.completeEndTransition();
		if (!completed) return false;
		this.clearPredictionCache();
		this.refreshAccelerations();
		return true;
	}

	/** 現在位置のNewton重力加速度を全Planetへ同期し、照準中の表示に利用します。 */
	private refreshAccelerations(): void {
		const bodies: Planet[] = this.matchController.simulationRunner.world.bodies;
		const accelerations: Acceleration[] = calculateAccelerations(bodies);
		bodies.forEach((body: Planet, index: number): void => {
			body.acceleration.update(accelerations[index]);
		});
	}

	/** 入力変化が十分ある場合だけ予測を再計算し、同一入力イベントの重複計算を避けます。 */
	private updatePrediction(dragXPixels: number, dragYPixels: number, launchVelocity: Velocity): void {
		const activeBody: Planet | undefined = this.matchController.activeStone === undefined
			? undefined
			: this.matchController.activeStone.body;
		if (activeBody === undefined) {
			return;
		}
		const dragMagnitude: number = Math.sqrt(dragXPixels * dragXPixels + dragYPixels * dragYPixels);
		if (dragMagnitude < Setting.PredictionMinimumDragPixels) {
			this.matchController.setActiveStonePredictedTrajectory([]);
			this.clearPredictionCache();
			return;
		}
		if (!this.shouldRecalculatePrediction(activeBody, dragXPixels, dragYPixels)) {
			this.pendingPrediction = dragXPixels !== this.lastPredictedDragXPixels || dragYPixels !== this.lastPredictedDragYPixels;
			return;
		}
		this.predict(activeBody, launchVelocity);
		this.rememberPredictedInput(activeBody, dragXPixels, dragYPixels);
	}

	/** ライブの天体を変更せず、照準中の惑星にだけ予測結果を保存します。 */
	private predict(activeBody: Planet, launchVelocity: Velocity): void {
		const points: TrajectoryPoint[] = this.trajectoryPredictor.predict(
			this.matchController.simulationRunner.world,
			activeBody,
			launchVelocity,
			this.matchController.simulationRunner.getCollisionSystem(),
			this.matchController.setup.shotDurationSeconds
		);
		this.matchController.setActiveStonePredictedTrajectory(points);
		this.pendingPrediction = false;
	}

	/** 盤面またはドラッグ量が表示threshold以上変化した場合だけtrueを返します。 */
	private shouldRecalculatePrediction(activeBody: Planet, dragXPixels: number, dragYPixels: number): boolean {
		if (
			this.lastPredictedBody !== activeBody
			|| this.lastPredictedDragXPixels === undefined
			|| this.lastPredictedDragYPixels === undefined
		) {
			return true;
		}
		const deltaX: number = dragXPixels - this.lastPredictedDragXPixels;
		const deltaY: number = dragYPixels - this.lastPredictedDragYPixels;
		return Math.sqrt(deltaX * deltaX + deltaY * deltaY) >= Setting.PredictionRecalculationThresholdPixels;
	}

	/** 再計算済み入力を小さなAiming中キャッシュとして保存します。 */
	private rememberPredictedInput(activeBody: Planet, dragXPixels: number, dragYPixels: number): void {
		this.lastPredictedBody = activeBody;
		this.lastPredictedDragXPixels = dragXPixels;
		this.lastPredictedDragYPixels = dragYPixels;
	}

	/** New Game時に盤面依存の予測キャッシュを無効化します。 */
	private clearPredictionCache(): void {
		this.pendingPrediction = false;
		this.lastPredictedBody = undefined;
		this.lastPredictedDragXPixels = undefined;
		this.lastPredictedDragYPixels = undefined;
	}
}
