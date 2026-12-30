import {GameText} from "./language";
import {Player} from "./match_controller";
import {MatchSetup, PlanetType} from "./match_setup";
import {orb} from "./orb_view";
import {OrbitScoreEvaluator} from "./orbit_score";
import {LayoutRect, ResponsiveLayout} from "./responsive_layout";
import {RuleLine, RuleLineStyle, RulePage, RuleSection, RulesContent} from "./rules_content";
import {RulesOverlayState} from "./rules_state";
import {Setting} from "./setting";
import {ActionButton, GameScreen, label, line, ModalFrame, palette, Panel, predictionEnd, setLabel} from "./ui";

/** 引っ張る方向と発射方向を示す模式図です。実機の予測や物理演算を呼びません。 */
class LaunchDiagram extends g.CacheableE {
	/** 同じ盤面用アセットをサンプルの投球にも使います。 */
	constructor(parent: g.E, rect: LayoutRect, bold: g.Font, size: number, type: PlanetType, copy: GameText) {
		super({scene: parent.scene, parent, x: rect.x, y: rect.y, width: rect.width, height: rect.height});
		const half: number = rect.width / 2;
		orb(this, 72, Player.Red, half, rect.height / 2, type);
		const captions = new LayoutRect(0, rect.height / 2 + 24, half - 64, 40);
		label(this, bold, captions, copy.t("PULL", "引く"), size, palette.muted);
		label(this, bold, captions.area(half + 64, 0, captions.width, captions.height), copy.t("LAUNCH", "投球"), size, palette.gold);
	}

	/** 左へドラッグすると右へ飛ぶ関係を、矢印と予測点で示します。 */
	renderCache(r: g.Renderer): void {
		const x: number = this.width / 2;
		const y: number = this.height / 2;
		[-1, 1].forEach((dir: number): void => {
			const color: string = dir < 0 ? palette.muted : palette.gold;
			const tip: number = x + dir * (x - 38);
			line(r, x + dir * 40, y, tip, y, 6, color);
			line(r, tip, y + 2, tip - dir * 18, y - 14, 6, color);
			line(r, tip, y - 2, tip - dir * 18, y + 14, 6, color);
		});
		const end: number = 11;
		for (let i: number = 1; i < end; ++i) {
			r.fillRect(x + i * 18 - 3, y - i * i * 0.65 - 3, 6, 6, palette.red);
		}
		predictionEnd(r, x + end * 18, y - end * end * 0.65, 9);
	}
}

/** 起動時と試合中で同じ本文と図を使い、ページ単位で切り替えるルール画面です。 */
export class RulesOverlayView {
	/** 進行停止とページ境界を管理する既存の状態です。 */
	private state: RulesOverlayState;
	/** 試合の採点基準から、選択年数に合わせた説明を作成します。 */
	private readonly evaluator: OrbitScoreEvaluator;
	/** 全面マスクと共通の閉じるボタンです。 */
	private readonly frame: ModalFrame;
	/** 前ページのボタンです。 */
	private readonly previous: ActionButton;
	/** 次ページのボタンです。 */
	private readonly next: ActionButton;
	/** 現在ページを示す表示です。 */
	private readonly page: g.Label;
	/** 開いたページだけ生成し、以後の再表示では再利用します。 */
	private readonly pages: g.E[] = [];
	/** 図解を作成したときの選択内容です。 */
	private setup: MatchSetup = new MatchSetup();
	/** 全画面共通の本文書体です。 */
	private readonly font: g.Font;
	/** 図解と見出し用の書体です。 */
	private readonly bold: g.Font;
	/** 本文と図解の領域です。 */
	private readonly layout: ResponsiveLayout;
	/** 図と本文で共有する言語です。 */
	private readonly copy: GameText;

