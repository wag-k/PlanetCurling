import {GameBalance} from "./game_balance";
import {calculateLaunchVelocity} from "./input_velocity";
import {Pos, Velocity} from "./motion";
import {PhysicalConstant} from "./physical_constant";
import {Planet} from "./planet";
import {Setting} from "./setting";

/** 比較表と実際の投球が参照する、標準の惑星に対する無次元の倍率です。 */
export interface PlanetType {
	/** 選択画面での名前です。 */
	readonly name: string;
	/** 重力・反発に使う質量の倍率です。 */
	readonly mass: number;
	/** 接触半径の倍率です。 */
	readonly radius: number;
	/** 同じドラッグに対する初速の倍率です。 */
	readonly speed: number;
}

/** 元の黄・水色と、新しい3種類の惑星。両チームとも全種類を選べます。 */
export const planetTypes: readonly PlanetType[] = [
	{name: "CLASSIC", mass: 1, radius: 1, speed: 1},
	{name: "MINT", mass: 0.6, radius: 0.8, speed: 1.2},
	{name: "MAGMA", mass: 1.8, radius: 1.1, speed: 0.8},
	{name: "AURORA", mass: 0.9, radius: 1.4, speed: 0.9}
];

/** 2エンドで共通の初期条件。重力定数や目標軌道は変えません。 */
export interface Stage {
	/** 盤面でも表示するステージ名です。 */
	readonly name: string;
	/** CLASSICの太陽に対する質量倍率です。 */
	readonly sunMass: number;
	/** 初期の小惑星の位置を太陽中心の [半径(AU), 角度(度)] で指定します。 */
	readonly belt: ReadonlyArray<readonly [number, number]>;
}

/** 初期選択とリセットで使う高重力ステージ。基準質量自体は変更しません。 */
const defaultStage: Stage = {name: "HIGH GRAVITY", sunMass: 1.6, belt: []};

/** 小惑星は投球開始位置（太陽から約207度）を避け、異なる軌道に分散させます。 */
export const stages: readonly Stage[] = [
	{name: "CLASSIC", sunMass: 1, belt: []},
	{name: "LOW GRAVITY", sunMass: 0.6, belt: []},
	defaultStage,
	{name: "ASTEROID BELT", sunMass: 1, belt: [[2.7, 15], [1.65, 78], [2.45, 157], [2, 249], [1.35, 316]]}
];

/** 盤面リセットでも保ち、対戦途中には変更しない選択です。 */
export class MatchSetup {
	/** Redの全投球に使う惑星です。 */
	readonly red: PlanetType;
	/** Blue（CPUを含む）の全投球に使う惑星です。 */
	readonly blue: PlanetType;
	/** 両チームに共通のステージです。 */
	readonly stage: Stage;
	/** 1投で進めるゲーム内の年数です。 */
	readonly shotYears: number;

	/** 1試合を通じて共通の設定です。進行不能な年数は試合開始前に拒否します。 */
	constructor(
		red: PlanetType = planetTypes[0], blue: PlanetType = planetTypes[0],
		stage: Stage = defaultStage, shotYears: number = Setting.DefaultShotYears
	) {
		if (Setting.ShotYearOptions.indexOf(shotYears) < 0) throw new Error("選択できない進行年数です。");
		this.red = red;
		this.blue = blue;
		this.stage = stage;
		this.shotYears = shotYears;
	}

	/** 予測、本番、CPU候補で共通の1投の物理計算時間（秒）です。 */
	get shotDurationSeconds(): number {
		return this.shotYears * Setting.SecondsPerYear;
	}

	/** 編集した項目だけを置き換え、他の選択と適用済みの設定を保ちます。 */
	withChanges(changes: Partial<Pick<MatchSetup, "red" | "blue" | "stage" | "shotYears">>): MatchSetup {
		return new MatchSetup(changes.red || this.red, changes.blue || this.blue, changes.stage || this.stage,
			changes.shotYears === undefined ? this.shotYears : changes.shotYears);
	}
}

/** 既存の入力感度に種類の倍率を一度だけ掛けます。CPUの仮想ドラッグもこの経路を通ります。 */
export function planetLaunchVelocity(
	type: PlanetType, dragX: number, dragY: number, worldWidthMetres: number, viewportWidthPixels: number
): Velocity {
	return calculateLaunchVelocity(dragX, dragY, worldWidthMetres, viewportWidthPixels,
		Setting.InputVelocityReferenceSeconds, Setting.DragVelocityDivisor, Setting.LaunchVelocityMultiplier * type.speed);
}

/** 毎エンド、新しい中立天体を同じ位置と円軌道の接線速度で生成します。以後は通常の多体重力で動きます。 */
export function createAsteroids(stage: Stage, sun: Planet): Planet[] {
	return stage.belt.map(([radiusAu, angleDegrees]): Planet => {
		const distance: number = radiusAu * PhysicalConstant.AstroUnit;
		const angle: number = angleDegrees * Math.PI / 180;
		const x: number = Math.cos(angle);
		const y: number = Math.sin(angle);
		const speed: number = Math.sqrt(PhysicalConstant.ConstantOfGravitation * sun.mass / distance);
		return new Planet(GameBalance.StoneRadiusMetres * GameBalance.AsteroidSizeRatio, GameBalance.AsteroidMassKg,
			new Pos(sun.pos.x + distance * x, sun.pos.y + distance * y),
			new Velocity(-speed * y, speed * x), undefined, GameBalance.AsteroidCollisionRadiusMetres);
	});
}
