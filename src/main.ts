import {CpuTurnController, CpuTurnState} from "./cpu_turn_controller";
import {GameBalance} from "./game_balance";
import {GameHudView, OrientationNoticeView} from "./game_hud_view";
import {GameModeSelectionView} from "./game_mode_view";
import {GameSessionConfig} from "./game_session";
import {CurlingStone, MatchController, MatchState} from "./match_controller";
import {createPhysicsIntegrator} from "./physics_integrator";
import {PhysicsWorld} from "./physics_world";
import {LaunchGuideView, PlanetRenderer, PlanetView} from "./rendering";
import {calculateCurrentLayout, ResponsiveLayout} from "./responsive_layout";
import {RulesContent} from "./rules_content";
import {RulesOverlayView} from "./rules_overlay_view";
import {ModalVisibilityGroup, RulesInteractionGate, RulesOverlayState} from "./rules_state";
import {ScoreDetailsOverlayView} from "./score_details_view";
import {Setting} from "./setting";
import {SimulationRunner} from "./simulation_runner";
import {Universe} from "./universe";

/** PlanetCurlingのScene構築とController / Renderer / HUDの接続だけを担当します。 */
function main(_param: g.GameMainParameterObject): void {
	const scene: g.Scene = new g.Scene({game: g.game, assetIds: ["titleSpace", "titleLogo", "orbs", "nebula", "se"]});
	const font: g.DynamicFont = new g.DynamicFont({game: g.game, fontFamily: ["Arial", "sans-serif"], size: 40});
	const bold: g.DynamicFont = new g.DynamicFont({game: g.game, fontFamily: ["Arial", "sans-serif"], fontWeight: "bold", size: 48});

	scene.onLoad.add((): void => {
		const layout: ResponsiveLayout = calculateCurrentLayout(g.game.width, g.game.height);
		const runner: SimulationRunner = new SimulationRunner(new PhysicsWorld(),
			createPhysicsIntegrator(Setting.IntegratorKind), Setting.PhysicsStepSeconds);
		const matchController: MatchController = new MatchController(runner);
		const rulesState: RulesOverlayState = new RulesOverlayState(
			RulesContent.createDefault(matchController.scoreEvaluator)
		);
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
						universe.playerDrag(event.startDelta.x, event.startDelta.y);
					}
				});
			});
			view.inputEntity.onPointUp.add((): void => {
				rulesGate.runHumanInput((): void => {
					if (!modeSelection.isVisible && cpuTurnController.isHumanStoneInputAllowed
						&& matchController.activeStone === stone) {
						universe.releaseActiveStone();
					}
				});
			});
		}

		/** 動的に生成されたStoneへ所有者色のViewと軌跡Viewを一度だけ追加します。 */
		function synchronizeStoneViews(): void {
			matchController.stones.forEach((stone: CurlingStone): void => {
				const existing: PlanetView | undefined = renderer.findView(stone.body);
				if (existing !== undefined) {
					existing.setVisible(!stone.isAbsorbed);
					existing.setInputActive(matchController.state === MatchState.Aiming
					&& matchController.activeStone === stone && !stone.isAbsorbed
						&& !modeSelection.isVisible && !rulesOverlay.isVisible && !scoreDetailsOverlay.isVisible
						&& cpuTurnController.isHumanStoneInputAllowed);
					return;
				}
				renderer.addStoneTrajectory(stone);
				const view: PlanetView = renderer.addPlanet(stone.body, stone.owner);
				view.setVisible(!stone.isAbsorbed);
				view.setInputActive(matchController.state === MatchState.Aiming
					&& matchController.activeStone === stone && !stone.isAbsorbed
					&& !modeSelection.isVisible && !rulesOverlay.isVisible && !scoreDetailsOverlay.isVisible
					&& cpuTurnController.isHumanStoneInputAllowed);
				bindStoneInput(stone, view);
			});
		}

		/** New Game後も同じnewGame()を再利用して盤面Viewだけを再構築します。 */
		function rebuildPlanetViews(): void {
			renderer.clear();
			renderer.setTargetOrbit(matchController.centralBody);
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
				universe.newGame();
				rebuildPlanetViews();
			}
		);
		const rulesOverlay: RulesOverlayView = new RulesOverlayView(scene, font, bold, layout, rulesState);
		const scoreDetailsOverlay: ScoreDetailsOverlayView = new ScoreDetailsOverlayView(
			scene, font, bold, layout, matchController
		);
		const orientationNotice: OrientationNoticeView = new OrientationNoticeView(scene, bold, layout);
		const rulesGate: RulesInteractionGate = new RulesInteractionGate(new ModalVisibilityGroup([
			rulesOverlay,
			scoreDetailsOverlay,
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
			rulesGate.runHumanInput((): void => rulesOverlay.show());
		});
		modeSelection.howToPlayButton.onPointDown.add((): void => rulesOverlay.show());
		rebuildPlanetViews();
		hud.update();
		scene.onUpdate.add((): void => {
			orientationNotice.update(rulesOverlay.isVisible || scoreDetailsOverlay.isVisible);
			rulesGate.runFrame((): void => {
				if (modeSelection.isVisible) return;
				universe.update(1 / g.game.fps);
				cpuTurnController.update();
				synchronizeStoneViews();
				launchGuide.modified();
				hud.update();
			});
		});
	});
	g.game.pushScene(scene);
}

export = main;
