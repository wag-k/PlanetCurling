import {CollisionEvent, CollisionEventKind} from "./collision";
import {GameBalance} from "./game_balance";
import {CollisionCueFilter, CollisionPresentationEvent, TrajectoryVisibility} from "./game_presentation";
import {GameText} from "./language";
import {CurlingStone, Player} from "./match_controller";
import {PlanetType, planetTypes} from "./match_setup";
import {asteroid, orb, OrbHalo, OrbLaunch} from "./orb_view";
import {Planet} from "./planet";
import {LayoutRect, ResponsiveLayout} from "./responsive_layout";
import {createScoringRingDefinitions, ScoringRingDefinition, ScoringRingKind} from "./scoring_ring";
import {TrajectoryPoint} from "./trajectory";
import {GameScreen, label, line, palette, Panel, predictionEnd} from "./ui";

/** Aiming中だけactiveStoneから実際の発射方向へ伸び、速度強度を表示上だけclampするGuideです。 */
export class LaunchGuideView extends g.E {
	/** 現在のactiveStone取得関数です。ゲーム状態は変更しません。 */
	private readonly getActiveStone: () => CurlingStone | undefined;
	/** 物理世界幅（m）です。 */
	private readonly worldSpanMeters: number;
	/** Mobile向けのGuide長・太さと盤面矩形です。 */
	private readonly layout: ResponsiveLayout;

	/** 描画層専用のLaunch Guideを生成します。 */
	constructor(
		scene: g.Scene,
		parent: g.E,
		getActiveStone: () => CurlingStone | undefined,
		worldSpanMeters: number,
		layout: ResponsiveLayout
	) {
		super({scene: scene, parent: parent, width: layout.logicalWidth, height: layout.logicalHeight});
		this.getActiveStone = getActiveStone;
		this.worldSpanMeters = worldSpanMeters;
		this.layout = layout;
	}

	/** activeStoneのvelocityを変更せず、方向と強さを矢印として描きます。 */
	renderSelf(renderer: g.Renderer): boolean {
		const stone: CurlingStone | undefined = this.getActiveStone();
		if (stone === undefined) return true;
		const velocityX: number = stone.body.velocity.x;
		const velocityY: number = stone.body.velocity.y;
		const magnitude: number = Math.sqrt(velocityX * velocityX + velocityY * velocityY);
		if (magnitude <= 0) return true;
		const viewport: number = this.layout.boardRect.width;
		const unitX: number = velocityX / magnitude;
		const unitY: number = velocityY / magnitude;
		const stoneX: number = this.layout.boardRect.x
			+ metersToPixels(stone.body.pos.x, this.worldSpanMeters, viewport);
		const stoneY: number = this.layout.boardRect.y
			+ metersToPixels(stone.body.pos.y, this.worldSpanMeters, viewport);
		// 大きな惑星でも矢印の根元が顔に重ならないよう、基準半径との比で余白を拡縮します。
		const offset: number = this.layout.launchGuideStartOffset * (stone.body.radius / GameBalance.StoneRadiusMetres);
		const startX: number = stoneX + unitX * offset;
		const startY: number = stoneY + unitY * offset;
		// 一般的な数百m/sの投球でも差が読める表示倍率です。実際の発射速度は変更しません。
		const length: number = Math.min(this.layout.launchGuideMaximumLength,
			this.layout.launchGuideMinimumLength + magnitude / 8);
		const width: number = this.layout.launchGuideWidth;
		const head: number = this.layout.launchGuideEndpointSize;
		renderer.save();
		renderer.translate(startX, startY);
		renderer.transform([unitX, unitY, -unitY, unitX, 0, 0]);
		for (let pass: number = 0; pass < 2; ++pass) {
			const color: string = pass === 0 ? palette.space : palette.gold;
			const w: number = pass === 0 ? width + 4 : width;
			renderer.fillRect(0, -w / 2, length, w, color);
			line(renderer, length + 1, 1, length - head * 1.3, -head, w, color);
			line(renderer, length + 1, -1, length - head * 1.3, head, w, color);
		}
		renderer.restore();
		return true;
	}
}

