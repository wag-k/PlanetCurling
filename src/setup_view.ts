import {GameSessionConfig} from "./game_session";
import {Player} from "./match_controller";
import {MatchSetup, PlanetType, planetTypes, Stage, stages} from "./match_setup";
import {asteroid, orb, OrbHalo, setOrbType} from "./orb_view";
import {LayoutRect, ResponsiveLayout, SetupLayout} from "./responsive_layout";
import {Setting} from "./setting";
import {ActionButton, label, line, palette, Panel, setLabel} from "./ui";

/** タイトルで現在の組み合わせを示す、設定画面への入口です。 */
class SetupButton extends Panel {
	/** タイトル用のRedの惑星です。 */
	private readonly red: g.Sprite;
	/** タイトル用のBlueの惑星です。 */
	private readonly blue: g.Sprite;
	/** 適用済みのステージ名です。 */
	private readonly stage: g.Label;
	/** 適用済みの1投の長さです。 */
	private readonly years: g.Label;

	/** チーム色はゲーム中と同じ縁で示します。 */
	constructor(parent: g.E, font: g.Font, rect: LayoutRect) {
		super(parent, rect, palette.panel, palette.ice);
		this.touchable = true;
		const face = (owner: Player, x: number): g.Sprite => {
			const halo = new OrbHalo(this, 54, owner);
			halo.moveTo(x, this.height / 2);
			return orb(this, 54, owner, x, this.height / 2);
		};
		this.red = face(Player.Red, 52);
		this.blue = face(Player.Blue, 118);
		const text = new LayoutRect(172, 10, rect.width - 230, 80);
		label(this, font, text.row(0, 42), "MATCH SETTINGS", 28, palette.white, "left");
		this.stage = label(this, font, text.area(0, 42, text.width - 82, 34), "", 21, palette.ice, "left");
		this.years = label(this, font, text.area(text.width - 78, 42, 78, 34), "", 21, palette.gold, "right");
	}

	/** 設定を適用したときだけサムネイルとステージを更新します。 */
	refresh(setup: MatchSetup): void {
		setOrbType(this.red, Player.Red, setup.red);
		setOrbType(this.blue, Player.Blue, setup.blue);
		setLabel(this.stage, setup.stage.name);
		setLabel(this.years, setup.shotYears + " YR");
	}

	/** タップで別画面が開くことを示す矢印です。 */
	renderCache(r: g.Renderer): void {
		super.renderCache(r);
		const x: number = this.width - 36;
		const y: number = this.height / 2;
		line(r, x - 6, y - 12, x + 6, y + 1, 5, palette.ice);
		line(r, x + 6, y - 1, x - 6, y + 12, 5, palette.ice);
	}
}

/** 太陽と実際の初期配置を縮めた岩で各ステージの違いを示します。 */
class StageButton extends Panel {
	/** 選択中は文字色とチェックも変え、輪郭だけに頼らないようにします。 */
	private readonly title: g.Label;
	/** 共有ステージの選択状態です。 */
	private selected: boolean = false;

	/** 太陽の絵の大小はこの見本だけの質量の目安です。 */
	constructor(parent: g.E, font: g.Font, rect: LayoutRect, stage: Stage, size: number) {
		super(parent, rect);
		this.touchable = true;
		const center: number = 51;
		const half: number = this.height / 2;
		const sunSize: number = stage.belt.length ? 42 : Math.round(62 * Math.sqrt(stage.sunMass));
		orb(this, sunSize, undefined, center, half);
		stage.belt.forEach(([distance, degrees], i): void => {
			const angle: number = degrees * Math.PI / 180;
			const radius: number = 22 + 8 * distance;
			asteroid(this, 18, i, center + radius * Math.cos(angle), half + radius * Math.sin(angle));
		});
		const text = new LayoutRect(100, 18, rect.width - 114, 84);
		this.title = label(this, font, text.row(0, 42), stage.name, size, palette.white, "left");
		const mass: string = "Sun mass " + stage.sunMass.toFixed(1) + "x";
		label(this, font, text.row(42, 36), mass, size - 1, palette.muted, "left");
	}

	/** 更新のあったカードだけ再描画します。 */
	select(selected: boolean): void {
		if (this.selected === selected) return;
		this.selected = selected;
		this.edge = selected ? palette.ice : palette.edge;
		this.fill = selected ? "#123f5e" : palette.panel;
		setLabel(this.title, this.title.text, selected ? palette.ice : palette.white);
		this.invalidate();
	}

