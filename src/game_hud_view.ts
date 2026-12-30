import {CpuTurnController, CpuTurnState} from "./cpu_turn_controller";
import {TrajectoryVisibility} from "./game_presentation";
import {formatCpuDifficulty, GameMode, GameSessionConfig} from "./game_session";
import {GameText} from "./language";
import {CurlingStone, MatchController, MatchState, Player} from "./match_controller";
import {squareSumRoot} from "./motion";
import {orb, setOrbType} from "./orb_view";
import {calculateCurrentLayout, LayoutMode, LayoutRect, ResponsiveLayout} from "./responsive_layout";
import {ResultView} from "./result_view";
import {ScoreDetailKind, ScoreDetailRow, ScoreDetailsModel} from "./score_details";
import {Setting} from "./setting";
import {ActionButton, GameScreen, label, palette, Panel, setLabel} from "./ui";

/** 暫定得点と終了済みEndの合計を混同しないよう、チーム別に上下2行で表示します。 */
class TeamScore {
	/** 現在のチームの選択を示す通常顔です。 */
	private readonly icon: g.Sprite;
	/** 現在エンドの得点です。 */
	private readonly current: g.Label;
	/** 確定済みエンドの合計だけを表示します。 */
	private readonly total: g.Label;
	/** CPU対戦時には操作担当も明示します。 */
	private readonly team: g.Label;
	/** チーム色と表示名の識別用です。 */
	private readonly red: boolean;
	/** 得点カードで使う表示言語です。 */
	private readonly copy: GameText;

	/** チームの惑星と色を対応させ、試合を通して同じ側に配置します。 */
	constructor(parent: g.E, font: g.Font, bold: g.Font, rect: LayoutRect, owner: Player, layout: ResponsiveLayout, copy: GameText) {
		this.copy = copy;
		this.red = owner === Player.Red;
		const color: string = this.red ? palette.red : palette.blue;
		new Panel(parent, rect, this.red ? "#35182e" : "#0e2851", this.red ? "#a04359" : "#236cbb");
		this.icon = orb(parent, 44, owner, rect.x + 32, rect.y + 30);
		this.team = label(parent, bold, rect.area(60, 8, rect.width - 70, 42), "", layout.statusFontSize, color, "left");
		label(parent, font, rect.area(16, 52, rect.width - 92, 46),
			copy.t("This end", "このエンド"), layout.bodyFontSize, palette.white, "left");
		this.current = label(parent, bold, rect.area(rect.width - 84, 43, 68, 58), "", layout.scoreFontSize, palette.white, "right");
		new g.FilledRect({scene: parent.scene, parent, x: rect.x + 16, y: rect.y + 106,
			width: rect.width - 32, height: 2, cssColor: color, opacity: 0.4});
		label(parent, font, rect.area(16, 108, rect.width - 80, 40), copy.t("Match total", "合計得点"), layout.statusFontSize, color, "left");
		this.total = label(parent, bold, rect.area(rect.width - 64, 108, 48, 40), "", layout.bodyFontSize, color, "right");
	}

	/** 数値はすべてControllerが確定または評価したものを表示します。 */
	update(controller: MatchController, vsCpu: boolean): void {
		const owner: Player = this.red ? Player.Red : Player.Blue;
		setOrbType(this.icon, owner, controller.planetFor(owner));
		const role: string = vsCpu ? this.red ? this.copy.t("  /  YOU", "  /  あなた") : "  /  CPU" : "";
		setLabel(this.team, (this.red ? this.copy.t("RED", "赤") : this.copy.t("BLUE", "青")) + role);
		setLabel(this.current, String(this.red ? controller.currentEndRedScore : controller.currentEndBlueScore));
		setLabel(this.total, String(this.red ? controller.totalRedScore : controller.totalBlueScore));
	}
}

