import {Player} from "./match_controller";
import {line, palette} from "./ui";

/** 3列の透過シートの上段から、赤チームの黄惑星・青惑星・太陽の通常顔を切り出します。 */
export function orb(parent: g.E, size: number, owner?: Player, x: number = 0, y: number = 0): g.Sprite {
	const scene: g.Scene = parent.scene;
	const sheet: g.ImageAsset = scene.asset.getImageById("orbs");
	const cell: number = sheet.width / 3;
	const index: number = owner === Player.Red ? 0 : owner === Player.Blue ? 1 : 2;
	return new g.Sprite({
		scene, parent, src: sheet, width: size, height: size, x, y, anchorX: 0.5, anchorY: 0.5,
		srcX: index * cell, srcY: 0, srcWidth: cell, srcHeight: cell
	});
}

/** 色付きの光と操作中のコーナーマークを、天体と独立したタッチ判定なしの面へ描きます。 */
export class OrbHalo extends g.CacheableE {
	/** 中心の天体のチーム色です。太陽には金を使用します。 */
	private readonly color: string;
	/** 太陽以外に描くチームの縁の半径（論理px）です。 */
	private readonly rimRadius: number;
	/** ドラッグできるときだけ四方向のマークを描きます。 */
	private highlighted: boolean;

	/** 星の縁から少し外へ広がる光を作ります。 */
	constructor(parent: g.E, size: number, owner?: Player) {
		const extent: number = owner ? size : Math.ceil(size * 1.45);
		super({scene: parent.scene, parent, width: extent * 2, height: extent * 2, anchorX: 0.5, anchorY: 0.5});
		this.highlighted = false;
		this.rimRadius = owner === undefined ? 0 : size * 0.52;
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
			this.disc(r, size);
			r.restore();
		}
		// 黄惑星の元絵を保ちつつ、軌跡に対応するチーム色の縁を輪郭のすぐ外側へ出します。
		if (this.rimRadius) this.disc(r, this.rimRadius);
		if (!this.highlighted) return;
		const d: number = Math.round(radius * 0.71);
		for (let side: number = 0; side < 4; ++side) {
			line(r, -8, -d, 1, -d + 5, 4, palette.white);
			line(r, -1, -d + 5, 8, -d, 4, palette.white);
			r.transform([0, 1, -1, 0, 0, 0]);
		}
	}

	/** 半画素の偏りを避けるため、走査線の中心から円の幅を求めます。 */
	private disc(r: g.Renderer, radius: number): void {
		for (let y: number = 0; y + 0.5 < radius; ++y) {
			const half: number = Math.sqrt(radius * radius - (y + 0.5) * (y + 0.5));
			r.fillRect(-half, y, half * 2, 1, this.color);
			r.fillRect(-half, -y - 1, half * 2, 1, this.color);
		}
	}
}