/** 物理半径から計算した7本の円と引出線を1枚にキャッシュし、太陽の移動時には平行移動だけを行います。 */
class OrbitGuide extends g.CacheableE {
	/** 半径・境界種別は得点ガイドの定義をそのまま使用します。 */
	private readonly rings: ScoringRingDefinition[];
	/** 世界内の距離1mあたりの論理pxです。 */
	private readonly pixelsPerMetre: number;
	/** 小画面で線幅を補正する値です。 */
	private readonly boost: number;
	/** 外周からラベル中心までを含む半径（論理px）です。 */
	private readonly extent: number;

	/** キャッシュの原点と注釈を中心天体からの相対座標で配置します。 */
	constructor(parent: g.E, captions: g.E, layout: ResponsiveLayout, font: g.Font, pixelsPerMetre: number, copy: GameText) {
		const rings: ScoringRingDefinition[] = createScoringRingDefinitions(copy);
		const extent: number = Math.ceil(rings[rings.length - 1].radiusMetres * pixelsPerMetre) + 54;
		super({scene: parent.scene, parent, x: -extent, y: -extent, width: extent * 2, height: extent * 2});
		this.rings = rings;
		this.pixelsPerMetre = pixelsPerMetre;
		this.boost = layout.targetOrbitDotBoost;
		this.extent = extent;
		rings.forEach((ring: ScoringRingDefinition): void => {
			if (!ring.label) return;
			const angle: number = this.labelAngle(ring.kind);
			const x: number = Math.round(Math.cos(angle) * extent);
			const y: number = Math.round(Math.sin(angle) * extent);
			const width: number = ring.kind === ScoringRingKind.Target ? 110 : 62;
			const rect = new LayoutRect(x - width / 2, y - 16, width, 32);
			const box = new Panel(captions, rect, palette.space, ring.color);
			label(box, font, new LayoutRect(0, 0, width, rect.height), ring.label, layout.ringFontSize, ring.color);
		});
	}

	/** 目標だけを連続した発光線、位置の境界を異なる長さの破線で描き分けます。 */
	renderCache(r: g.Renderer): void {
		r.translate(this.extent, this.extent);
		this.rings.forEach((ring: ScoringRingDefinition): void => {
			const radius: number = ring.radiusMetres * this.pixelsPerMetre;
			const target: boolean = ring.kind === ScoringRingKind.Target;
			const count: number = target ? 180 : 120 / ring.segmentStride;
			const width: number = (ring.dotSizePixels + this.boost) / 2;
			const arc: number = Math.PI * 2 * radius / count;
			for (let i: number = 0; i < count; ++i) {
				const a: number = i * Math.PI * 2 / count;
				const c: number = Math.cos(a);
				const s: number = Math.sin(a);
				r.save();
				r.transform([s, -c, c, s, radius * c, radius * s]);
				if (target) {
					r.fillRect(-arc / 2, -width * 2, arc + 1, width * 4, "rgba(48,211,255,0.12)");
					r.fillRect(-arc / 2, -width, arc + 1, width * 2, "rgba(48,211,255,0.3)");
					r.fillRect(-arc / 2, -width / 2, arc + 1, width, ring.color);
				} else {
					r.opacity(0.82 - (ring.segmentStride - 1) * 0.11);
					const dash: number = Math.min(arc * 0.62, width * 2);
					r.fillRect(-dash / 2, -width / 2, dash, width, ring.color);
				}
				r.restore();
			}
		});

		this.rings.forEach((ring: ScoringRingDefinition): void => {
			if (!ring.label) return;
			const angle: number = this.labelAngle(ring.kind);
			const c: number = Math.cos(angle);
			const s: number = Math.sin(angle);
			const radius: number = ring.radiusMetres * this.pixelsPerMetre;
			line(r, c * radius, s * radius, c * this.extent, s * this.extent, 1.5, ring.color);
			r.fillRect(c * radius - 3, s * radius - 3, 6, 6, ring.color);
		});
	}