/** 盤面に重ねる凡例と右サイドの試合情報です。物理・得点・進行は既存Controllerの値だけを参照します。 */
export class GameHudView {
	/** 終了時にだけ開く成績表と再開操作です。 */
	readonly result: ResultView;
	/** Predictionの表示スイッチです。 */
	readonly predictionButton: ActionButton;
	/** Trailsの表示スイッチです。 */
	readonly trailsButton: ActionButton;
	/** 共通ルールを開きます。 */
	readonly rulesButton: ActionButton;
	/** CPU思考中も押せる中断ボタンです。 */
	readonly pauseButton: ActionButton;
	/** 現在Endの内訳を開きます。 */
	readonly scoreDetailsButton: ActionButton;
	/** 試合情報の読み取り元です。 */
	private readonly controller: MatchController;
	/** 対戦モードと選択された難易度です。 */
	private readonly config: GameSessionConfig;
	/** 試合中の案内とボタンに共通の言語です。 */
	private readonly copy: GameText;
	/** CPUの探索数とプレビュー状態の読み取り元です。 */
	private readonly cpu: CpuTurnController;
	/** 予測と軌跡の表示設定です。 */
	private readonly visibility: TrajectoryVisibility;
	/** 左側の赤スコアです。 */
	private readonly red: TeamScore;
	/** 右側の青スコアです。 */
	private readonly blue: TeamScore;
	/** 現在のエンドです。 */
	private readonly end: g.Label;
	/** モードと難易度です。 */
	private readonly mode: g.Label;
	/** 試合を通じて共通のステージ名です。 */
	private readonly stage: g.Label;
	/** 現在の手番です。 */
	private readonly turn: g.Label;
	/** 個人投数とエンド内の投数です。 */
	private readonly shot: g.Label;
	/** 操作案内または進行状態です。 */
	private readonly status: g.Label;
	/** 物理進行時間またはCPUの探索進捗を表すバーです。 */
	private readonly progress: g.FilledRect;
	/** スコア内訳と同じ順で並べた各投球の値です。 */
	private readonly stones: g.Label[] = [];
	/** 手番交代直後の通知です。 */
	private readonly notice: g.Label;
	/** 最後に案内した投球です。 */
	private lastStone: CurlingStone | undefined;
	/** 盤面が静止している間、同じ得点内訳を評価し直さないための前回状態です。 */
	private lastState: MatchState | undefined;
	/** 手番通知が消えるまでの残りフレーム数です。 */
	private frames: number = 0;

