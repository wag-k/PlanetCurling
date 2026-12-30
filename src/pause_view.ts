import {RulesVisibility} from "./rules_state";
import {ActionButton, GameScreen, label, palette, Panel} from "./ui";

/** 試合を中断し、再開または試合終了を選べる全面モーダルです。 */
export class PauseView implements RulesVisibility {
	/** 盤面やHUDへ中断中のタップを通さない背景です。 */
	private readonly root: g.E;

	/** 終了は明示的な選択に限定し、背景をタップしても試合を破棄しません。 */
	constructor(screen: GameScreen, onQuit: () => void) {
		const {scene, font, bold, layout, copy} = screen;
		const t = copy.t;
		const root = this.root = new g.E({scene, parent: screen, width: screen.width, height: screen.height, touchable: true});
		new g.FilledRect({scene, parent: root, width: root.width, height: root.height, cssColor: palette.space, opacity: 0.78});
		const box = layout.pauseOverlayRect;
		new Panel(root, box, palette.panel, palette.ice);
		label(root, bold, box.row(32, 74), t("GAME PAUSED", "試合を中断中"), layout.rulesTitleFontSize, palette.gold);
		label(root, font, box.row(114, 42, 32),
			t("Returning to the title ends this match.", "タイトルに戻ると、この試合には戻れません。"), layout.bodyFontSize);
		label(root, font, box.row(158, 42, 32),
			t("Your match settings will be kept.", "対戦設定は引き継がれます。"), layout.bodyFontSize, palette.muted);
		const resume = new ActionButton(root, bold, layout.resumeButtonRect, t("RESUME", "再開"), layout.turnFontSize, "primary");
		const quit = new ActionButton(root, bold, layout.quitButtonRect, t("QUIT TO TITLE", "試合を終了してタイトルへ"), layout.buttonFontSize);
		resume.onPointDown.add((): void => root.hide());
		quit.onPointUp.add((event: g.PointUpEvent): void => {
			// 押したあとで指をボタン外へ逃がした場合は終了しません。
			const x = event.point.x + event.startDelta.x;
			const y = event.point.y + event.startDelta.y;
			if (this.isVisible && x >= 0 && x < quit.width && y >= 0 && y < quit.height) {
				root.hide();
				onQuit();
			}
		});
		root.hide();
	}

	/** 表示中は既存のモーダル制御で物理・CPU・投球をすべて止めます。 */
	get isVisible(): boolean {
		return this.root.visible();
	}

	/** 中断を表示するだけで、途中の試合状態には触れません。 */
	show(): void {
		this.root.show();
	}
}