	/** 初期位置の左上にある投球を避け、上から右下へ順に各ラベルを配置します。 */
	private labelAngle(kind: ScoringRingKind): number {
		if (kind === ScoringRingKind.Target) return -Math.PI / 2;
		if (kind === ScoringRingKind.ThreePointBoundary) return -Math.PI / 3;
		if (kind === ScoringRingKind.TwoPointBoundary) return -Math.PI / 4;
		return Math.PI / 4;
	}
}

/** 軌道ガイドと注釈を同じ中心天体へ追従させます。 */
export class TargetOrbitView {
	/** 盤面上の太陽の中心を原点とする親Entityです。 */
	readonly entity: g.E;
	/** 軌跡より上、惑星より下の層に置くラベルの共通原点です。 */
	private readonly captions: g.E;
	/** リセット後の新しい太陽へ切り替えるための参照です。 */
	private centralBody: Planet;
	/** 物理世界の表示幅（m）です。 */
	private readonly worldSpanMeters: number;
	/** 物理座標の投影先（論理px）です。 */
	private readonly board: LayoutRect;

	/** 相対位置が固定されたガイドを初回だけ作成します。 */
	constructor(
		scene: g.Scene, parent: g.E, foreground: g.E, centralBody: Planet, worldSpanMeters: number,
		layout: ResponsiveLayout, font: g.Font, copy: GameText
	) {
		this.centralBody = centralBody;
		this.worldSpanMeters = worldSpanMeters;
		this.board = layout.boardRect;
		this.entity = new g.E({scene, parent});
		this.captions = new g.E({scene, parent: foreground});
		new OrbitGuide(this.entity, this.captions, layout, font, this.board.width / worldSpanMeters, copy);
		this.update();
	}

	/** End切替時もガイドのキャッシュは再利用します。 */
	setCentralBody(centralBody: Planet): void {
		this.centralBody = centralBody;
		this.update();
	}

	/** 太陽のSpriteと同じ座標変換でリングの原点を移します。 */
	update(): void {
		this.entity.x = this.board.x + metersToPixels(this.centralBody.pos.x, this.worldSpanMeters, this.board.width);
		this.entity.y = this.board.y + metersToPixels(this.centralBody.pos.y, this.worldSpanMeters, this.board.width);
		this.entity.modified();
		this.captions.moveTo(this.entity.x, this.entity.y);
		this.captions.modified();
	}
}

/** 予測軌道と実軌跡を1投につき1 Entityへまとめ、数百点でもEntity数を増やさず描画します。 */
export class StoneTrajectoryView extends g.E {
	/** 表示元となるゲーム側の投球メタデータです。 */
	readonly stone: CurlingStone;

	/** 物理世界の表示幅（m）です。 */
	private readonly worldSpanMeters: number;

	/** 物理世界の表示幅に対応する画面短辺（px）です。 */
	private readonly viewportShortSidePixels: number;

	/** 所有者に対応した点線予測色です。 */
	private readonly predictionColor: string;

	/** 所有者に対応した実軌跡の線色です。 */
	private readonly actualColor: string;
	/** Rendererが共有する表示専用toggleです。 */
	private readonly visibility: TrajectoryVisibility;
	/** Prediction / Trailのmobile向け描画寸法です。 */
	private readonly layout: ResponsiveLayout;

	/** 1投分の予測・実軌跡を同じ座標変換で描くEntityを生成します。 */
	constructor(
		scene: g.Scene,
		parent: g.E,
		stone: CurlingStone,
		worldSpanMeters: number,
		visibility: TrajectoryVisibility,
		layout: ResponsiveLayout
	) {
		super({
			scene: scene,
			parent: parent,
			width: layout.logicalWidth,
			height: layout.logicalHeight
		});
		this.stone = stone;
		this.worldSpanMeters = worldSpanMeters;
		this.viewportShortSidePixels = layout.boardRect.width;
		this.predictionColor = stone.owner === Player.Red ? "#ff8a80" : "#80d8ff";
		this.actualColor = stone.owner === Player.Red ? "#fc445c" : "#259cff";
		this.visibility = visibility;
		this.layout = layout;
	}

