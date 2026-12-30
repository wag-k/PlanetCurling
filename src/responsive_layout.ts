/** ブラウザ環境で参照する最小限のviewport情報です。headless実行では存在しません。 */
declare const window: {innerWidth: number; innerHeight: number};

/** 物理device viewportに応じたG5.1の表示モードです。論理解像度自体は変更しません。 */
export enum LayoutMode {
	/** PCや大きな横持ちtablet向けです。 */
	DesktopLandscape = "DesktopLandscape",
	/** Smartphoneや小型tabletの横持ち向けです。 */
	CompactLandscape = "CompactLandscape",
	/** 縦持ち端末向けです。 */
	Portrait = "Portrait"
}

/** Akashic非依存の論理座標矩形です。 */
export class LayoutRect {
	/** 左端の論理x座標です。 */
	readonly x: number;
	/** 上端の論理y座標です。 */
	readonly y: number;
	/** 論理幅です。 */
	readonly width: number;
	/** 論理高さです。 */
	readonly height: number;

	/** 位置と大きさから矩形を生成します。 */
	constructor(x: number, y: number, width: number, height: number) {
		this.x = x;
		this.y = y;
		this.width = width;
		this.height = height;
	}

	/** 右端の論理x座標を返します。 */
	get right(): number {
		return this.x + this.width;
	}

	/** 下端の論理y座標を返します。 */
	get bottom(): number {
		return this.y + this.height;
	}

	/** 親矩形を基準に、子要素の論理座標と幅・高さを指定します。 */
	area(x: number, y: number, width: number, height: number): LayoutRect {
		return new LayoutRect(this.x + x, this.y + y, width, height);
	}

	/** 左右へ同じ余白を取り、行全体を使うラベルやボタンの領域を返します。 */
	row(y: number, height: number, inset: number = 0): LayoutRect {
		return this.area(inset, y, this.width - inset * 2, height);
	}

	/** 指定矩形がこの矩形内へ収まる場合にtrueを返します。 */
	contains(other: LayoutRect): boolean {
		return other.x >= this.x && other.y >= this.y
			&& other.right <= this.right && other.bottom <= this.bottom;
	}
}

/** CSS pixel単位の実ブラウザviewportです。1280×720論理画面とは別の値です。 */
export class DeviceViewport {
	/** 実viewport幅（CSS px）です。 */
	readonly width: number;
	/** 実viewport高さ（CSS px）です。 */
	readonly height: number;

	/** 有効な正のviewportを生成します。 */
	constructor(width: number, height: number) {
		this.width = width;
		this.height = height;
	}

	/** 縦持ちの場合にtrueを返します。 */
	get isPortrait(): boolean {
		return this.height > this.width;
	}
}

/** 惑星比較とステージ選択を、スクロールせず同時に操作できる配置です。 */
export class SetupLayout {
	/** タイトルで現在の選択を示し、設定を開く領域です。 */
	readonly open: LayoutRect;
	/** 見出しと選び方の一行です。 */
	readonly header: LayoutRect;
	/** 1投のゲーム内年数を選ぶボタン列です。 */
	readonly years: LayoutRect;
	/** 比較項目の見出しです。 */
	readonly legend: LayoutRect;
	/** 惑星の比較列を横に並べる領域です。 */
	readonly planets: LayoutRect;
	/** ステージの見出しと説明欄です。 */
	readonly stageHint: LayoutRect;
	/** ステージ一覧の領域です。 */
	readonly stages: LayoutRect;
	/** 編集を破棄してタイトルに戻るボタンです。 */
	readonly cancel: LayoutRect;
	/** 編集中の設定を標準に戻すボタンです。 */
	readonly reset: LayoutRect;
	/** 選択中のチーム別プレビューです。 */
	readonly summary: LayoutRect;
	/** 設定を確定するボタンです。 */
	readonly apply: LayoutRect;