	/** タッチ領域・見出し・各列の配置基準として同一のレイアウトを使います。 */
	constructor(
		screen: GameScreen, controller: MatchController,
		visibility: TrajectoryVisibility, config: GameSessionConfig, cpu: CpuTurnController
	) {
		const {scene, bold, font, layout, copy} = screen;
		const t = copy.t;
		this.copy = copy;
		this.controller = controller;
		this.visibility = visibility;
		this.config = config;
		this.cpu = cpu;
		const root = new g.E({scene, parent: screen, width: layout.logicalWidth, height: layout.logicalHeight});
		const hud: LayoutRect = layout.hudRect;
		new g.FilledRect({scene, parent: root, x: hud.x, y: hud.y, width: hud.width, height: hud.height, cssColor: palette.space});
		new g.FilledRect({scene, parent: root, x: hud.x, y: hud.y, width: 2, height: hud.height, cssColor: palette.edge});
		const header: LayoutRect = layout.matchHeaderRect;
		this.end = label(root, bold, header.area(0, 0, 134, header.height), "", layout.buttonFontSize, palette.gold, "left");
		const modeRect = header.area(146, 0, header.width - 146, header.height);
		this.pauseButton = new ActionButton(root, bold, layout.pauseButtonRect, t("PAUSE", "中断"), layout.statusFontSize);
		this.mode = label(root, bold, modeRect, "", layout.statusFontSize, palette.muted, "right");
		const score: LayoutRect = layout.scoreRect;
		const width: number = layout.predictionButtonRect.width;
		this.red = new TeamScore(root, font, bold, score.area(0, 0, width, score.height), Player.Red, layout, copy);
		this.blue = new TeamScore(root, font, bold, score.area(score.width - width, 0, width, score.height), Player.Blue, layout, copy);
		const turn: LayoutRect = layout.turnRect;
		this.turn = label(root, bold, turn.area(0, 0, 210, turn.height), "", layout.turnFontSize, palette.white, "left");
		this.shot = label(root, font, turn.area(210, 0, turn.width - 210, turn.height), "", layout.statusFontSize, palette.muted, "right");
		const track: LayoutRect = layout.progressRect;
		this.status = label(root, font, track.row(0, 40), "", layout.bodyFontSize, palette.white, "left");
		const base = new g.FilledRect({scene, parent: root, x: track.x, y: track.bottom - 8,
			width: track.width, height: 8, cssColor: palette.control});
		this.progress = new g.FilledRect({scene, parent: base, width: 0, height: base.height, cssColor: palette.ice});
		const slots: LayoutRect = layout.stoneStatusRect;
		const count: number = controller.shotsPerPlayerPerEnd;
		const spacing: number = 10;
		const slotWidth: number = Math.floor((slots.width + spacing) / count) - spacing;
		const slotHeight: number = slots.height / 2 - spacing / 2;
		for (let i: number = 0; i < controller.maximumShotsPerEnd; ++i) {
			const column: number = i % count;
			const slot: LayoutRect = slots.area(column * (slotWidth + spacing),
				i < count ? 0 : slotHeight + spacing, slotWidth, slotHeight);
			new Panel(root, slot, i < count ? "#24172e" : "#0d1e3e", i < count ? "#583046" : "#203f70");
			const tint: string = i < count ? palette.red : palette.blue;
			this.stones.push(label(root, bold, slot.row(0, slotHeight, 6), "", layout.statusFontSize, tint));
		}
		this.predictionButton = new ActionButton(root, bold, layout.predictionButtonRect, "", layout.statusFontSize);
		this.trailsButton = new ActionButton(root, bold, layout.trailsButtonRect, "", layout.statusFontSize);
		this.scoreDetailsButton = new ActionButton(root, bold, layout.scoreDetailsButtonRect,
			t("SCORE DETAILS", "得点の内訳"), layout.statusFontSize);
		this.rulesButton = new ActionButton(root, bold, layout.rulesButtonRect, t("RULES", "遊び方"), layout.buttonFontSize, "normal", "book");
		this.addBoardKey(root, layout, font);
		this.stage = label(root, bold, layout.stageNameRect, "", layout.statusFontSize, palette.ice, "right");
		this.notice = label(root, bold, layout.turnOverlayRect, "", layout.turnFontSize);
		this.result = new ResultView(root, bold, layout, copy);
	}

	/** ターンとスコアを読み取り、変化があった文字やボタンだけ再描画します。 */
	update(): void {
		const match: MatchController = this.controller;
		const vsCpu: boolean = this.config.gameMode === GameMode.VsCpu;
		const red: boolean = match.currentPlayer === Player.Red;
		const t = this.copy.t;
		const player: string = red ? t("RED", "赤") : t("BLUE", "青");
		const color: string = red ? palette.red : palette.blue;
		const ended: boolean = match.state === MatchState.EndTransition || match.state === MatchState.MatchFinished;
		if (match.state === MatchState.MatchFinished) this.pauseButton.hide();
		else this.pauseButton.show();
		setLabel(this.end, t("END ", "エンド ") + match.currentEndNumber + " / " + match.endsPerMatch);
		setLabel(this.mode, vsCpu ? t("VS CPU   /   ", "CPU戦  /  ") + formatCpuDifficulty(this.config.cpuDifficulty, this.copy)
			: t("LOCAL 2P", "ふたりで対戦"));
		if (match.state === MatchState.Simulating || match.state !== this.lastState || match.activeStone !== this.lastStone) {
			this.updateScores(vsCpu);
			this.lastState = match.state;
		}
		const name: string = vsCpu ? red ? t("YOUR", "あなた") : "CPU" : player;
		const action: string = match.state === MatchState.Aiming ? t(" TURN", "の番") : t(" SHOT", "の投球");
		setLabel(this.turn, ended ? t("END SCORE", "エンド得点") : name + action, ended ? palette.gold : color);
		setLabel(this.shot, t("Shot ", "個人 ") + match.getCurrentPlayerShotNumber() + " / " + match.shotsPerPlayerPerEnd
			+ t("    Throw ", "    全体 ") + match.getCurrentEndShotNumber() + " / " + match.maximumShotsPerEnd);
		this.updateProgress(ended, color);
		this.updateToggle(this.predictionButton, t("PREDICTION", "予測線"), this.visibility.predictionVisible);
		this.updateToggle(this.trailsButton, t("TRAILS", "実軌跡"), this.visibility.trailsVisible);
		this.updateNotice(player, color);
		this.result.update(match, this.config.gameMode);
	}

