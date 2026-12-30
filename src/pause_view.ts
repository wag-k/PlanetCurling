import {ResponsiveLayout} from "./responsive_layout";
import {RulesVisibility} from "./rules_state";
import {ActionButton, label, palette, Panel} from "./ui";

/** 試合を中断し、再開または試合終了を選べる全面モーダルです。 */
export class PauseView implements RulesVisibility {
	/** 盤面やHUDへ中断中のタップを通さない背景です。 */
	private readonly root: g.E;

	/** 終了は明示的な選択に限定し、背景をタップしても試合を破棄しません。 */
	constructor(scene: g.Scene, font: g.Font, bold: g.Font, layout: ResponsiveLayout, onQuit: () => void) {
		const root = this.root = new g.E({scene, parent: scene, width: layout.logicalWidth, height: layout.logicalHeight, touchable: true});
		new g.FilledRect({scene, parent: root, width: root.width, height: root.height, cssColor: palette.space, opacity: 0.78});
		const box = layout.pauseOverlayRect;
		new Panel(root, box, palette.panel, palette.ice);
		label(root, bold, box.row(32, 74), "GAME PAUSED", layout.rulesTitleFontSize, palette.gold);
		label(root, font, box.row(114, 42, 32), "Returning to the title ends this match.", layout.bodyFontSize);
		label(root, font, box.row(158, 42, 32), "Your match settings will be kept.", layout.bodyFontSize, palette.muted);
		const resume = new ActionButton(root, bold, layout.resumeButtonRect, "RESUME", layout.turnFontSize, "primary");
		const quit = new ActionButton(root, bold, layout.quitButtonRect, "QUIT TO TITLE", layout.buttonFontSize);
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