	/** 全体の余白・行間を確保し、横幅は列数から計算します。 */
	constructor(screen: LayoutRect, compact: boolean) {
		this.open = screen.area(screen.width - 556, screen.height - 146, 502, 100);
		const content = screen.row(0, screen.height, compact ? 24 : 32);
		this.header = content.row(0, 82);
		this.years = this.header.area(content.width - 384, 8, 384, 66);
		this.legend = content.area(0, 82, 174, 320);
		this.planets = content.area(180, 82, content.width - 180, 320);
		this.stageHint = content.row(408, 54);
		this.stages = content.row(464, 120);
		const footer = content.row(content.height - 104, 78);
		this.cancel = footer.area(0, 0, 168, footer.height);
		this.reset = footer.area(184, 0, 168, footer.height);
		this.summary = footer.area(370, 0, footer.width - 650, footer.height);
		this.apply = footer.area(footer.width - 260, 0, 260, footer.height);
	}

	/** 惑星・ステージに共通の余白で、指定の列を返します。 */
	column(area: LayoutRect, index: number, count: number): LayoutRect {
		const gap: number = 12;
		const step: number = (area.width + gap) / count;
		return area.area(index * step, 0, step - gap, area.height);
	}

	/** 数字・ゲージ・見出しを同じ高さに揃えます。 */
	stat(area: LayoutRect, index: number): LayoutRect {
		return area.row(112 + index * 38, 38);
	}

	/** 隣のチームに誤タップしにくいよう、各列の下を二分します。 */
	teamButton(card: LayoutRect, red: boolean): LayoutRect {
		return this.column(card.row(card.height - 80, 70, 10), red ? 0 : 1, 2);
	}
}

/**
 * 1280×720の論理解像度内で盤面・HUD・入力・描画寸法を一元管理します。
 * device viewportはモード選択だけに使用し、物理座標やゲームバランスへ影響させません。
 */
