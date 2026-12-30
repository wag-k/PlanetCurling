var cpu_turn_controller_1 = require("./cpu_turn_controller");
var game_balance_1 = require("./game_balance");
var game_hud_view_1 = require("./game_hud_view");
var game_mode_view_1 = require("./game_mode_view");
var game_presentation_1 = require("./game_presentation");
var game_session_1 = require("./game_session");
var language_1 = require("./language");
var match_controller_1 = require("./match_controller");
var pause_view_1 = require("./pause_view");
var physics_integrator_1 = require("./physics_integrator");
var physics_world_1 = require("./physics_world");
var rendering_1 = require("./rendering");
var responsive_layout_1 = require("./responsive_layout");
var rules_overlay_view_1 = require("./rules_overlay_view");
var rules_state_1 = require("./rules_state");
var score_details_view_1 = require("./score_details_view");
var setting_1 = require("./setting");
var simulation_runner_1 = require("./simulation_runner");
var ui_1 = require("./ui");
var universe_1 = require("./universe");
/** PlanetCurlingのScene構築とController / Renderer / HUDの接続だけを担当します。 */
function main(_param) {
    var scene = new g.Scene({
        game: g.game, assetIds: ["titleSpace", "titleLogo", "orbs", "planets", "asteroids", "nebula", "se"]
    });
    var fontFamily = ["Arial", "Meiryo", "Hiragino Sans", "Noto Sans JP", "sans-serif"];
    var font = new g.DynamicFont({ game: g.game, fontFamily: fontFamily, size: 40 });
    var bold = new g.DynamicFont({ game: g.game, fontFamily: fontFamily, fontWeight: "bold", size: 48 });
    var sessionConfig = new game_session_1.GameSessionConfig();
    var visibility = new game_presentation_1.TrajectoryVisibility();
    /** 言語変更はタイトルでのみ可能です。ゲームの設定と読み込み済みの素材は引き継ぎます。 */
    function createScreen(language, save) {
        language_1.applyLanguage(language, save);
        var layout = responsive_layout_1.calculateCurrentLayout(g.game.width, g.game.height);
        var screen = new ui_1.GameScreen(scene, layout, font, bold, new language_1.GameText(language));
        var runner = new simulation_runner_1.SimulationRunner(new physics_world_1.PhysicsWorld(), physics_integrator_1.createPhysicsIntegrator(setting_1.Setting.IntegratorKind), setting_1.Setting.PhysicsStepSeconds);
        var matchController = new match_controller_1.MatchController(runner);
        var renderer = new rendering_1.PlanetRenderer(screen, game_balance_1.GameBalance.WorldSpanMeters, visibility);
        var universe = new universe_1.Universe(matchController, renderer, game_balance_1.GameBalance.WorldSpanMeters, g.game.width);
        var cpuTurnController = new cpu_turn_controller_1.CpuTurnController(sessionConfig, matchController, universe.trajectoryPredictor, game_balance_1.GameBalance.WorldSpanMeters, g.game.width);
        var guideLayer = new g.E({ scene: scene, parent: screen });
        var launchGuide = new rendering_1.LaunchGuideView(scene, guideLayer, function () { return matchController.state === match_controller_1.MatchState.Aiming
            && (cpuTurnController.isHumanStoneInputAllowed
                || cpuTurnController.state === cpu_turn_controller_1.CpuTurnState.Previewing)
            ? matchController.activeStone : undefined; }, game_balance_1.GameBalance.WorldSpanMeters, layout);
        var hud = new game_hud_view_1.GameHudView(screen, matchController, visibility, sessionConfig, cpuTurnController);
        /** activeStoneだけへドラッグ入力とreleaseを接続します。 */
        function bindStoneInput(stone, view) {
            if (view.inputEntity === undefined)
                return;
            view.inputEntity.onPointMove.add(function (event) {
                rulesGate.runHumanInput(function () {
                    if (!modeSelection.isVisible && cpuTurnController.isHumanStoneInputAllowed
                        && matchController.activeStone === stone) {
                        if (universe.playerDrag(event.startDelta.x, event.startDelta.y))
                            launchGuide.modified();
                    }
                });
            });
            view.inputEntity.onPointUp.add(function () {
                rulesGate.runHumanInput(function () {
                    if (!modeSelection.isVisible && cpuTurnController.isHumanStoneInputAllowed
                        && matchController.activeStone === stone) {
                        if (universe.releaseActiveStone())
                            launchGuide.modified();
                    }
                });
            });
        }
        /** 動的に生成されたStoneへ所有者色のViewと軌跡Viewを一度だけ追加します。 */
        function synchronizeStoneViews() {
            matchController.stones.forEach(function (stone) {
                var view = renderer.findView(stone.body);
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
                if (stone.isReleased && !stone.isAbsorbed)
                    view.advanceLaunch();
            });
        }
        /** New Game後も同じnewGame()を再利用して盤面Viewだけを再構築します。 */
        function rebuildPlanetViews() {
            renderer.clear();
            renderer.setTargetOrbit(matchController.centralBody);
            matchController.asteroids.forEach(function (body, index) { return renderer.addAsteroid(body, index); });
            renderer.addPlanet(matchController.centralBody);
            synchronizeStoneViews();
            renderer.update();
        }
        var modeSelection = new game_mode_view_1.GameModeSelectionView(screen, sessionConfig, function () {
            cpuTurnController.reset();
            universe.newGame(sessionConfig.setup);
            rebuildPlanetViews();
        }, function () {
            // 複数指で言語ボタンを押したまま対戦や別の画面へ移った場合は切り替えません。
            if (!modeSelection.isVisible || modeSelection.setup.isVisible || rulesGate.visibility.isVisible)
                return;
            screen.destroy();
            createScreen(language === "ja" ? "en" : "ja", true);
        });
        var rulesOverlay = new rules_overlay_view_1.RulesOverlayView(screen, matchController.scoreEvaluator);
        var scoreDetailsOverlay = new score_details_view_1.ScoreDetailsOverlayView(screen, matchController);
        var pause = new pause_view_1.PauseView(screen, function () {
            modeSelection.show();
            cpuTurnController.reset();
            universe.newGame(sessionConfig.setup);
            rebuildPlanetViews();
            launchGuide.modified();
            hud.update();
        });
        var orientationNotice = new game_hud_view_1.OrientationNoticeView(screen);
        var rulesGate = new rules_state_1.RulesInteractionGate(new rules_state_1.ModalVisibilityGroup([
            rulesOverlay,
            scoreDetailsOverlay,
            pause,
            orientationNotice
        ]));
        hud.result.rematchButton.onPointDown.add(function () {
            rulesGate.runHumanInput(function () {
                cpuTurnController.reset();
                universe.newGame();
                rebuildPlanetViews();
            });
        });
        hud.result.changeModeButton.onPointDown.add(function () {
            rulesGate.runHumanInput(function () { return modeSelection.show(); });
        });
        hud.result.nextEndButton.onPointDown.add(function () {
            rulesGate.runHumanInput(function () {
                cpuTurnController.reset();
                if (universe.completeEndTransition())
                    rebuildPlanetViews();
            });
        });
        hud.predictionButton.onPointDown.add(function () {
            rulesGate.runHumanInput(function () { return visibility.togglePrediction(); });
        });
        hud.trailsButton.onPointDown.add(function () {
            rulesGate.runHumanInput(function () { return visibility.toggleTrails(); });
        });
        hud.scoreDetailsButton.onPointDown.add(function () {
            rulesGate.runHumanInput(function () { return scoreDetailsOverlay.show(); });
        });
        hud.rulesButton.onPointDown.add(function () {
            rulesGate.runHumanInput(function () { return rulesOverlay.show(matchController.setup); });
        });
        hud.pauseButton.onPointDown.add(function () {
            rulesGate.runHumanInput(function () { return pause.show(); });
        });
        modeSelection.howToPlayButton.onPointDown.add(function () { return rulesOverlay.show(sessionConfig.setup); });
        rebuildPlanetViews();
        hud.update();
        screen.onUpdate.add(function () {
            orientationNotice.update(rulesOverlay.isVisible || scoreDetailsOverlay.isVisible
                || pause.isVisible || modeSelection.setup.isVisible);
            rulesGate.runFrame(function () {
                if (modeSelection.isVisible)
                    return;
                universe.update(1 / g.game.fps);
                var cpuState = cpuTurnController.state;
                cpuTurnController.update();
                synchronizeStoneViews();
                // CPUの照準が切り替わるときだけ、入力イベントなしで矢印を更新します。
                if (cpuState !== cpuTurnController.state)
                    launchGuide.modified();
                hud.update();
            });
        });
    }
    scene.onLoad.add(function () { return createScreen(language_1.initialLanguage(), false); });
    g.game.pushScene(scene);
}
module.exports = main;
