import {GameText} from "./language";
import {LayoutRect, ResponsiveLayout} from "./responsive_layout";

/** 同じ言語で表示する全レイヤーの親です。言語変更時に描画と更新をまとめて破棄できます。 */
export class GameScreen extends g.E {
	/** 比較・対戦・説明画面で共通の論理座標です。 */
	readonly layout: ResponsiveLayout;
	/** 本文のフォントです。 */
	readonly font: g.Font;
	/** 見出しと操作ボタンのフォントです。 */
	readonly bold: g.Font;
	/** この画面で使用する日英の文言です。 */
	readonly copy: GameText;

	/** フォントと画像は同じシーンのまま、表示ツリーだけを生成します。 */
	constructor(scene: g.Scene, layout: ResponsiveLayout, font: g.Font, bold: g.Font, copy: GameText) {
		super({scene, parent: scene, width: layout.logicalWidth, height: layout.logicalHeight});
		this.layout = layout;
		this.font = font;
		this.bold = bold;
		this.copy = copy;
	}
}

/** タイトル・対戦・ルールで共用する文字色と背景色です。 */
export const palette = {
	/** 深い宇宙色の下地です。 */
	space: "#060c24",
	/** 本文の背景です。 */
	panel: "#101e40",
	/** コントロールの地色です。 */
	control: "#192e57",
	/** 未選択の枠線です。 */
	edge: "#3a568b",
	/** 強いコントラストの本文です。 */
	white: "#f6fbff",
	/** 補助情報です。 */
	muted: "#b0c5e7",
	/** 選択や目標を示す色です。 */
	ice: "#64f5fc",
	/** 開始アクションと重要な数値です。 */
	gold: "#ffda53",
	/** 赤チームの識別色です。 */
	red: "#ff737f",
	/** 青チームの識別色です。 */
	blue: "#63caff"
};

/** 実フォントの字幅で整列し、環境差で長い場合は指定した列幅に収めます。 */
export function label(
	parent: g.E, font: g.Font, rect: LayoutRect, text: string, size: number,
	color: string = palette.white, align: "left" | "center" | "right" = "center"
): g.Label {
	return new g.Label({
		scene: parent.scene, parent, font, text, fontSize: size, textColor: color,
		x: rect.x, y: Math.round(rect.y + (rect.height - size) / 2),
		width: rect.width, widthAutoAdjust: false, maxWidth: rect.width, textAlign: align
	});
}

/** 文字または色が変わったときだけ描画キャッシュを作り直します。 */
export function setLabel(target: g.Label, text: string, color: string = target.textColor): void {
	if (target.text === text && target.textColor === color) return;
	target.text = text;
	target.textColor = color;
	target.invalidate();
}

/** 2点を回転矩形で結ぶ描画専用の線分です。座標と太さは論理pxです。 */
export function line(r: g.Renderer, x: number, y: number, x2: number, y2: number, width: number, color: string): void {
	const dx: number = x2 - x;
	const dy: number = y2 - y;
	const length: number = Math.sqrt(dx * dx + dy * dy);
	if (!length) return;
	r.save();
	r.translate(x, y);
	r.transform([dx / length, dy / length, -dy / length, dx / length, 0, 0]);
	r.fillRect(0, -width / 2, length, width, color);
	r.restore();
}

/** 照準と投球説明に共通の予測終点を、中抜きの菱形で示します。半径は論理pxです。 */
export function predictionEnd(r: g.Renderer, x: number, y: number, radius: number): void {
	line(r, x, y - radius, x + radius, y, 3, palette.white);
	line(r, x + radius, y, x, y + radius, 3, palette.white);
	line(r, x, y + radius, x - radius, y, 3, palette.white);
	line(r, x - radius, y, x, y - radius, 3, palette.white);
}

/** 角を落とした面を描きます。描画キャッシュ内でのみ使い、毎フレームの走査を避けます。 */
function plate(r: g.Renderer, x: number, y: number, width: number, height: number, cut: number, color: string): void {
	r.fillRect(x, y + cut, width, height - cut * 2, color);
	for (let dy: number = 0; dy < cut; ++dy) {
		const inset: number = cut - dy;
		r.fillRect(x + inset, y + dy, width - inset * 2, 1, color);
		r.fillRect(x + inset, y + height - dy - 1, width - inset * 2, 1, color);
	}
}

/** 操作ボタンと同じ角・縁取りを持つ静的な枠です。 */
export class Panel extends g.CacheableE {
	/** 背景色です。 */
	fill: string;
	/** 輪郭色です。 */
	edge: string;

	/** 指定した親の座標系で面を配置します。 */
	constructor(parent: g.E, rect: LayoutRect, fill: string = palette.panel, edge: string = palette.edge) {
		super({scene: parent.scene, parent, x: rect.x, y: rect.y, width: rect.width, height: rect.height});
		this.fill = fill;
		this.edge = edge;
	}

	/** 角を落とした輪郭を1枚の画像として保持します。 */
	renderCache(r: g.Renderer): void {
		const cut: number = this.height > 48 ? 12 : 6;
		plate(r, 0, 0, this.width, this.height, cut, this.edge);
		plate(r, 2, 2, this.width - 4, this.height - 4, cut - 1, this.fill);
	}
}

/** 選択・開始・通常操作を色と記号の両方で伝えるボタンの表現です。 */
type ButtonStyle = "normal" | "primary" | "selected" | "disabled";