export class ResponsiveLayout {
	/** Akashic Gameの固定論理幅です。 */
	readonly logicalWidth: number;
	/** Akashic Gameの固定論理高さです。 */
	readonly logicalHeight: number;
	/** レイアウト選択に使用した実device viewportです。 */
	readonly deviceViewport: DeviceViewport;
	/** 判定済みの表示モードです。 */
	readonly mode: LayoutMode;
	/** 物理世界を描く正方形の盤面領域です。 */
	readonly boardRect: LayoutRect;
	/** 得点・ターン・操作をまとめる右側HUD領域です。 */
	readonly hudRect: LayoutRect;
	/** 論理画面全体です。 */
	readonly screenRect: LayoutRect;
	/** HUD内側の共通余白です。 */
	readonly margin: number;
	/** 盤面の左上に置くゲーム名です。 */
	readonly boardLogoRect: LayoutRect;
	/** ターン通知と重ならない盤面右上のステージ名です。 */
	readonly stageNameRect: LayoutRect;
	/** 盤面の下端に置く軌跡とリングの凡例です。 */
	readonly legendRect: LayoutRect;
	/** End番号と対戦モードの行です。 */
	readonly matchHeaderRect: LayoutRect;
	/** 試合の途中で中断メニューを開く操作領域です。 */
	readonly pauseButtonRect: LayoutRect;
	/** 中断中の説明と選択肢のパネルです。 */
	readonly pauseOverlayRect: LayoutRect;
	/** 中断時点から試合を再開します。 */
	readonly resumeButtonRect: LayoutRect;
	/** 進行中の試合だけを破棄してタイトルへ戻ります。 */
	readonly quitButtonRect: LayoutRect;
	/** Red / Blue得点を配置する領域です。 */
	readonly scoreRect: LayoutRect;
	/** TurnとShotを配置する領域です。 */
	readonly turnRect: LayoutRect;
	/** Simulation進捗を配置する領域です。 */
	readonly progressRect: LayoutRect;
	/** 各Stone状態を配置する領域です。 */
	readonly stoneStatusRect: LayoutRect;
	/** Prediction切替のタッチ領域です。 */
	readonly predictionButtonRect: LayoutRect;
	/** Trails切替のタッチ領域です。 */
	readonly trailsButtonRect: LayoutRect;
	/** Rules Overlayを開くHUDタッチ領域です。 */
	readonly rulesButtonRect: LayoutRect;
	/** 現在EndのStone別得点内訳を開くHUDタッチ領域です。 */
	readonly scoreDetailsButtonRect: LayoutRect;
	/** 試合終了時に盤面中央へ置くoverlay領域です。 */
	readonly resultOverlayRect: LayoutRect;
	/** Result overlay内のRematchタッチ領域です。 */
	readonly rematchButtonRect: LayoutRect;
	/** Result overlay内のMode変更タッチ領域です。 */
	readonly changeModeButtonRect: LayoutRect;
	/** EndTransition overlayから次Endを開始するタッチ領域です。 */
	readonly nextEndButtonRect: LayoutRect;
	/** 右側のメインアートを避けた左側の操作領域です。 */
	readonly modeSelectionOverlayRect: LayoutRect;
	/** タイトルロゴの透過余白込みの配置領域です。 */
	readonly logoRect: LayoutRect;
	/** 日本語と英語を切り替えるタイトルのボタンです。 */
	readonly languageButtonRect: LayoutRect;
	/** Mode SelectionのVs CPU開始タッチ領域です。 */
	readonly vsCpuButtonRect: LayoutRect;
	/** Mode SelectionのEasy難易度タッチ領域です。 */
	readonly easyDifficultyButtonRect: LayoutRect;
	/** Mode SelectionのNormal難易度タッチ領域です。 */
	readonly normalDifficultyButtonRect: LayoutRect;
	/** Mode SelectionのHard難易度タッチ領域です。 */
	readonly hardDifficultyButtonRect: LayoutRect;
	/** Mode SelectionのLocal 2P開始タッチ領域です。 */
	readonly localTwoPlayerButtonRect: LayoutRect;
	/** Mode SelectionからRules Overlayを開くタッチ領域です。 */
	readonly howToPlayButtonRect: LayoutRect;
	/** タイトルから開く惑星・ステージの比較画面です。 */
	readonly setup: SetupLayout;
	/** 論理画面内へ収めるRules Overlay panelです。 */
	readonly rulesOverlayRect: LayoutRect;
	/** Rules本文を配置するpanel内領域です。 */
	readonly rulesContentRect: LayoutRect;
	/** 基本説明を表示する左段です。 */
	readonly rulesTextRect: LayoutRect;
	/** 右段の図解または得点計算の補足欄です。 */
	readonly rulesFigureRect: LayoutRect;
	/** Rules Overlayを閉じるタッチ領域です。 */
	readonly rulesCloseButtonRect: LayoutRect;
	/** Rulesの前pageへ戻るタッチ領域です。 */
	readonly rulesPreviousButtonRect: LayoutRect;
	/** Rulesの次pageへ進むタッチ領域です。 */
	readonly rulesNextButtonRect: LayoutRect;
	/** Rulesのpage indicatorを中央表示する領域です。 */
	readonly rulesPageIndicatorRect: LayoutRect;
	/** Score Detailsの全画面modal panelです。 */
	readonly scoreDetailsOverlayRect: LayoutRect;
	/** Score Detailsの6 Stone表を配置する領域です。 */
	readonly scoreDetailsTableRect: LayoutRect;
	/** Score Detailsを閉じる大型タッチ領域です。 */
	readonly scoreDetailsCloseButtonRect: LayoutRect;
	/** 短時間のTurn通知を置く盤面内領域です。 */
	readonly turnOverlayRect: LayoutRect;
	/** Score表示の論理font sizeです。 */
	readonly scoreFontSize: number;
	/** Turn表示の論理font sizeです。 */
	readonly turnFontSize: number;
	/** Shot・進捗表示の論理font sizeです。 */
	readonly bodyFontSize: number;
	/** Stone状態表示の論理font sizeです。 */
	readonly statusFontSize: number;
	/** Button表示の論理font sizeです。 */
	readonly buttonFontSize: number;
	/** Rules page titleの論理font sizeです。 */
	readonly rulesTitleFontSize: number;
	/** Rules section headingの論理font sizeです。 */
	readonly rulesHeadingFontSize: number;
	/** Rules基本説明の論理font sizeです。 */
	readonly rulesBodyFontSize: number;
	/** Rules詳細説明の論理font sizeです。 */
	readonly rulesDetailFontSize: number;
	/** activeStoneだけに使う透明タッチ領域の一辺です。 */
	readonly stoneTouchTargetSize: number;
	/** 惑星の透明な縁を含む描画サイズ（論理px）です。 */
	readonly stoneSpriteSize: number;
	/** コロナを含めた太陽の描画サイズ（論理px）です。 */
	readonly sunSpriteSize: number;
	/** 盤面のリング注釈に使用する文字サイズ（論理px）です。 */
	readonly ringFontSize: number;
	/** Launch GuideをStoneから離して開始する距離です。 */
	readonly launchGuideStartOffset: number;
	/** Launch Guideの最小長です。 */
	readonly launchGuideMinimumLength: number;
	/** Launch Guideの最大長です。 */
	readonly launchGuideMaximumLength: number;
	/** Launch Guide本線の描画幅です。 */
	readonly launchGuideWidth: number;
	/** Launch Guide終端markerの一辺です。 */
	readonly launchGuideEndpointSize: number;
	/** Prediction点の一辺です。sampling間隔は変更しません。 */
	readonly predictionDotSize: number;
	/** Actual Trailの線幅です。 */
	readonly trailWidth: number;
	/** Target Orbitの基準dot sizeへ加算する値です。 */
	readonly targetOrbitDotBoost: number;
	/** Smartphone portraitで入力を覆う案内が必要な場合にtrueです。 */
	readonly shouldBlockForPortrait: boolean;

