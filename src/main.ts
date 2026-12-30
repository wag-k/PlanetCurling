import {CpuTurnController, CpuTurnState} from "./cpu_turn_controller";
import {GameBalance} from "./game_balance";
import {GameHudView, OrientationNoticeView} from "./game_hud_view";
import {GameModeSelectionView} from "./game_mode_view";
import {GameSessionConfig} from "./game_session";
import {CurlingStone, MatchController, MatchState} from "./match_controller";
import {PauseView} from "./pause_view";
import {createPhysicsIntegrator} from "./physics_integrator";
import {PhysicsWorld} from "./physics_world";
import {LaunchGuideView, PlanetRenderer, PlanetView} from "./rendering";
import {calculateCurrentLayout, ResponsiveLayout} from "./responsive_layout";
import {RulesOverlayView} from "./rules_overlay_view";
import {ModalVisibilityGroup, RulesInteractionGate} from "./rules_state";
import {ScoreDetailsOverlayView} from "./score_details_view";
import {Setting} from "./setting";
import {SimulationRunner} from "./simulation_runner";
import {Universe} from "./universe";

/** PlanetCurlingのScene構築とController / Renderer / HUDの接続だけを担当します。 */
function main(_param: g.GameMainParameterObject): void {
	const scene: g.Scene = new g.Scene({
		game: g.game, assetIds: ["titleSpace", "titleLogo", "orbs", "planets", "asteroids", "nebula", "se"]
	});
	const font: g.DynamicFont = new g.DynamicFont({game: g.game, fontFamily: ["Arial", "sans-serif"], size: 40});
	const bold: g.DynamicFont = new g.DynamicFont({game: g.game, fontFamily: ["Arial", "sans-serif"], fontWeight: "bold", size: 48});

	scene.onLoad.add((): void => {
		const layout: ResponsiveLayout = calculateCurrentLayout(g.game.width, g.game.height);
		const runner: SimulationRunner = new SimulationRunner(new PhysicsWorld(),
			createPhysicsIntegrator(Setting.IntegratorKind), Setting.PhysicsStepSeconds);
		const matchController: MatchController = new MatchController(runner);
		const renderer: PlanetRenderer = new PlanetRenderer(scene, GameBalance.WorldSpanMeters, layout, bold);
		const universe: Universe = new Universe(matchController, renderer, GameBalance.WorldSpanMeters, g.game.width);
		const sessionConfig: GameSessionConfig = new GameSessionConfig();
		const cpuTurnController: CpuTurnController = new CpuTurnController(
			sessionConfig,
			matchController,
			universe.trajectoryPredictor,
			GameBalance.WorldSpanMeters,
			g.game.width
		);
		const guideLayer: g.E = new g.E({scene: scene});
		scene.append(guideLayer);
		const launchGuide: LaunchGuideView = new LaunchGuideView(scene, guideLayer,
			(): CurlingStone | undefined => matchController.state === MatchState.Aiming
				&& (cpuTurnController.isHumanStoneInputAllowed
					|| cpuTurnController.state === CpuTurnState.Previewing)
				? matchController.activeStone : undefined,
			GameBalance.WorldSpanMeters, layout);
		const hud: GameHudView = new GameHudView(
			scene,
			font,
			bold,
			matchController,
			renderer.trajectoryVisibility,
			layout,
			sessionConfig,
			cpuTurnController
		);

		/** activeStoneだけへドラッグ入力とreleaseを接続します。 */
		function bindStoneInput(stone: CurlingStone, view: PlanetView): void {
			if (view.inputEntity === undefined) return;
			view.inputEntity.onPointMove.add((event: g.PointMoveEvent): void => {
				rulesGate.runHumanInput((): void => {
					if (!modeSelection.isVisible && cpuTurnController.isHumanStoneInputAllowed
						&& matchController.activeStone === stone) {
						if (universe.playerDrag(event.startDelta.x, event.startDelta.y)) launchGuide.modified();
					}
				});
			});
			view.inputEntity.onPointUp.add((): void => {
				rulesGate.runHumanInput((): void => {
					if (!modeSelection.isVisible && cpuTurnController.isHumanStoneInputAllowed
						&& matchController.activeStone === stone) {
						if (universe.releaseActiveStone()) launchGuide.modified();
					}
				});
			});
		}

		/** 動的に生成されたStoneへ所有者色のViewと軌跡Viewを一度だけ追加します。 */
		function synchronizeStoneViews(): void {
			matchController.stones.forEach((stone: CurlingStone): void => {
				let view: PlanetView | undefined = renderer.findView(stone.body);
				if (!view) {
					renderer.addStoneTrajectory(stone);
					view = renderer.addPlanet(stone.body, stone.owner, matchController.planetFor(stone.owner));
					bindStoneInput(stone, view);
				}
				view.setVisible(!stone.isAbsorbed);
				view.setInputActive(matchController.activeStone === stone && !stone.isAbsorbed
					&& !modeSelection.isVisible && !rulesGate.visibility.isVisible
					&& cpuTurnController.isHumanStoneInputAllowed);
				// 人間とCPUの投球確定を同じ場所で拾い、モーダル中は演出も進めません。
				if (stone.isReleased && !stone.isAbsorbed) view.advanceLaunch();
			});
		}

		/** New Game後も同じnewGame()を再利用して盤面Viewだけを再構築します。 */
		function rebuildPlanetViews(): void {
			renderer.clear();
			renderer.setTargetOrbit(matchController.centralBody);
			matchController.asteroids.forEach((body, index): void => renderer.addAsteroid(body, index));
			renderer.addPlanet(matchController.centralBody);
			synchronizeStoneViews();
			renderer.update();
		}

		const modeSelection: GameModeSelectionView = new GameModeSelectionView(
			scene,
			bold,
			layout,
			sessionConfig,
			(): void => {
				cpuTurnController.reset();
				universe.newGame(sessionConfig.setup);
				rebuildPlanetViews();
			}
		);
		const rulesOverlay = new RulesOverlayView(scene, font, bold, layout, matchController.scoreEvaluator);
		const scoreDetailsOverlay: ScoreDetailsOverlayView = new ScoreDetailsOverlayView(
			scene, font, bold, layout, matchController
		);
		const pause = new PauseView(scene, font, bold, layout, (): void => {
			modeSelection.show();
			cpuTurnController.reset();
			universe.newGame(sessionConfig.setup);
			rebuildPlanetViews();
			launchGuide.modified();
			hud.update();
		});
		const orientationNotice: OrientationNoticeView = new OrientationNoticeView(scene, bold, layout);
		const rulesGate: RulesInteractionGate = new RulesInteractionGate(new ModalVisibilityGroup([
			rulesOverlay,
			scoreDetailsOverlay,
			pause,
			orientationNotice
		]));

		hud.result.rematchButton.onPointDown.add((): void => {
			rulesGate.runHumanInput((): void => {
				cpuTurnController.reset();
				universe.newGame();
				rebuildPlanetViews();
			});
		});
		hud.result.changeModeButton.onPointDown.add((): void => {
			rulesGate.runHumanInput((): void => modeSelection.show());
		});
		hud.result.nextEndButton.onPointDown.add((): void => {
			rulesGate.runHumanInput((): void => {
				cpuTurnController.reset();
				if (universe.completeEndTransition()) rebuildPlanetViews();
			});
		});
		hud.predictionButton.onPointDown.add((): void => {
			rulesGate.runHumanInput((): void => renderer.trajectoryVisibility.togglePrediction());
		});
		hud.trailsButton.onPointDown.add((): void => {
			rulesGate.runHumanInput((): void => renderer.trajectoryVisibility.toggleTrails());
		});
		hud.scoreDetailsButton.onPointDown.add((): void => {
			rulesGate.runHumanInput((): void => scoreDetailsOverlay.show());
		});
		hud.rulesButton.onPointDown.add((): void => {
			rulesGate.runHumanInput((): void => rulesOverlay.show(matchController.setup));
		});
		hud.pauseButton.onPointDown.add((): void => {
			rulesGate.runHumanInput((): void => pause.show());
		});
		modeSelection.howToPlayButton.onPointDown.add((): void => rulesOverlay.show(sessionConfig.setup));
		rebuildPlanetViews();
		hud.update();
		scene.onUpdate.add((): void => {
			orientationNotice.update(rulesOverlay.isVisible || scoreDetailsOverlay.isVisible
				|| pause.isVisible || modeSelection.setup.isVisible);
			rulesGate.runFrame((): void => {
				if (modeSelection.isVisible) return;
				universe.update(1 / g.game.fps);
				const cpuState: CpuTurnState = cpuTurnController.state;
				cpuTurnController.update();
				synchronizeStoneViews();
				// CPUの照準が切り替わるときだけ、入力イベントなしで矢印を更新します。
				if (cpuState !== cpuTurnController.state) launchGuide.modified();
				hud.update();
			});
		});
	});
	g.game.pushScene(scene);
}

export = main;
