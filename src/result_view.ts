import {formatMatchResultForMode} from "./game_presentation";
import {GameMode} from "./game_session";
import {GameText} from "./language";
import {MatchController, MatchState, Player} from "./match_controller";
import {orb, setOrbType} from "./orb_view";
import {LayoutRect, ResponsiveLayout} from "./responsive_layout";
import {ActionButton, label, palette, Panel, setLabel} from "./ui";

/** Endの確定得点を列位置の固定された成績表へ表示します。 */
export class ResultView {
	/** 同じ設定で再戦する操作です。 */
	readonly rematchButton: ActionButton;
	/** モード選択へ戻る操作です。 */
	readonly changeModeButton: ActionButton;
	/** 次のエンドへ進む操作です。 */
	readonly nextEndButton: ActionButton;
	/** 非表示時にボタンもまとめて入力対象から外すルートです。 */
	private readonly root: g.E;
	/** チーム、エンド、勝敗の表示言語です。 */
	private readonly copy: GameText;
	/** エンド完了または試合の勝敗です。 */
	private readonly title: g.Label;
	/** 次のエンドの先手を案内します。 */
	private readonly starter: g.Label;
	/** End 1、End 2、Match totalの各チームの列です。 */
	private readonly rows: g.Label[][] = [];
	/** 得点表の見出しに使うRed・Blueの惑星です。 */
	private readonly icons: g.Sprite[] = [];

	/** 盤面中央を覆い、右側の得点内訳・ルールはいつでも開けるようにします。 */
	constructor(parent: g.E, bold: g.Font, layout: ResponsiveLayout, copy: GameText) {
		this.copy = copy;
		const t = copy.t;
		const scene: g.Scene = parent.scene;
		const root = this.root = new g.E({scene, parent});
		const board: LayoutRect = layout.boardRect;
		new g.FilledRect({scene, parent: root, x: board.x, y: board.y, width: board.width, height: board.height,
			cssColor: palette.space, opacity: 0.72, touchable: true});
		const box: LayoutRect = layout.resultOverlayRect;
		new Panel(root, box, palette.panel, palette.edge);
		this.title = label(root, bold, box.row(14, 68), "", 44, palette.gold);
		const table: LayoutRect = box.row(84, 238, 42);
		const teamWidth: number = Math.floor(table.width * 0.27);
		const firstColumn: number = table.width - teamWidth * 2;
		[Player.Red, Player.Blue].forEach((player: Player, index: number): void => {
			const x: number = firstColumn + index * teamWidth;
			this.icons.push(orb(root, 38, player, table.x + x + 26, table.y + 24));
			label(root, bold, table.area(x + 38, 0, teamWidth - 44, 46), t(player.toUpperCase(), player === Player.Red ? "赤" : "青"),
				layout.bodyFontSize, player === Player.Red ? palette.red : palette.blue);
		});
		[copy.end(1), copy.end(2), t("MATCH TOTAL", "合計得点")].forEach((name: string, index: number): void => {
			const row: LayoutRect = table.row(54 + index * 60, 58);
			const total: boolean = index === 2;
			if (total) new Panel(root, row, palette.control, palette.edge);
			label(root, bold, row.area(14, 0, firstColumn - 26, row.height), name,
				layout.bodyFontSize, total ? palette.gold : palette.muted, "left");
			this.rows.push([0, 1].map((column: number): g.Label => {
				const cell = row.area(firstColumn + teamWidth * column, 0, teamWidth, row.height);
				return label(root, bold, cell, "-", total ? 36 : 28, total ? palette.gold : palette.white);
			}));
		});
		this.starter = label(root, bold, box.row(326, 44), "", layout.bodyFontSize, palette.ice);
		this.nextEndButton = new ActionButton(root, bold, layout.nextEndButtonRect,
			t("NEXT END", "次のエンドへ"), layout.buttonFontSize, "primary");
		this.rematchButton = new ActionButton(root, bold, layout.rematchButtonRect, t("REMATCH", "もう一度"), layout.buttonFontSize, "primary");
		this.changeModeButton = new ActionButton(root, bold, layout.changeModeButtonRect, t("CHANGE MODE", "タイトルへ"), layout.buttonFontSize);
		root.hide();
	}

	/** 確定済みのEndだけを表示し、未実施のエンドには0点を付けません。 */
	update(match: MatchController, mode: GameMode): void {
		const next: boolean = match.state === MatchState.EndTransition;
		if (!next && match.state !== MatchState.MatchFinished) {
			this.root.hide();
			return;
		}
		if (this.root.visible()) return;
		setOrbType(this.icons[0], Player.Red, match.setup.red);
		setOrbType(this.icons[1], Player.Blue, match.setup.blue);
		const ends = match.endResults;
		for (let i: number = 0; i < match.endsPerMatch; ++i) {
			setLabel(this.rows[i][0], ends[i] ? String(ends[i].redScore) : "-");
			setLabel(this.rows[i][1], ends[i] ? String(ends[i].blueScore) : "-");
		}
		setLabel(this.rows[2][0], String(match.totalRedScore));
		setLabel(this.rows[2][1], String(match.totalBlueScore));
		if (next) {
			setLabel(this.title, this.copy.end(match.currentEndNumber) + this.copy.t(" COMPLETE", "終了"));
			const nextPlayer = match.currentEndStartingPlayer === Player.Red ? this.copy.t("BLUE", "青") : this.copy.t("RED", "赤");
			setLabel(this.starter, this.copy.t(nextPlayer + " STARTS NEXT END", "次のエンドは" + nextPlayer + "が先攻です"));
			this.nextEndButton.show();
			this.rematchButton.hide();
			this.changeModeButton.hide();
		} else {
			setLabel(this.title, formatMatchResultForMode(match.result!, mode, this.copy));
			setLabel(this.starter, this.copy.t("FINAL SCORE", "最終結果"));
			this.nextEndButton.hide();
			this.rematchButton.show();
			this.changeModeButton.show();
		}
		this.root.show();
	}
}
