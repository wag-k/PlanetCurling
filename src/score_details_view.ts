import {GameText} from "./language";
import {MatchController, Player} from "./match_controller";
import {orb, setOrbType} from "./orb_view";
import {LayoutRect} from "./responsive_layout";
import {RulesVisibility, ScoreDetailsOverlayState} from "./rules_state";
import {formatScoreDistanceAu, ScoreDetailKind, ScoreDetailRow, ScoreDetailsModel} from "./score_details";
import {GameScreen, label, ModalFrame, palette, Panel, setLabel} from "./ui";

/** 現在Endの投球を、位置誤差・速度ペナルティ・実効誤差・得点の順に比較する読み取り専用の表です。 */
export class ScoreDetailsOverlayView implements RulesVisibility {
	/** 背面の一時停止と共有する開閉状態です。 */
	private readonly state: ScoreDetailsOverlayState = new ScoreDetailsOverlayState();
	/** スコア内訳の読み取り元です。 */
	private readonly controller: MatchController;
	/** 表の見出しと行記号に使う言語です。 */
	private readonly copy: GameText;
	/** 背面を覆う共通の枠とタイトルです。 */
	private readonly frame: ModalFrame;
	/** 赤・青の各行で再利用するラベルです。 */
	private readonly rows: g.Label[][] = [];
	/** 各投球の持ち主と同じ並びの惑星です。 */
	private readonly icons: g.Sprite[] = [];

	/** 列の幅は見出しと数値で共通にし、チームごとの背景色だけを変えます。 */
	constructor(screen: GameScreen, controller: MatchController) {
		const {scene, layout, font, bold, copy} = screen;
		this.copy = copy;
		const t = copy.t;
		this.controller = controller;
		const box: LayoutRect = layout.scoreDetailsOverlayRect;
		this.frame = new ModalFrame(screen, box, layout.scoreDetailsCloseButtonRect, (): void => this.close());
		const root: g.E = this.frame.root;
		const table: LayoutRect = layout.scoreDetailsTableRect;
		const height: number = Math.floor(table.height / (controller.maximumShotsPerEnd + 1));
		const headings: string[] = copy.ja ? ["投球", "位置のずれ", "速度ペナルティ（AU）", "実効誤差", "得点"]
			: ["STONE", "POS ERR", "SPEED PEN. (AU eq.)", "EFFECTIVE", "PTS"];
		const columns: number[] = [0, 0.15, 0.35, 0.62, 0.85, 1].map((ratio: number): number => Math.round(table.width * ratio));
		/** 見出し行が0、1投目以降が1から始まるセルの表示矩形です。 */
		function cell(row: number, column: number): LayoutRect {
			return table.area(columns[column] + 6, row * height, columns[column + 1] - columns[column] - 12, height);
		}
		new Panel(root, table.row(0, height - 2), palette.control);
		headings.forEach((text: string, col: number): void => {
			label(root, bold, cell(0, col), text, layout.rulesHeadingFontSize, palette.ice);
		});
		for (let i: number = 0; i < controller.maximumShotsPerEnd; ++i) {
			const red: boolean = i < controller.shotsPerPlayerPerEnd;
			const color: string = red ? palette.red : palette.blue;
			const row: LayoutRect = table.row((i + 1) * height + 2, height - 4);
			new g.FilledRect({scene, parent: root, x: row.x, y: row.y, width: row.width, height: row.height,
				cssColor: red ? "#29182f" : "#10254a"});
			new g.FilledRect({scene, parent: root, x: row.x, y: row.y, width: 5, height: row.height, cssColor: color});
			this.icons.push(orb(root, 38, red ? Player.Red : Player.Blue, row.x + 36, row.y + row.height / 2));
			this.rows.push(headings.map((_, col: number): g.Label => {
				const key: boolean = col === 0 || col === headings.length - 1;
				return label(root, key ? bold : font, cell(i + 1, col), "", key ? layout.turnFontSize : layout.bodyFontSize,
					key ? color : palette.white);
			}));
		}
		label(root, bold, box.row(554, 40, 28),
			t("Effective error = position error + radial-speed penalty", "実効誤差 ＝ 位置のずれ ＋ 太陽に近づく・遠ざかる速度のペナルティ"),
			layout.rulesHeadingFontSize, palette.gold);
		label(root, font, box.row(596, 34, 28),
			t("The rings show position only. Scores use unrounded values.", "リングは位置だけの目安です。得点は表示用に丸める前の数値で決まります。"),
			layout.rulesBodyFontSize, palette.white);
		label(root, font, box.row(632, 32, 28),
			t("ABS = absorbed by the Sun (0 points)     /     - = no value", "吸収 ＝ 太陽に吸収（0点）　／　- ＝ 記録なし"),
			layout.rulesDetailFontSize, palette.muted);
	}

	/** 背面の更新を止めるかどうかを返します。 */
	get isVisible(): boolean {
		return this.state.isVisible;
	}

	/** 開いた時点で一度だけ既存の計算結果を読み取ります。 */
	show(): void {
		const model: ScoreDetailsModel = ScoreDetailsModel.fromMatchController(this.controller);
		setLabel(this.frame.title, this.copy.t("SCORE DETAILS", "得点の内訳") + "   /   " + this.copy.end(model.endNumber));
		model.rows.forEach((row: ScoreDetailRow, i: number): void => {
			const owner: Player = i < this.controller.shotsPerPlayerPerEnd ? Player.Red : Player.Blue;
			setOrbType(this.icons[i], owner, this.controller.planetFor(owner));
			this.formatRow(row).forEach((text: string, col: number): void => setLabel(this.rows[i][col], text));
		});
		this.state.show();
		this.frame.root.show();
	}

	/** 盤面や予測を作り直さずに表示を閉じます。 */
	close(): void {
		this.state.close();
		this.frame.root.hide();
	}

	/** 1 StoneのSI単位内訳を固定列のAU表記へ変換します。 */
	private formatRow(row: ScoreDetailRow): string[] {
		const id: string = this.copy.stone(row.stoneId);
		if (row.kind === ScoreDetailKind.Unreleased) return [id, "-", "-", "-", "-"];
		if (row.kind === ScoreDetailKind.Absorbed) return [id, this.copy.t("ABS", "吸収"), "-", "-", "0"];
		return [
			id,
			formatScoreDistanceAu(row.evaluation!.radialDistanceErrorMetres),
			formatScoreDistanceAu(row.evaluation!.radialVelocityPenaltyMetres),
			formatScoreDistanceAu(row.evaluation!.effectiveOrbitErrorMetres),
			String(row.points)
		];
	}
}