	/** 点線予測を小点列、実軌跡を連結線として描き、通常の子描画も許可します。 */
	renderSelf(renderer: g.Renderer): boolean {
		if (this.visibility.trailsVisible) this.drawActualTrajectory(renderer, this.stone.actualTrajectory);
		if (this.visibility.predictionVisible) this.drawPrediction(renderer, this.stone.predictedTrajectory);
		return true;
	}

	/** 表示点だけを画面上の間隔で選び、低速でも点線が実線に見えないようにします。 */
	private drawPrediction(r: g.Renderer, points: TrajectoryPoint[]): void {
		const board: LayoutRect = this.layout.boardRect;
		const size: number = this.layout.predictionDotSize;
		const gap: number = size * 2.5;
		let lastX: number = -Infinity;
		let lastY: number = -Infinity;
		r.save();
		if (this.stone.isReleased) r.opacity(0.55);
		for (let i: number = 0; i < points.length; ++i) {
			const x: number = board.x + metersToPixels(points[i].xMetres, this.worldSpanMeters, this.viewportShortSidePixels);
			const y: number = board.y + metersToPixels(points[i].yMetres, this.worldSpanMeters, this.viewportShortSidePixels);
			const dx: number = x - lastX;
			const dy: number = y - lastY;
			if (dx * dx + dy * dy < gap * gap) continue;
			lastX = x;
			lastY = y;
			r.fillRect(x - size / 2, y - size / 2, size, size, this.predictionColor);
		}
		// 終点は間引きに依存させず、照準時の最後のsampleへ中抜きの菱形を置きます。
		if (points.length > 1 && !this.stone.isReleased) {
			const last: TrajectoryPoint = points[points.length - 1];
			const x: number = board.x + metersToPixels(last.xMetres, this.worldSpanMeters, board.width);
			const y: number = board.y + metersToPixels(last.yMetres, this.worldSpanMeters, board.width);
			predictionEnd(r, x, y, size + 5);
		}
		r.restore();
	}

	/** 同一pxに重なる点の描画を省き、全投球の記録を維持したまま実軌跡を結びます。 */
	private drawActualTrajectory(r: g.Renderer, points: TrajectoryPoint[]): void {
		if (points.length < 2) return;
		const board: LayoutRect = this.layout.boardRect;
		let x: number = board.x + metersToPixels(points[0].xMetres, this.worldSpanMeters, board.width);
		let y: number = board.y + metersToPixels(points[0].yMetres, this.worldSpanMeters, board.width);
		r.save();
		r.opacity(this.stone.isAbsorbed ? 0.35 : 0.78);
		for (let i: number = 1; i < points.length; ++i) {
			const nextX: number = board.x + metersToPixels(points[i].xMetres, this.worldSpanMeters, board.width);
			const nextY: number = board.y + metersToPixels(points[i].yMetres, this.worldSpanMeters, board.width);
			if (x === nextX && y === nextY) continue;
			if (!(Math.max(x, nextX) < board.x || Math.min(x, nextX) > board.right
				|| Math.max(y, nextY) < board.y || Math.min(y, nextY) > board.bottom)) {
				line(r, x, y, nextX, nextY, this.layout.trailWidth, this.actualColor);
			}
			x = nextX;
			y = nextY;
		}
		r.restore();
	}
}

/** Actualの接触点だけに短い放射状の光を描き、判定位置の移動と混同させません。 */
class ImpactBurst extends g.CacheableE {
	/** 反発または吸収に対応する色です。 */
	private readonly color: string;