/** ルール・得点詳細に共通の全画面入力ガード、見出し、閉じる操作です。 */
export class ModalFrame {
	/** 内容と操作の親です。 */
	readonly root: g.E;
	/** 表示ページやEndに応じて変わる表題です。 */
	readonly title: g.Label;

	/** 画面外周までタップを遮り、背面のHUDを誤操作しないようにします。 */
	constructor(screen: GameScreen, box: LayoutRect, close: LayoutRect, onClose: () => void) {
		const {scene, layout, bold, copy} = screen;
		const root = this.root = new g.E({scene, parent: screen, width: screen.width, height: screen.height, touchable: true});
		new g.FilledRect({scene, parent: root, width: root.width, height: root.height, cssColor: "#01051c", opacity: 0.86});
		new Panel(root, box, palette.space);
		new g.FilledRect({scene, parent: root, x: box.x + 32, y: box.y + 30, height: 40, width: 6, cssColor: palette.gold});
		const heading: LayoutRect = box.area(56, 12, close.x - box.x - 80, 72);
		this.title = label(root, bold, heading, "", layout.rulesTitleFontSize, palette.white, "left");
		new ActionButton(root, bold, close, copy.t("CLOSE", "閉じる"), layout.buttonFontSize).onPointDown.add(onClose);
		root.hide();
	}
}

/** 文字・装飾をまとめ、矩形全体が一つのタッチ対象になる操作要素です。 */
export class ActionButton extends Panel {
	/** ボタンに追従し、単独では入力を受けないラベルです。 */
	readonly caption: g.Label;
	/** 現在表示している装飾です。 */
	private style: ButtonStyle;
	/** 開始とヘルプの操作を文字以外でも示す記号です。 */
	private readonly icon: "play" | "players" | "book" | undefined;

	/** ラベルを含めて有効・無効の表示と入力を管理します。 */
	constructor(
		parent: g.E, font: g.Font, rect: LayoutRect, text: string, size: number,
		style: ButtonStyle = "normal", icon?: "play" | "players" | "book"
	) {
		super(parent, rect);
		this.icon = icon;
		this.caption = label(this, font, new LayoutRect(0, -2, this.width, this.height), text, size);
		this.setStyle(style);
		this.onPointDown.add((): void => {
			this.opacity = 0.78;
			this.modified();
		});
		this.onPointUp.add((): void => {
			this.opacity = this.style === "disabled" ? 0.45 : 1;
			this.modified();
		});
	}

	/** 選択変更時だけ文字領域と記号を同時に更新します。 */
	setStyle(style: ButtonStyle): void {
		if (style === this.style) return;
		this.style = style;
		this.touchable = style !== "disabled";
		this.opacity = this.touchable ? 1 : 0.45;
		const primary: boolean = style === "primary";
		const selected: boolean = style === "selected";
		this.fill = primary ? palette.gold : selected ? "#123f5e" : palette.control;
		this.edge = primary ? "#ff9826" : selected ? palette.ice : palette.edge;
		const left: number = this.icon ? 62 : selected ? 34 : 10;
		const right: number = this.icon ? 62 : primary ? 46 : 10;
		this.caption.x = left;
		this.caption.width = this.caption.maxWidth = this.width - left - right;
		this.caption.textColor = primary ? palette.space : selected ? palette.ice : palette.white;
		this.caption.invalidate();
		this.invalidate();
	}

	/** ボタン上部の光沢、開始の矢印、選択チェックを面と一緒にキャッシュします。 */
	renderCache(r: g.Renderer): void {
		super.renderCache(r);
		const y: number = this.height / 2;
		const primary: boolean = this.style === "primary";
		r.fillRect(13, 2, this.width - 26, 2, primary ? "#fff7a7" : "#375581");
		r.fillRect(13, this.height - 6, this.width - 26, 4, primary ? "#ffad24" : "#122043");
		if (this.icon) this.drawIcon(r, 39, y);
		if (this.style === "selected") {
			line(r, 12, y - 1, 19, y + 6, 4, this.caption.textColor);
			line(r, 17, y + 6, 29, y - 8, 4, this.caption.textColor);
		}
		if (primary) {
			for (let x: number = this.width - 44; x <= this.width - 30; x += 14) {
				line(r, x, y - 10, x + 10, y + 1, 5, palette.space);
				line(r, x + 10, y - 1, x, y + 10, 5, palette.space);
			}
		}
	}

	/** タイトル専用の再生・2人・本のピクトグラムをフォントに依存せず描きます。 */
	private drawIcon(r: g.Renderer, x: number, y: number): void {
		if (this.icon === "play") {
			for (let i: number = 0; i < 24; ++i) {
				const half: number = 14 - i * 0.56;
				r.fillRect(x - 10 + i, y - half, 1, half * 2, palette.space);
			}
		} else if (this.icon === "players") {
			[-1, 1].forEach((side: number): void => {
				const color: string = side < 0 ? palette.red : palette.blue;
				plate(r, x + side * 8 - 6, y - 13, 12, 12, 5, color);
				plate(r, x + side * 8 - 7, y + 1, 14, 12, 4, color);
			});
		} else {
			[-1, 1].forEach((side: number): void => {
				const edge: number = x + side * 14;
				line(r, x, y - 8, edge, y - 12, 3, palette.ice);
				line(r, edge, y - 13, edge, y + 9, 3, palette.ice);
				line(r, x, y + 12, edge, y + 8, 3, palette.ice);
			});
			line(r, x, y - 9, x, y + 13, 3, palette.ice);
		}
	}
}
