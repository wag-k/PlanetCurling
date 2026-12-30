import {Player} from "./match_controller";
import {PlanetType, planetTypes} from "./match_setup";
import {line, palette} from "./ui";

/** 太陽と標準惑星は元の絵を使い、新しい惑星は両チームで同じ絵を使います。 */
export function orb(parent: g.E, size: number, owner?: Player, x: number = 0, y: number = 0, type?: PlanetType): g.Sprite {
	const sprite = spriteCell(parent, "orbs", size, owner ? 0 : 2, x, y);
	if (owner) setOrbType(sprite, owner, type);
	return sprite;
}

/** 投球表情の行は変えず、選択された惑星の列へ差し替えます。 */
export function setOrbType(sprite: g.Sprite, owner: Player, type: PlanetType = planetTypes[0]): void {
	const index: number = planetTypes.indexOf(type);
	const sheet: g.ImageAsset = sprite.scene.asset.getImageById(index > 0 ? "planets" : "orbs");
	const column: number = index > 0 ? index - 1 : owner === Player.Red ? 0 : 1;
	const x: number = column * sprite.srcWidth;
	if (sprite.src === sheet && sprite.srcX === x) return;
	sprite.src = sheet;
	sprite.srcX = x;
	sprite.invalidate();
}

/** 盤面とステージ見本で、配置順に同じ3種類の岩を繰り返します。 */
export function asteroid(parent: g.E, size: number, index: number, x: number = 0, y: number = 0): g.Sprite {
	return spriteCell(parent, "asteroids", size, index % 3, x, y);
}

/** 3列のシートから、中心基準で配置できる正方形の1コマを切り出します。 */
function spriteCell(parent: g.E, id: string, size: number, index: number, x: number, y: number): g.Sprite {
	const scene: g.Scene = parent.scene;
	const sheet: g.ImageAsset = scene.asset.getImageById(id);
	const cell: number = sheet.width / 3;
	return new g.Sprite({
		scene, parent, src: sheet, width: size, height: size, x, y, anchorX: 0.5, anchorY: 0.5,
		srcX: index * cell, srcY: 0, srcWidth: cell, srcHeight: cell
	});
}

/** 盤上の一投だけに、目の差し替えと弾み、進行方向の反対側の短い集中線を加えます。 */
export class OrbLaunch {
	/** 物理のゲーム年と独立した演出時間（秒）です。 */
	private static readonly DurationSeconds: number = 0.6;
	/** HUDとは独立した盤上の惑星です。 */
	private readonly sprite: g.Sprite;
	/** 惑星と同じ倍率で伸縮するチーム色の縁です。 */
	private readonly halo: OrbHalo;
	/** 通常の顔を復元するフレーム番号です。 */
	private readonly endFrame: number;
	/** モーダルで停止できるように、経過時間をゲーム更新回数で数えます。 */
	private frame: number = 0;
	/** 光彩に追従させ、吸収や盤面リセット時には一緒に隠す速度線です。 */
	private streaks?: g.E;

	/** 表情を変える惑星とその光彩を受け取り、最初の速度（m/s）は線の向きだけに使います。 */
	constructor(sprite: g.Sprite, halo: OrbHalo, vx: number, vy: number) {
		this.sprite = sprite;
		this.halo = halo;
		this.endFrame = Math.max(1, Math.round(sprite.scene.game.fps * OrbLaunch.DurationSeconds));
		sprite.srcY = sprite.srcHeight;
		sprite.invalidate();
		if (!vx && !vy) return;
		const size: number = sprite.width;
		const scene: g.Scene = sprite.scene;
		this.streaks = new g.E({
			scene, parent: halo, x: halo.width / 2, y: halo.height / 2,
			angle: Math.atan2(vy, vx) * 180 / Math.PI
		});
		// 中央を長くし、両脇の線を少し開きます。寸法は画面別の惑星サイズに比例します。
		for (let side: number = -1; side <= 1; ++side) {
			const length: number = size * (side ? 0.35 : 0.6);
			new g.FilledRect({
				scene, parent: this.streaks, cssColor: palette.white,
				width: length, height: size * 0.06, anchorX: 1, anchorY: 0.5,
				x: -size * 0.62, y: side * size * 0.26, angle: -side * 12
			});
		}
	}

	/** 最初に横へつぶれ、反動で縦に伸び、同じ中心で元の大きさと顔に戻ります。 */
	advance(): void {
		if (this.frame > this.endFrame) return;
		const t: number = this.frame++ / this.endFrame;
		const spring: number = 0.2 * Math.cos(3 * Math.PI * t) * Math.pow(1 - t, 3);
		const scale: number = 1 + 0.18 * Math.sin(Math.PI * t);
		this.sprite.scaleX = this.halo.scaleX = scale + spring;
		this.sprite.scaleY = this.halo.scaleY = scale - spring;
		this.halo.modified();
		if (t === 1) {
			this.sprite.srcY = 0;
			this.sprite.invalidate();
		} else {
			this.sprite.modified();
		}
		// 後半は顔だけを残して、予測線や実軌跡を遮らないようにします。
		if (!this.streaks) return;
		if (t >= 0.5) {
			this.streaks.destroy();
			this.streaks = undefined;
		} else {
			this.streaks.scaleX = 1 + t;
			this.streaks.opacity = 1 - 2 * t;
			this.streaks.modified();
		}
	}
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
		this.rimRadius = owner === undefined ? 0 : size * 0.55;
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
		// 両チームが同じ種類を選んでも、軌跡と共通の色で持ち主を識別できます。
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