	/** 拡大の基準を画像中央へ固定します。 */
	constructor(parent: g.E, radius: number, color: string) {
		super({scene: parent.scene, parent, width: radius * 2, height: radius * 2, anchorX: 0.5, anchorY: 0.5});
		this.color = color;
	}

	/** 長短の光線を交互に並べて衝撃を表します。 */
	renderCache(r: g.Renderer): void {
		const radius: number = this.width / 2;
		r.translate(radius, radius);
		for (let i: number = 0; i < 16; ++i) {
			const a: number = i * Math.PI / 8;
			const x: number = Math.cos(a) * radius;
			const y: number = Math.sin(a) * radius;
			const length: number = i % 2 === 0 ? 1 : 0.72;
			line(r, x * 0.45, y * 0.45, x * length, y * length, 3, i % 2 === 0 ? this.color : palette.white);
		}
	}
}

/** 接触点の光と、盤面内に収める短い通知をまとめた衝突演出です。 */
export class CollisionEffectView {
	/** 衝突位置に固定する描画原点です。 */
	readonly entity: g.E;
	/** 短時間だけ拡大する放射光です。 */
	private readonly burst: ImpactBurst;
	/** 表示開始後に経過した描画フレーム数です。 */
	private elapsedFrames: number = 0;
	/** 30fpsで0.5秒の表示です。 */
	private readonly durationFrames: number = CollisionCueFilter.DurationFrames;

	/** 太陽への吸収には大きな光と異なる文字色を使います。 */
	constructor(
		scene: g.Scene, parent: g.E, event: CollisionEvent, worldSpanMeters: number,
		font: g.Font, layout: ResponsiveLayout, copy: GameText
	) {
		const board: LayoutRect = layout.boardRect;
		const message = new CollisionPresentationEvent(event, copy);
		const color: string = message.isAbsorption ? "#ffa4e2" : palette.gold;
		const x: number = board.x + metersToPixels(event.position.x, worldSpanMeters, board.width);
		const y: number = board.y + metersToPixels(event.position.y, worldSpanMeters, board.width);
		this.entity = new g.E({scene, parent, x, y});
		this.burst = new ImpactBurst(this.entity, message.isAbsorption ? 54 : 40, color);
		const width: number = message.isAbsorption ? 170 : 86;
		const left: number = Math.max(board.x, Math.min(board.right - width, x - width / 2));
		const rect = new LayoutRect(left - x, y > board.y + 90 ? -84 : 44, width, 38);
		new Panel(this.entity, rect, palette.space, color);
		label(this.entity, font, rect, message.text, layout.bodyFontSize, color);
	}

	/** 光だけを拡大して文字サイズは保ち、最後の半分でフェードアウトします。 */
	update(): boolean {
		this.elapsedFrames += 1;
		const progress: number = this.elapsedFrames / this.durationFrames;
		this.entity.opacity = Math.min(1, 2 * (1 - progress));
		this.burst.scale(0.4 + progress);
		this.burst.modified();
		this.entity.modified();
		return this.elapsedFrames < this.durationFrames;
	}

	/** エフェクトEntityをSceneから破棄します。 */
	destroy(): void {
		this.entity.destroy();
	}
}

/**
 * SI単位の物理モデルをAkashicのSpriteへ投影する、天体1個分のViewです。
 */
export class PlanetView {
	/** 表示元となる純粋な物理モデルです。 */
	readonly model: Planet;

	/** 見た目だけを担当し、入力判定サイズへ影響しない天体Spriteです。 */
	readonly entity: g.Sprite;

	/** Stone用にだけ生成する、見た目と独立した透明タッチ領域です。 */
	readonly inputEntity: g.FilledRect | undefined;

	/** 天体の後ろの光と、人間の操作が可能な場合だけの目印です。 */
	private readonly halo: OrbHalo;
	/** 投球確定時に一度だけ生成し、次の手番で同じ惑星の演出を繰り返さないようにします。 */
	private launch?: OrbLaunch;
	/** 物理世界の表示幅（m）です。 */
	private readonly worldSpanMeters: number;