	/** 選択したカードの右上にチェックを描きます。 */
	renderCache(r: g.Renderer): void {
		super.renderCache(r);
		if (!this.selected) return;
		const x: number = this.width - 22;
		line(r, x - 8, 16, x, 24, 4, palette.ice);
		line(r, x - 2, 24, x + 9, 11, 4, palette.ice);
	}
}

/** タイトルに重ねる比較画面です。適用するまでセッションの状態を変更しません。 */
export class SetupView {
	/** 背面のモード選択を遮る全面の入力領域です。 */
	private readonly root: g.E;
	/** タイトル上の選択サマリーです。 */
	private readonly open: SetupButton;
	/** チーム別の割当ボタンを惑星の列順に保持します。 */
	private readonly assignments: Array<[ActionButton, ActionButton]> = [];
	/** ステージ選択ボタンです。 */
	private readonly cards: StageButton[] = [];
	/** 全ステージで共通の進行年数ボタンです。 */
	private readonly years: ActionButton[] = [];
	/** 選んだステージで何が変わるかを説明します。 */
	private readonly hint: g.Label;
	/** 確定前に確認できるチームと種類の組み合わせです。 */
	private readonly summary: g.Label[] = [];
	/** キャンセル可能な編集中の選択です。 */
	private draft: MatchSetup;

	/** 比較と決定を一画面で行い、対戦開始は従来のモードボタンに任せます。 */
	constructor(parent: g.E, font: g.Font, layout: ResponsiveLayout, session: GameSessionConfig) {
		const scene = parent.scene;
		const areas = layout.setup;
		this.open = new SetupButton(parent, font, areas.open);
		this.open.refresh(session.setup);
		const root = this.root = new g.E({scene, parent, width: parent.width, height: parent.height, touchable: true});
		new g.Sprite({scene, parent: root, src: scene.asset.getImageById("titleSpace")});
		new g.FilledRect({scene, parent: root, width: parent.width, height: parent.height, cssColor: palette.space, opacity: 0.85});
		const header = areas.header;
		label(root, font, header.area(0, 0, 460, header.height), "MATCH SETTINGS", layout.rulesTitleFontSize, palette.white, "left");
		label(root, font, header.area(460, 0, header.width - areas.years.width - 484, header.height),
			"YEARS PER SHOT", layout.bodyFontSize, palette.gold, "right");
		Setting.ShotYearOptions.forEach((years, i): void => {
			const area = areas.column(areas.years, i, Setting.ShotYearOptions.length);
			const button = new ActionButton(root, font, area, String(years), layout.turnFontSize);
			button.onPointDown.add((): void => this.select(this.draft.withChanges({shotYears: years})));
			this.years.push(button);
		});

		const legend = areas.legend;
		label(root, font, legend.row(24, 34), "RELATIVE TO", layout.statusFontSize, palette.muted, "left");
		label(root, font, legend.row(56, 36), "CLASSIC", layout.bodyFontSize, palette.gold, "left");
		["Mass", "Hit radius", "Launch speed"].forEach((name, i): void => {
			label(root, font, areas.stat(legend, i), name, layout.bodyFontSize, palette.white, "left");
		});
		label(root, font, legend.row(240, 70), "ASSIGN TO", layout.statusFontSize, palette.muted, "left");
		planetTypes.forEach((type, i): void => this.addPlanet(font, layout, type, i));

		const strip = areas.stageHint;
		label(root, font, strip.area(0, 0, 158, strip.height), "STAGE", layout.turnFontSize, palette.gold, "left");
		this.hint = label(root, font, strip.area(180, 0, strip.width - 180, strip.height), "",
			layout.bodyFontSize, palette.white, "left");
		stages.forEach((stage, i): void => {
			const rect = areas.column(areas.stages, i, stages.length);
			const button = new StageButton(root, font, rect, stage, layout.statusFontSize);
			button.onPointDown.add((): void => this.select(this.draft.withChanges({stage})));
			this.cards.push(button);
		});
		[palette.red, palette.blue].forEach((color, i): void => {
			const rect = areas.column(areas.summary, i, 2);
			this.summary.push(label(root, font, rect, "", layout.bodyFontSize, color));
		});
		const cancel = new ActionButton(root, font, areas.cancel, "CANCEL", layout.buttonFontSize);
		const reset = new ActionButton(root, font, areas.reset, "RESET", layout.buttonFontSize);
		const apply = new ActionButton(root, font, areas.apply, "APPLY", layout.turnFontSize, "primary");
		cancel.onPointDown.add((): void => root.hide());
		reset.onPointDown.add((): void => this.select(new MatchSetup()));
		apply.onPointDown.add((): void => {
			session.setup = this.draft;
			this.open.refresh(this.draft);
			root.hide();
		});
		this.open.onPointDown.add((): void => {
			this.select(session.setup);
			root.show();
		});
		root.hide();
	}