	/** 判定済み値から不変のレイアウトを生成します。 */
	private constructor(
		logicalWidth: number,
		logicalHeight: number,
		deviceViewport: DeviceViewport,
		mode: LayoutMode
	) {
		this.logicalWidth = logicalWidth;
		this.logicalHeight = logicalHeight;
		this.deviceViewport = deviceViewport;
		this.mode = mode;
		this.screenRect = new LayoutRect(0, 0, logicalWidth, logicalHeight);
		const boardSize: number = Math.min(logicalWidth, logicalHeight);
		this.boardRect = new LayoutRect(0, 0, boardSize, boardSize);
		this.hudRect = new LayoutRect(boardSize, 0, logicalWidth - boardSize, logicalHeight);
		const compact: boolean = mode !== LayoutMode.DesktopLandscape;
		this.margin = compact ? 24 : 28;
		const contentX: number = this.hudRect.x + this.margin;
		const contentWidth: number = this.hudRect.width - this.margin * 2;
		this.boardLogoRect = this.boardRect.area(18, 10, 202, 83);
		this.stageNameRect = this.boardRect.area(boardSize - 216, 16, 198, 48);
		this.legendRect = this.boardRect.row(boardSize - 94, 78, this.margin);
		const pauseWidth: number = 122;
		this.matchHeaderRect = new LayoutRect(contentX, 14, contentWidth - pauseWidth - 14, 44);
		this.pauseButtonRect = new LayoutRect(contentX + contentWidth - pauseWidth, 4, pauseWidth, 64);
		const pause = this.pauseOverlayRect = new LayoutRect((logicalWidth - 700) / 2, (logicalHeight - 356) / 2, 700, 356);
		this.resumeButtonRect = pause.area(36, 228, 248, 86);
		this.quitButtonRect = pause.area(304, 228, pause.width - 340, 86);
		this.scoreRect = new LayoutRect(contentX, 74, contentWidth, 154);
		this.turnRect = new LayoutRect(contentX, 243, contentWidth, 54);
		this.progressRect = new LayoutRect(contentX, 300, contentWidth, 60);
		this.stoneStatusRect = new LayoutRect(contentX, 382, contentWidth, 112);
		const buttonGap: number = 12;
		const buttonWidth: number = (contentWidth - buttonGap) / 2;
		const buttonHeight: number = compact ? 72 : 68;
		this.predictionButtonRect = new LayoutRect(contentX, 518, buttonWidth, buttonHeight);
		this.trailsButtonRect = new LayoutRect(contentX + buttonWidth + buttonGap, 518, buttonWidth, buttonHeight);
		this.scoreDetailsButtonRect = new LayoutRect(contentX, 606, buttonWidth, buttonHeight);
		this.rulesButtonRect = new LayoutRect(contentX + buttonWidth + buttonGap, 606, buttonWidth, buttonHeight);
		this.resultOverlayRect = new LayoutRect(
			this.boardRect.x + (this.boardRect.width - 620) / 2,
			this.boardRect.y + (this.boardRect.height - 500) / 2,
			620,
			500
		);
		this.rematchButtonRect = new LayoutRect(
			this.resultOverlayRect.x + 45,
			this.resultOverlayRect.y + 390,
			250,
			80
		);
		this.changeModeButtonRect = new LayoutRect(
			this.resultOverlayRect.x + 325,
			this.resultOverlayRect.y + 390,
			250,
			80
		);
		this.nextEndButtonRect = new LayoutRect(
			this.resultOverlayRect.x + 180,
			this.resultOverlayRect.y + 390,
			260,
			80
		);
		this.modeSelectionOverlayRect = new LayoutRect(54, 24, 444, logicalHeight - 48);
		const menu: LayoutRect = this.modeSelectionOverlayRect;
		this.logoRect = menu.area(-24, 0, 504, 206);
		this.languageButtonRect = this.screenRect.area(548, 28, 184, 70);
		const levelWidth: number = (menu.width - 2 * buttonGap) / 3;
		this.easyDifficultyButtonRect = menu.area(0, 276, levelWidth, 68);
		this.normalDifficultyButtonRect = menu.area(levelWidth + buttonGap, 276, levelWidth, 68);
		this.hardDifficultyButtonRect = menu.area((levelWidth + buttonGap) * 2, 276, levelWidth, 68);
		this.vsCpuButtonRect = menu.row(366, 88);
		this.localTwoPlayerButtonRect = menu.row(478, 78);
		this.howToPlayButtonRect = menu.row(578, 72);
		this.setup = new SetupLayout(this.screenRect, compact);
		const modal = new LayoutRect(32, 16, logicalWidth - 64, logicalHeight - 32);
		this.rulesOverlayRect = modal;
		this.rulesContentRect = modal.row(100, modal.height - 202, 32);
		const content: LayoutRect = this.rulesContentRect;
		const firstWidth: number = Math.floor(content.width * 0.55);
		this.rulesTextRect = content.area(0, 0, firstWidth, content.height);
		this.rulesFigureRect = content.area(firstWidth + 24, 0, content.width - firstWidth - 24, content.height);
		this.rulesCloseButtonRect = modal.area(modal.width - 180, 14, 148, 70);
		const navY: number = modal.height - 86;
		this.rulesPreviousButtonRect = modal.area(32, navY, 204, 70);
		this.rulesNextButtonRect = modal.area(modal.width - 236, navY, 204, 70);
		this.rulesPageIndicatorRect = modal.area(modal.width / 2 - 100, navY, 200, 70);
		this.scoreDetailsOverlayRect = modal;
		this.scoreDetailsTableRect = modal.row(102, 434, 32);
		this.scoreDetailsCloseButtonRect = this.rulesCloseButtonRect;
		this.turnOverlayRect = this.boardRect.area(224, 16, 272, 48);
		this.scoreFontSize = compact ? 50 : 48;
		this.turnFontSize = compact ? 30 : 28;
		this.bodyFontSize = compact ? 25 : 23;
		this.statusFontSize = compact ? 23 : 21;
		this.buttonFontSize = compact ? 25 : 23;
		this.rulesTitleFontSize = compact ? 38 : 36;
		this.rulesHeadingFontSize = compact ? 25 : 24;
		this.rulesBodyFontSize = compact ? 24 : 22;
		this.rulesDetailFontSize = compact ? 22 : 20;
		this.stoneTouchTargetSize = compact ? 128 : 112;
		this.stoneSpriteSize = compact ? 48 : 42;
		this.sunSpriteSize = compact ? 60 : 56;
		this.ringFontSize = compact ? 20 : 18;
		this.launchGuideStartOffset = compact ? 34 : 29;
		this.launchGuideMinimumLength = compact ? 72 : 52;
		this.launchGuideMaximumLength = compact ? 220 : 180;
		this.launchGuideWidth = compact ? 7 : 5;
		this.launchGuideEndpointSize = compact ? 14 : 10;
		this.predictionDotSize = compact ? 6 : 4;
		this.trailWidth = compact ? 4 : 3;
		this.targetOrbitDotBoost = compact ? 2 : 1;
		this.shouldBlockForPortrait = mode === LayoutMode.Portrait
			&& Math.min(deviceViewport.width, deviceViewport.height) < 600;
	}