	/** 物理世界の表示幅に対応する画面短辺（px）です。 */
	private readonly viewportShortSidePixels: number;

	/** 盤面矩形とactiveStoneタッチ寸法です。 */
	private readonly layout: ResponsiveLayout;

	/** 描画対象自体が表示中かを保持します。 */
	private visible: boolean = true;

	/**
	 * 天体Viewを生成します。
	 * @param scene Spriteを配置するAkashic Scene
	 * @param model 表示対象の物理モデル
	 * @param owner 投球の所有者です。中央天体には指定しません。
	 */
	constructor(
		scene: g.Scene, parent: g.E, model: Planet, worldSpanMeters: number,
		layout: ResponsiveLayout, owner?: Player, type: PlanetType = planetTypes[0]
	) {
		this.model = model;
		this.worldSpanMeters = worldSpanMeters;
		this.layout = layout;
		this.viewportShortSidePixels = layout.boardRect.width;
		const size: number = owner ? Math.round(layout.stoneSpriteSize * type.radius) : layout.sunSpriteSize;
		this.halo = new OrbHalo(parent, size, owner);
		this.entity = orb(parent, size, owner, 0, 0, type);
		if (owner !== undefined) {
			this.inputEntity = new g.FilledRect({
				scene: scene,
				parent: parent,
				cssColor: "#000000",
				opacity: 0,
				width: layout.stoneTouchTargetSize,
				height: layout.stoneTouchTargetSize,
				touchable: true
			});
			this.inputEntity.hide();
		}
		this.update();
	}

	/** 物理モデルの最新位置からSpriteを同期します。legacy vectorは通常画面に描きません。 */
	update(): void {
		this.entity.x = this.layout.boardRect.x
			+ metersToPixels(this.model.pos.x, this.worldSpanMeters, this.viewportShortSidePixels);
		this.entity.y = this.layout.boardRect.y
			+ metersToPixels(this.model.pos.y, this.worldSpanMeters, this.viewportShortSidePixels);
		this.entity.modified();
		this.halo.moveTo(this.entity.x, this.entity.y);
		this.halo.modified();
		if (this.inputEntity !== undefined) {
			const touchRect: LayoutRect = this.layout.calculateStoneTouchTarget(this.entity.x, this.entity.y);
			this.inputEntity.x = touchRect.x;
			this.inputEntity.y = touchRect.y;
			this.inputEntity.modified();
		}
	}

	/** 位置同期はドラッグ中にも走るので、演出は投球後のゲーム更新でだけ1コマ進めます。 */
	advanceLaunch(): void {
		if (!this.launch) {
			this.launch = new OrbLaunch(this.entity, this.halo, this.model.velocity.x, this.model.velocity.y);
		}
		this.launch.advance();
	}

	/** 天体Spriteと光彩をまとめて表示・非表示へ切り替えます。 */
	setVisible(visible: boolean): void {
		if (this.visible === visible) return;
		this.visible = visible;
		if (visible) {
			this.halo.show();
			this.entity.show();
		} else {
			this.entity.hide();
			this.halo.hide();
			if (this.inputEntity !== undefined) this.inputEntity.hide();
		}
	}

	/** Aiming中のactiveStoneだけ大型透明touch targetを有効化します。 */
	setInputActive(active: boolean): void {
		if (this.inputEntity === undefined) return;
		this.halo.setHighlight(active && this.visible);
		if (active && this.visible) {
			this.inputEntity.show();
		} else {
			this.inputEntity.hide();
		}
	}

	/** New Game時に、この天体へ対応するSpriteをSceneから破棄します。 */
	destroy(): void {
		if (this.inputEntity !== undefined) this.inputEntity.destroy();
		this.halo.destroy();
		this.entity.destroy();
	}
}

/**
 * 複数のPlanetViewを束ね、物理サブステップ完了後の描画同期を1回に集約します。
 */