	/** 物理進行中と手番・状態の切替時に、チーム合計と各投球の値を一緒に同期します。 */
	private updateScores(vsCpu: boolean): void {
		setLabel(this.stage, this.copy.name(this.controller.setup.stage.name));
		this.red.update(this.controller, vsCpu);
		this.blue.update(this.controller, vsCpu);
		ScoreDetailsModel.fromMatchController(this.controller).rows.forEach((row: ScoreDetailRow, index: number): void => {
			const value: string = row.kind === ScoreDetailKind.Absorbed ? this.copy.t("ABS", "吸収")
				: row.kind === ScoreDetailKind.Unreleased ? "-" : String(row.points);
			setLabel(this.stones[index], this.copy.stone(row.stoneId) + "    " + value);
		});
	}

	/** 記号に加えてON/OFFを表示し、切替操作を色だけに頼らず判別できるようにします。 */
	private updateToggle(button: ActionButton, text: string, enabled: boolean): void {
		button.setStyle(enabled ? "selected" : "normal");
		setLabel(button.caption, text + (enabled ? this.copy.t("  ON", "  表示") : this.copy.t("  OFF", "  非表示")));
	}

	/** 探索とシミュレーションで同じバーを使い、照準時には入力値をm/sで示します。 */
	private updateProgress(ended: boolean, color: string): void {
		const match: MatchController = this.controller;
		const t = this.copy.t;
		let text = t("Pull back on the marked planet, then release.", "光る惑星を引いて、離すと投球します。");
		let ratio: number = 0;
		if (ended) {
			text = match.state === MatchState.MatchFinished ? t("Match complete", "試合終了") : t("End complete", "エンド終了");
			ratio = 1;
		} else if (this.cpu.state === CpuTurnState.Planning) {
			text = t("CPU THINKING   ", "CPU思考中   ") + this.cpu.evaluatedCandidateCount + " / " + this.cpu.totalCandidateCount;
			ratio = this.cpu.planningProgress;
		} else if (this.cpu.state === CpuTurnState.Previewing) {
			text = t("CPU READY", "CPUの投球準備完了");
			ratio = 1;
		} else if (match.state === MatchState.Simulating || match.state === MatchState.TurnTransition) {
			const years: number = match.currentShotSimulationElapsedSeconds / Setting.SecondsPerYear;
			const limit: number = match.setup.shotYears;
			text = t("Year ", "経過 ") + years.toFixed(1) + " / " + t(limit.toFixed(1), limit + "年");
			ratio = match.simulationProgress;
		} else if (match.activeStone) {
			const velocity = match.activeStone.body.velocity;
			const speed: number = squareSumRoot([velocity.x, velocity.y]);
			if (speed > 0) text = t("Release to launch   /   ", "離して投球   /   ") + speed.toFixed(0) + " m/s";
		}
		setLabel(this.status, text);
		const width: number = Math.round((this.progress.parent as g.E).width * ratio);
		if (this.progress.width !== width || this.progress.cssColor !== color) {
			this.progress.width = width;
			this.progress.cssColor = color;
			this.progress.modified();
		}
	}

	/** 新しい投球が出た時だけ短い通知を表示します。 */
	private updateNotice(player: string, color: string): void {
		const stone = this.controller.activeStone;
		if (stone && stone !== this.lastStone) {
			this.frames = 20;
			const starts = this.controller.completedShotsInCurrentEnd === 0;
			setLabel(this.notice, player + (starts ? this.copy.t(" STARTS", "が先攻") : this.copy.t(" TURN", "の番")), color);
		}
		this.lastStone = stone;
		if (this.frames > 0 && stone) {
			this.notice.show();
			this.notice.opacity = Math.min(1, this.frames / 10);
			this.notice.modified();
			this.frames -= 1;
		} else {
			this.notice.hide();
		}
	}