	/** 論理解像度と実viewportから3種類のレイアウトモードを計算します。 */
	static calculate(
		logicalWidth: number,
		logicalHeight: number,
		viewportWidth: number,
		viewportHeight: number
	): ResponsiveLayout {
		if (logicalWidth <= 0 || logicalHeight <= 0 || viewportWidth <= 0 || viewportHeight <= 0) {
			throw new Error("layout dimensions must be positive.");
		}
		const viewport: DeviceViewport = new DeviceViewport(viewportWidth, viewportHeight);
		let mode: LayoutMode;
		if (viewport.isPortrait) {
			mode = LayoutMode.Portrait;
		} else if (viewportWidth < 1024 || viewportHeight < 600) {
			mode = LayoutMode.CompactLandscape;
		} else {
			mode = LayoutMode.DesktopLandscape;
		}
		return new ResponsiveLayout(logicalWidth, logicalHeight, viewport, mode);
	}

	/** activeStone中心から、盤面内へclampした大型透明タッチ矩形を返します。 */
	calculateStoneTouchTarget(centerX: number, centerY: number): LayoutRect {
		const halfSize: number = this.stoneTouchTargetSize / 2;
		const x: number = Math.max(
			this.boardRect.x,
			Math.min(this.boardRect.right - this.stoneTouchTargetSize, centerX - halfSize)
		);
		const y: number = Math.max(
			this.boardRect.y,
			Math.min(this.boardRect.bottom - this.stoneTouchTargetSize, centerY - halfSize)
		);
		return new LayoutRect(x, y, this.stoneTouchTargetSize, this.stoneTouchTargetSize);
	}
}

/** 回転監視では、論理解像度と実viewportが同じ間は前回のレイアウトを再利用します。 */
export function calculateCurrentLayout(logicalWidth: number, logicalHeight: number, previous?: ResponsiveLayout): ResponsiveLayout {
	const browserAvailable: boolean = typeof window !== "undefined"
		&& window.innerWidth > 0 && window.innerHeight > 0;
	const width: number = browserAvailable ? window.innerWidth : logicalWidth;
	const height: number = browserAvailable ? window.innerHeight : logicalHeight;
	if (previous && previous.logicalWidth === logicalWidth && previous.logicalHeight === logicalHeight
		&& previous.deviceViewport.width === width && previous.deviceViewport.height === height) return previous;
	return ResponsiveLayout.calculate(logicalWidth, logicalHeight, width, height);
}