	/** モーダルを閉じたときに背面へタップが漏れないよう、操作を枠内にまとめます。 */
	constructor(screen: GameScreen, evaluator: OrbitScoreEvaluator) {
		const {layout, font, bold, copy} = screen;
		this.copy = copy;
		this.layout = layout;
		this.font = font;
		this.bold = bold;
		this.evaluator = evaluator;
		this.state = new RulesOverlayState(RulesContent.createDefault(evaluator, this.setup.shotDurationSeconds, copy));
		this.frame = new ModalFrame(screen, layout.rulesOverlayRect, layout.rulesCloseButtonRect, (): void => this.close());
		const root = this.frame.root;
		this.previous = new ActionButton(root, bold, layout.rulesPreviousButtonRect, copy.t("PREV", "前へ"), layout.buttonFontSize);
		this.next = new ActionButton(root, bold, layout.rulesNextButtonRect, copy.t("NEXT", "次へ"), layout.buttonFontSize);
		this.page = label(root, bold, layout.rulesPageIndicatorRect, "", layout.rulesHeadingFontSize, palette.muted);
		this.previous.onPointDown.add((): void => {
			this.state.movePrevious();
			this.renderPage();
		});
		this.next.onPointDown.add((): void => {
			this.state.moveNext();
			this.renderPage();
		});
	}

	/** 表示中はアプリ側で試合とCPUの更新を停止します。 */
	get isVisible(): boolean {
		return this.state.isVisible;
	}

	/** どちらの入口からも先頭のページを表示します。 */
	show(setup: MatchSetup): void {
		if (this.setup !== setup) {
			this.pages.forEach((page): void => page.destroy());
			this.pages.length = 0;
			this.setup = setup;
			this.state = new RulesOverlayState(RulesContent.createDefault(this.evaluator, setup.shotDurationSeconds, this.copy));
		}
		this.state.show();
		this.renderPage();
		this.frame.root.show();
	}

	/** 台紙ごと閉じ、ゲーム画面へ操作を戻します。 */
	close(): void {
		this.state.close();
		this.frame.root.hide();
	}

	/** 本文・ヘッダー・操作可否を同時に切り替えます。 */
	private renderPage(): void {
		const state: RulesOverlayState = this.state;
		const index: number = state.pageIndex;
		if (!this.pages[index]) this.pages[index] = this.createPage(state.currentPage, index);
		this.pages.forEach((entity: g.E, i: number): void => {
			if (i === index) entity.show();
			else entity.hide();
		});
		setLabel(this.frame.title, state.currentPage.title);
		setLabel(this.page, state.pageIndicator);
		this.previous.setStyle(state.canMovePrevious ? "normal" : "disabled");
		this.next.setStyle(state.canMoveNext ? "primary" : "disabled");
	}

	/** 説明が長いページは小見出し単位で右段へ送り、ボタンとの重なりを防ぎます。 */
	private createPage(page: RulePage, index: number): g.E {
		const parent = this.frame.root;
		const root = new g.E({scene: parent.scene, parent});
		const left: LayoutRect = this.layout.rulesTextRect;
		const right: LayoutRect = this.layout.rulesFigureRect;
		new Panel(root, right, palette.panel);
		const inside: LayoutRect = right.row(18, right.height - 36, 22);
		if (index === 0) {
			this.sections(root, left, page.sections);
			this.drawOrder(root, inside);
		} else if (index === 1) {
			this.sections(root, left, page.sections.slice(0, 3));
			this.sections(root, inside, page.sections.slice(3));
		} else if (index === 2) {
			this.sections(root, left, page.sections.slice(0, 2));
			new LaunchDiagram(root, inside.row(0, 182), this.bold, this.layout.rulesBodyFontSize, this.setup.red, this.copy);
			this.sections(root, inside.row(196, inside.height - 196), page.sections.slice(2));
		} else {
			this.sections(root, left, page.sections.slice(0, 3));
			orb(root, 90, Player.Red, inside.x + 88, inside.y + 96, this.setup.red);
			orb(root, 90, Player.Blue, inside.right - 88, inside.y + 96, this.setup.blue);
			label(root, this.bold, inside.row(62, 64), this.copy.t("VS", "対"), this.layout.rulesTitleFontSize, palette.gold);
			this.sections(root, inside.row(200, inside.height - 200), page.sections.slice(3));
		}
		return root;
	}