	/** 凡例は予測・実軌跡を形でも区別し、リングの意味を補足します。 */
	private addBoardKey(root: g.E, layout: ResponsiveLayout, font: g.Font): void {
		const scene: g.Scene = root.scene;
		const logo: LayoutRect = layout.boardLogoRect;
		const image: g.ImageAsset = scene.asset.getImageById("titleLogo");
		new g.Sprite({scene, parent: root, x: logo.x, y: logo.y, src: image, width: logo.width, height: logo.height,
			srcWidth: image.width, srcHeight: image.height});
		const key: LayoutRect = layout.legendRect;
		// 外へ飛んだ投球の軌跡が凡例と重なっても読めるよう、星雲を残した半透明の台紙を敷きます。
		const backing = new Panel(root, key, palette.space, palette.control);
		backing.opacity = 0.68;
		backing.modified();
		const mid: number = key.width / 2;
		const size: number = layout.statusFontSize;
		for (let i: number = 0; i < 5; ++i) {
			new g.FilledRect({scene, parent: root, x: key.x + mid - 212 + i * 11, y: key.y + 15,
				width: 5, height: 5, cssColor: palette.white});
		}
		new g.FilledRect({scene, parent: root, x: key.x + mid + 12, y: key.y + 16, width: 50, height: 3, cssColor: palette.white});
		label(root, font, key.area(mid - 148, 0, 140, 34), this.copy.t("Prediction", "予測線"), size, palette.white, "left");
		label(root, font, key.area(mid + 78, 0, 144, 34), this.copy.t("Actual trail", "実軌跡"), size, palette.white, "left");
		label(root, font, key.row(38, 34),
			this.copy.t("Rings show position. Radial speed can reduce points.", "リングは位置の目安。太陽に近づく・遠ざかる速さで減点されます。"),
			size, palette.muted);
	}
}

/** 端末回転時にスマホでは入力と進行を止め、タブレットでは操作を隠さず案内します。 */
export class OrientationNoticeView {
	/** 直前に確認した端末のサイズと向きです。 */
	private layout: ResponsiveLayout;
	/** スマホ縦持ち時だけ表示する全面の案内です。 */
	private readonly blocker: g.E;
	/** 右下の操作領域の外に表示する回転の案内です。 */
	private readonly banner: g.Label;

	/** 論理解像度上に案内を作り、実画面の向きだけを監視します。 */
	constructor(parent: GameScreen) {
		const {scene, layout, bold: font, copy} = parent;
		this.layout = layout;
		const screen: LayoutRect = layout.screenRect;
		this.blocker = new g.E({scene, parent, width: screen.width, height: screen.height, touchable: true});
		new g.Sprite({scene, parent: this.blocker, src: scene.asset.getImageById("titleSpace")});
		new g.FilledRect({scene, parent: this.blocker, cssColor: palette.space, opacity: 0.85, width: screen.width, height: screen.height});
		label(this.blocker, font, screen.row(256, 86), copy.t("Please rotate your device", "端末を横にしてください"), 66);
		label(this.blocker, font, screen.row(362, 64), copy.t("Play in landscape mode", "横向きでプレイできます"), 42, palette.ice);
		const area: LayoutRect = layout.hudRect.row(layout.hudRect.height - 38, 36);
		const panel = new g.E({scene, parent});
		this.banner = label(panel, font, area, copy.t("Landscape recommended", "横向きでのプレイがおすすめです"), 20, palette.muted);
		this.update(false);
	}

	/** 縦向きのスマートフォンだけを共通のモーダル停止条件にします。 */
	get isVisible(): boolean {
		return this.blocker.visible();
	}

	/** 横向きへ戻したときは元の盤面のまま再開します。 */
	update(modalOpen: boolean): void {
		const layout: ResponsiveLayout = calculateCurrentLayout(g.game.width, g.game.height, this.layout);
		this.layout = layout;
		if (layout.shouldBlockForPortrait) this.blocker.show();
		else this.blocker.hide();
		if (!modalOpen && layout.mode === LayoutMode.Portrait && !layout.shouldBlockForPortrait) this.banner.show();
		else this.banner.hide();
	}
}