	/** タブレット縦持ち案内が操作領域に重ならないようにします。 */
	get isVisible(): boolean {
		return this.root.visible();
	}

	/** 基準の1.0倍が全項目で同じ位置になるよう、共通の2倍目盛りで示します。 */
	private addPlanet(font: g.Font, layout: ResponsiveLayout, type: PlanetType, index: number): void {
		const areas: SetupLayout = layout.setup;
		const card: LayoutRect = areas.column(areas.planets, index, planetTypes.length);
		const root: g.E = this.root;
		new Panel(root, card);
		const color = [palette.gold, "#70f3ca", "#ff9364", "#c4a7ff"][index];
		if (type === planetTypes[0]) {
			orb(root, 56, Player.Red, card.x + 43, card.y + 45);
			orb(root, 56, Player.Blue, card.x + 74, card.y + 69);
		} else {
			orb(root, 82, Player.Red, card.x + 56, card.y + 56, type);
		}
		label(root, font, card.area(108, 10, card.width - 122, 92), type.name, layout.buttonFontSize, color);
		[type.mass, type.radius, type.speed].forEach((value, i): void => {
			const row = areas.stat(card, i);
			const x = row.x + 18;
			const y = row.y + row.height / 2;
			const width = row.width - 112;
			const scene = root.scene;
			new g.FilledRect({scene, parent: root, x, y: y - 5, width, height: 10, cssColor: palette.control});
			new g.FilledRect({scene, parent: root, x, y: y - 5, width: width * value / 2, height: 10, cssColor: color});
			new g.FilledRect({scene, parent: root, x: x + width / 2, y: y - 9, width: 2, height: 18, cssColor: palette.white});
			label(root, font, row.area(row.width - 86, 0, 66, row.height),
				value.toFixed(1) + "x", layout.bodyFontSize, palette.white, "right");
		});
		const red = new ActionButton(root, font, areas.teamButton(card, true), "RED", layout.statusFontSize);
		const blue = new ActionButton(root, font, areas.teamButton(card, false), "BLUE", layout.statusFontSize);
		red.onPointDown.add((): void => this.select(this.draft.withChanges({red: type})));
		blue.onPointDown.add((): void => this.select(this.draft.withChanges({blue: type})));
		this.assignments.push([red, blue]);
	}

	/** 赤と青が同じ惑星を選んでも両方のチェックを残します。 */
	private select(setup: MatchSetup): void {
		this.draft = setup;
		this.years.forEach((button, i): void => button.setStyle(setup.shotYears === Setting.ShotYearOptions[i] ? "selected" : "normal"));
		this.assignments.forEach(([red, blue], i): void => {
			this.tint(red, setup.red === planetTypes[i], palette.red);
			this.tint(blue, setup.blue === planetTypes[i], palette.blue);
		});
		this.cards.forEach((button, i): void => button.select(setup.stage === stages[i]));
		setLabel(this.summary[0], "RED  /  " + setup.red.name);
		setLabel(this.summary[1], "BLUE  /  " + setup.blue.name);
		const stage: Stage = setup.stage;
		const hint: string = stage.belt.length ? stage.belt.length + " orbiting rocks deflect shots and never score."
			: stage.sunMass < 1 ? "A lighter Sun bends your shots less. Try a shorter pull."
				: stage.sunMass > 1 ? "A heavier Sun bends your shots more. Try a longer pull."
					: "Standard Sun mass and no obstacles.";
		setLabel(this.hint, hint);
	}

	/** 非選択時も文字色でチームを示し、割り当て中のボタンを塗りつぶします。 */
	private tint(button: ActionButton, active: boolean, color: string): void {
		button.setStyle(active ? "selected" : "normal");
		button.fill = active ? color : palette.control;
		button.edge = active ? color : palette.edge;
		setLabel(button.caption, button.caption.text, active ? palette.space : color);
		button.invalidate();
	}
}
