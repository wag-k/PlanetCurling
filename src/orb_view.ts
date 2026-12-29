import {Player} from "./match_controller";
import {line, palette} from "./ui";

/** 赤・青・太陽の順の正方形3コマから、中心を原点とするSpriteを生成します。 */
export function orb(parent: g.E, size: number, owner?: Player, x: number = 0, y: number = 0): g.Sprite {
	const scene: g.Scene = parent.scene;
	const sheet: g.ImageAsset = scene.asset.getImageById("orbs");
	const cell: number = sheet.height;
	const index: number = owner === Player.Red ? 0 : owner === Player.Blue ? 1 : 2;
	// コマ内の余白差を吸収し、円の中心と物理座標のずれを1px未満にします。
	const centerX: number[] = [67, 191, 317];
	const centerY: number[] = [63, 64, 63];
	return new g.Sprite({
		scene, parent, src: sheet, width: size, height: size, x, y, anchorX: 0.5, anchorY: 0.5,
		srcX: centerX[index] - cell / 2 + 4, srcY: centerY[index] - cell / 2 + 4, srcWidth: cell - 8, srcHeight: cell - 8
	});
}

/** 色付きの光と操作中のコーナーマークを、天体と独立したタッチ判定なしの面へ描きます。 */
export class OrbHalo extends g.CacheableE {
	/** 中心の天体のチーム色です。太陽には金を使用します。 */
	private readonly color: string;
	/** ドラッグできるときだけ四方向のマークを描きます。 */
	private highlighted: boolean;

	/** 星の縁から少し外へ広がる光を作ります。 */
	constructor(parent: g.E, size: number, owner?: Player) {
		const extent: number = owner ? size : Math.ceil(size * 1.45);
		super({scene: parent.scene, parent, width: extent * 2, height: extent * 2, anchorX: 0.5, anchorY: 0.5});
		this.highlighted = false;
		this.color = owner === Player.Red ? palette.red : owner === Player.Blue ? palette.blue : palette.gold;
	}

	/** 操作可否が変わった場合だけハイライトを更新します。 */
	setHighlight(enabled: boolean): void {
		if (enabled === this.highlighted) return;
		this.highlighted = enabled;
		this.invalidate();
	}

	/** 入力可否を形で区別し、色を識別できなくても操作対象を見つけられるようにします。 */
	renderCache(r: g.Renderer): void {
		const radius: number = this.width / 2;
		r.translate(radius, radius);
		for (let i: number = 0; i < 16; ++i) {
			const size: number = radius * (1 - i / 20);
			r.save();
			r.opacity((i + 1) * 0.0045);
			for (let y: number = -Math.floor(size); y <= size; ++y) {
				const half: number = Math.sqrt(size * size - y * y);
				r.fillRect(-half, y, half * 2, 1, this.color);
			}
			r.restore();
		}
		if (!this.highlighted) return;
		const d: number = Math.round(radius * 0.71);
		for (let side: number = 0; side < 4; ++side) {
			line(r, -8, -d, 1, -d + 5, 4, palette.white);
			line(r, -1, -d + 5, 8, -d, 4, palette.white);
			r.transform([0, 1, -1, 0, 0, 0]);
		}
	}
}