	/** エンドごとの交互の投球順を、色と文字で読み取れるようにします。 */
	private drawOrder(root: g.E, area: LayoutRect): void {
		const count: number = Setting.ShotsPerPlayerPerEnd * 2;
		const column: number = area.width / count;
		label(root, this.bold, area.row(6, 42), this.copy.t("THROW ORDER", "投球順"), this.layout.rulesHeadingFontSize, palette.ice);
		[Player.Red, Player.Blue].forEach((first: Player, index: number): void => {
			const row: LayoutRect = area.row(68 + index * 192, 164);
			label(root, this.bold, row.row(0, 42), this.copy.end(index + 1), this.layout.rulesBodyFontSize, palette.gold);
			for (let i: number = 0; i < count; ++i) {
				const red: boolean = (i % 2 === 0) === (first === Player.Red);
				const x: number = Math.round(column * i);
				orb(root, 58, red ? Player.Red : Player.Blue, row.x + x + column / 2, row.y + 85,
					red ? this.setup.red : this.setup.blue);
				const name: string = this.copy.stone((red ? "R" : "B") + (Math.floor(i / 2) + 1));
				label(root, this.bold, row.area(x, 118, column, 34), name, this.layout.rulesBodyFontSize, red ? palette.red : palette.blue);
			}
		});
	}

	/** 列幅を超える説明を単語境界で折り返し、見出し込みの行数に合わせて縦の間隔を調整します。 */
	private sections(root: g.E, rect: LayoutRect, sections: RuleSection[]): void {
		const rows: RuleLine[][] = sections.map((section: RuleSection): RuleLine[] => {
			const result: RuleLine[] = [];
			section.lines.forEach((part: RuleLine): void => {
				const size: number = part.style === RuleLineStyle.Detail ? this.layout.rulesDetailFontSize : this.layout.rulesBodyFontSize;
				// 末尾の1語だけが次行に残らないよう、必要な行数で文字幅を均等に分けます。
				const width: number = this.font.measureText(part.text).width * size / this.font.size;
				const limit: number = rect.width * 1.04;
				const count: number = Math.max(1, Math.ceil(width / limit));
				if (count === 1) {
					result.push(part);
					return;
				}
				const target: number = width / count;
				let remaining: number = count;
				let text: string = "";
				part.text.split(" ").forEach((word: string): void => {
					const full: string = text ? text + " " + word : word;
					const before: number = this.font.measureText(text).width * size / this.font.size;
					const after: number = this.font.measureText(full).width * size / this.font.size;
					if (text && (after > limit || (remaining > 1 && (before + after) / 2 > target))) {
						result.push(new RuleLine(text, part.style));
						--remaining;
						text = word;
					} else {
						text = full;
					}
				});
				result.push(new RuleLine(text, part.style));
			});
			return result;
		});
		const count: number = rows.reduce((sum, lines): number => sum + 1 + lines.length, 0);
		const gap: number = 16;
		const step: number = Math.min(40, Math.floor((rect.height - gap * (sections.length - 1)) / count));
		let y: number = 0;
		sections.forEach((section: RuleSection, i: number): void => {
			label(root, this.bold, rect.row(y, step), section.title, this.layout.rulesHeadingFontSize, palette.ice, "left");
			y += step;
			rows[i].forEach((part: RuleLine): void => {
				const detail: boolean = part.style === RuleLineStyle.Detail;
				const size: number = detail ? this.layout.rulesDetailFontSize : this.layout.rulesBodyFontSize;
				const color: string = part.style === RuleLineStyle.Emphasis ? palette.gold : palette.white;
				label(root, this.font, rect.row(y, step), part.text, Math.min(size, step - 2), color, "left");
				y += step;
			});
			y += gap;
		});
	}
}