export class PlanetRenderer {
	/** Prediction / Trailsの表示だけを保持する設定です。 */
	private readonly trajectoryVisibility: TrajectoryVisibility;
	/** Spriteを所有するAkashic Sceneです。 */
	private readonly scene: g.Scene;

	/** 画面短辺に表示する物理世界の長さ（m）です。 */
	private readonly worldSpanMeters: number;

	/** 盤面・入力・mobile描画寸法を一元管理するレイアウトです。 */
	private readonly layout: ResponsiveLayout;

	/** 登録済みの天体Viewです。 */
	private readonly views: PlanetView[] = [];

	/** 中立の岩は接触しても投球や入力の対象にならないため、画像だけを同期します。 */
	private readonly rocks: Array<[Planet, g.Sprite]> = [];

	/** 1投あたり1 Entityで予測・実軌跡を描くViewです。 */
	private readonly trajectoryViews: StoneTrajectoryView[] = [];

	/** UIより背面でターゲット軌道を描く固定レイヤーです。 */
	private readonly targetLayer: g.E;

	/** UIより背面で全投球の予測・実軌跡を描く固定レイヤーです。 */
	private readonly trajectoryLayer: g.E;

	/** 軌跡の上に軌道ラベル、天体の順に描く固定レイヤーです。 */
	private readonly planetLayer: g.E;

	/** UIより背面、天体より前面で衝突フラッシュを描く固定レイヤーです。 */
	private readonly collisionEffectLayer: g.E;

	/** 現在表示中の短時間衝突フラッシュです。 */
	private readonly collisionEffects: CollisionEffectView[] = [];
	/** 同じ天体の連続接触による演出の重複を防ぎます。 */
	private cues: CollisionCueFilter = new CollisionCueFilter();
	/** 衝突通知に使う共有fontです。 */
	private readonly effectFont: g.Font;
	/** リングと衝突メッセージの表示言語です。 */
	private readonly copy: GameText;

	/** 盤面の背面で中心天体を追従するターゲット軌道Viewです。 */
	private targetOrbitView: TargetOrbitView | undefined;

	/** 描画同期先を生成します。 */
	constructor(screen: GameScreen, worldSpanMeters: number, visibility: TrajectoryVisibility) {
		const {scene, layout, bold, copy} = screen;
		this.trajectoryVisibility = visibility;
		this.copy = copy;
		this.scene = scene;
		this.worldSpanMeters = worldSpanMeters;
		this.layout = layout;
		this.effectFont = bold;
		const board: LayoutRect = layout.boardRect;
		new g.Sprite({scene, parent: screen, src: scene.asset.getImageById("nebula"), x: board.x, y: board.y});
		this.targetLayer = new g.E({scene: scene});
		this.trajectoryLayer = new g.E({scene: scene});
		this.planetLayer = new g.E({scene: scene});
		this.collisionEffectLayer = new g.E({scene: scene});
		screen.append(this.targetLayer);
		screen.append(this.trajectoryLayer);
		screen.append(this.planetLayer);
		screen.append(this.collisionEffectLayer);
	}

	/** 物理モデルに対応するViewを生成して返します。 */
	addPlanet(model: Planet, owner?: Player, type?: PlanetType): PlanetView {
		const view = new PlanetView(this.scene, this.planetLayer, model, this.worldSpanMeters, this.layout, owner, type);
		this.views.push(view);
		return view;
	}

	/** End開始時に、投球の後ろに小惑星を配置します。 */
	addAsteroid(model: Planet, index: number): void {
		const size: number = Math.round(this.layout.stoneSpriteSize * GameBalance.AsteroidSizeRatio);
		this.rocks.push([model, asteroid(this.planetLayer, size, index)]);
	}

	/** 指定投球の予測線と実軌跡をまとめて描画するViewを追加します。 */
	addStoneTrajectory(stone: CurlingStone): StoneTrajectoryView {
		const view: StoneTrajectoryView = new StoneTrajectoryView(
			this.scene,
			this.trajectoryLayer,
			stone,
			this.worldSpanMeters,
			this.trajectoryVisibility,
			this.layout
		);
		this.trajectoryViews.push(view);
		return view;
	}

