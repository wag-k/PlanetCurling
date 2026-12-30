import {CpuDifficulty, formatCpuDifficulty, GameMode, GameSessionConfig} from "./game_session";
import {LayoutRect} from "./responsive_layout";
import {SetupView} from "./setup_view";
import {ActionButton, GameScreen, label, palette} from "./ui";

/** 起動時とChange Mode時に、対戦モードとCPU難易度を選択する画面です。 */
export class GameModeSelectionView {
	/** モード選択を覆って表示する惑星とステージの比較画面です。 */
	readonly setup: SetupView;
	/** 背面への入力を遮る全面のタイトル画面です。 */
	readonly entity: g.E;
	/** ゲーム開始前に共通ルールを開くボタンです。 */
	readonly howToPlayButton: ActionButton;
	/** Rematchでも共有する選択設定です。 */
	private readonly sessionConfig: GameSessionConfig;
	/** 難易度の選択を表示する3つのボタンです。 */
	private readonly levels: ActionButton[];
	/** 選択状態は表示文言に依存させず、各ボタンと同じ順に保持します。 */
	private readonly difficulties: CpuDifficulty[] = [CpuDifficulty.Easy, CpuDifficulty.Normal, CpuDifficulty.Hard];
	/** 画面を閉じるまで背面の入力を止めます。 */
	private visible: boolean = true;

	/** タイトルアートの左の余白へ操作を集約します。 */
	constructor(screen: GameScreen, sessionConfig: GameSessionConfig, onStart: () => void, onLanguage: () => void) {
		const {scene, bold: font, layout, copy} = screen;
		const t = copy.t;
		this.sessionConfig = sessionConfig;
		this.entity = new g.E({scene, parent: screen, width: layout.logicalWidth, height: layout.logicalHeight, touchable: true});
		new g.Sprite({scene, parent: this.entity, src: scene.asset.getImageById("titleSpace")});
		const logo: LayoutRect = layout.logoRect;
		const image: g.ImageAsset = scene.asset.getImageById("titleLogo");
		new g.Sprite({scene, parent: this.entity, src: image, x: logo.x, y: logo.y, width: logo.width, height: logo.height,
			srcWidth: image.width, srcHeight: image.height});
		const language = new ActionButton(this.entity, font, layout.languageButtonRect, t("日本語", "English"), layout.buttonFontSize);
		language.onPointUp.add(onLanguage);
		const menu: LayoutRect = layout.modeSelectionOverlayRect;
		const title: LayoutRect = menu.row(224, 40);
		label(this.entity, font, title, t("CPU DIFFICULTY", "CPUの強さ"), layout.statusFontSize, palette.muted);
		[menu.x, menu.right - 108].forEach((x: number): void => {
			new g.FilledRect({scene, parent: this.entity, x, y: title.y + title.height / 2, width: 108, height: 2, cssColor: palette.edge});
		});

		const rects: LayoutRect[] = [layout.easyDifficultyButtonRect, layout.normalDifficultyButtonRect, layout.hardDifficultyButtonRect];
		this.levels = this.difficulties.map((difficulty: CpuDifficulty, index: number): ActionButton => {
			const button = new ActionButton(this.entity, font, rects[index], formatCpuDifficulty(difficulty, copy), layout.statusFontSize);
			button.onPointDown.add((): void => {
				sessionConfig.cpuDifficulty = difficulty;
				this.updateSelection();
			});
			return button;
		});
		this.updateSelection();

		const cpu = new ActionButton(this.entity, font, layout.vsCpuButtonRect, t("VS CPU", "CPU対戦"), 34, "primary", "play");
		const local = new ActionButton(this.entity, font, layout.localTwoPlayerButtonRect,
			t("LOCAL 2P", "ふたりで対戦"), 29, "normal", "players");
		this.howToPlayButton = new ActionButton(this.entity, font, layout.howToPlayButtonRect,
			t("HOW TO PLAY", "遊び方"), 25, "normal", "book");
		cpu.onPointDown.add((): void => this.start(GameMode.VsCpu, onStart));
		local.onPointDown.add((): void => this.start(GameMode.LocalTwoPlayer, onStart));
		this.setup = new SetupView(this.entity, screen, sessionConfig);
	}

	/** 表示中は盤面へ入力を渡しません。 */
	get isVisible(): boolean {
		return this.visible;
	}

	/** 結果画面から前回の難易度を維持して再表示します。 */
	show(): void {
		this.visible = true;
		this.updateSelection();
		this.entity.show();
	}

	/** 選択モードを保存して既存のNew Gameへ進みます。 */
	private start(mode: GameMode, onStart: () => void): void {
		this.sessionConfig.gameMode = mode;
		this.visible = false;
		this.entity.hide();
		onStart();
	}

	/** 現在の難易度だけにチェックを付けます。 */
	private updateSelection(): void {
		this.levels.forEach((button: ActionButton, index: number): void => {
			button.setStyle(this.sessionConfig.cpuDifficulty === this.difficulties[index] ? "selected" : "normal");
		});
	}
}