	/** ターゲット軌道を初回生成するか、New Game後の中心天体へ追従先を更新します。 */
	setTargetOrbit(centralBody: Planet): void {
		if (this.targetOrbitView === undefined) {
			this.targetOrbitView = new TargetOrbitView(
				this.scene,
				this.targetLayer,
				this.planetLayer,
				centralBody,
				this.worldSpanMeters,
				this.layout,
				this.effectFont,
				this.copy
			);
		} else {
			this.targetOrbitView.setCentralBody(centralBody);
		}
	}

	/** 指定した物理モデルへ対応する登録済みViewを返します。 */
	findView(model: Planet): PlanetView | undefined {
		return this.views.filter((view: PlanetView): boolean => view.model === model)[0];
	}

	/** 指定天体のViewが存在する場合に表示・非表示を切り替えます。 */
	setPlanetVisible(model: Planet, visible: boolean): void {
		const view: PlanetView | undefined = this.findView(model);
		if (view !== undefined) {
			view.setVisible(visible);
		}
	}

	/** 1フレームの衝突通知をまとめ、独立した接触にだけフラッシュとSEを追加します。 */
	addCollisionEffects(events: CollisionEvent[]): void {
		this.cues.takeFrame(events).forEach((event: CollisionEvent): void => {
			if (event.kind === CollisionEventKind.StoneCentralBody) {
				this.rocks.forEach(([model, sprite]): void => {
					if (model === event.firstBody) sprite.hide();
				});
			}
			this.collisionEffects.push(new CollisionEffectView(
				this.scene,
				this.collisionEffectLayer,
				event,
				this.worldSpanMeters,
				this.effectFont,
				this.layout,
				this.copy
			));
			// この入口はMatchControllerが確定したActual event専用で、Predictionからは呼ばれません。
			this.scene.asset.getAudioById("se").play();
		});
	}

	/** New Game時に全Viewを破棄し、動的な盤面再構築を可能にします。 */
	clear(): void {
		this.cues = new CollisionCueFilter();
		this.rocks.forEach(([, sprite]): void => sprite.destroy());
		this.rocks.length = 0;
		this.views.forEach((view: PlanetView): void => view.destroy());
		this.views.splice(0, this.views.length);
		this.trajectoryViews.forEach((view: StoneTrajectoryView): void => view.destroy());
		this.trajectoryViews.splice(0, this.trajectoryViews.length);
		this.collisionEffects.forEach((effect: CollisionEffectView): void => effect.destroy());
		this.collisionEffects.splice(0, this.collisionEffects.length);
	}

	/** 入力時や物理進行時だけ全投球の再描画を要求し、衝突演出は盤面静止後も最後まで表示します。 */
	update(boardChanged: boolean = true): void {
		if (boardChanged) {
			if (this.targetOrbitView !== undefined) this.targetOrbitView.update();
			const board: LayoutRect = this.layout.boardRect;
			this.rocks.forEach(([rock, sprite]): void => {
				sprite.x = board.x + metersToPixels(rock.pos.x, this.worldSpanMeters, board.width);
				sprite.y = board.y + metersToPixels(rock.pos.y, this.worldSpanMeters, board.width);
				sprite.modified();
			});
			this.views.forEach((view: PlanetView): void => view.update());
			this.trajectoryViews.forEach((view: StoneTrajectoryView): void => view.modified());
		}
		for (let index: number = this.collisionEffects.length - 1; index >= 0; index -= 1) {
			if (!this.collisionEffects[index].update()) {
				this.collisionEffects[index].destroy();
				this.collisionEffects.splice(index, 1);
			}
		}
	}
}

/** SI単位の距離を指定した表示スケールのpxへ変換します。 */
export function metersToPixels(meters: number, worldSpanMeters: number, viewportPixels: number): number {
	return Math.floor(meters / worldSpanMeters * viewportPixels);
}
