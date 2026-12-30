import {GameText} from "./language";
import {OrbitScoreEvaluator} from "./orbit_score";
import {PhysicalConstant} from "./physical_constant";
import {Setting} from "./setting";

/** Rules UI内の一行へ適用する意味上の表示styleです。 */
export enum RuleLineStyle {
	/** 通常の説明文です。 */
	Body = "Body",
	/** PlanetCurling固有の重要ルールです。 */
	Emphasis = "Emphasis",
	/** 初心者向け説明より弱く表示する数式・閾値です。 */
	Detail = "Detail"
}

/** 翻訳可能な一行の文言と表示上の意味を保持します。 */
export class RuleLine {
	/** 選択言語で表示する文です。 */
	readonly text: string;
	/** 見出し以外の表示styleです。 */
	readonly style: RuleLineStyle;

	/** 一行の文言と表示styleを保持します。 */
	constructor(text: string, style: RuleLineStyle = RuleLineStyle.Body) {
		this.text = text;
		this.style = style;
	}
}

/** 1ページ内の小見出しと複数行をまとめます。 */
export class RuleSection {
	/** 小見出しです。 */
	readonly title: string;
	/** 小見出しに属する説明行です。 */
	readonly lines: RuleLine[];

	/** 小見出しと表示順を保持します。 */
	constructor(title: string, lines: RuleLine[]) {
		this.title = title;
		this.lines = lines;
	}
}

/** Rules Overlayの1ページ分をAkashic非依存データとして保持します。 */
export class RulePage {
	/** ページ最上部の題名です。 */
	readonly title: string;
	/** ページ内の表示順付きsectionです。 */
	readonly sections: RuleSection[];

	/** 題名とsectionを保持します。 */
	constructor(title: string, sections: RuleSection[]) {
		this.title = title;
		this.sections = sections;
	}
}

/** 現在のゲーム設定から生成した4ページのルール説明です。 */
export class RulesContent {
	/** Rules Overlayへ表示する4ページです。 */
	readonly pages: RulePage[];

	/** 得点定数を重複定義せず、現在のGameBalance / Settingに一致する既定Rulesを生成します。 */
	static createDefault(
		scoreEvaluator: OrbitScoreEvaluator = new OrbitScoreEvaluator(),
		shotDurationSeconds: number = Setting.SimulationDurationPerShotSeconds,
		copy: GameText = new GameText()
	): RulesContent {
		const t = copy.t;
		const targetAu: string = RulesContent.formatAu(scoreEvaluator.targetRadiusMetres, 0);
		const threePointAu: string = RulesContent.formatAu(scoreEvaluator.threePointErrorMetres, 2);
		const twoPointAu: string = RulesContent.formatAu(scoreEvaluator.twoPointErrorMetres, 2);
		const onePointAu: string = RulesContent.formatAu(scoreEvaluator.onePointErrorMetres, 2);
		const velocityYears: string = RulesContent.formatYears(scoreEvaluator.velocityReferenceSeconds, copy);
		const simulationYears: string = RulesContent.formatYears(shotDurationSeconds, copy);
		return new RulesContent([
			new RulePage(t("MATCH FORMAT", "試合の流れ"), [
				new RuleSection(t("2 ENDS", "2エンド制"), [
					new RuleLine(t("Each player throws " + Setting.ShotsPerPlayerPerEnd + " planets per End.",
						"各エンドで、赤と青がそれぞれ" + Setting.ShotsPerPlayerPerEnd + "投します。")),
					new RuleLine(t("END 1: RED STARTS. BLUE HAS THE FINAL SHOT.", "第1エンド：赤が先攻、青が最後に投げます。"), RuleLineStyle.Emphasis),
					new RuleLine(t("END 2: BLUE STARTS. RED HAS THE FINAL SHOT.", "第2エンド：青が先攻、赤が最後に投げます。"), RuleLineStyle.Emphasis)
				]),
				new RuleSection(t("BETWEEN ENDS", "エンドが変わると"), [
					new RuleLine(t("The board resets between Ends.", "エンド終了時に得点が確定し、盤面がリセットされます。")),
					new RuleLine(t("Planets and trails do not carry into the next End.", "惑星と軌跡は次のエンドには残りません。")),
					new RuleLine(t("Your planet choices and stage stay the same.", "選んだ惑星・ステージ・年数は変わりません。"))
				]),
				new RuleSection(t("WIN THE MATCH", "勝敗の決め方"), [
					new RuleLine(t("Scores from both Ends are added together.", "両エンドで獲得した得点を合計します。")),
					new RuleLine(t("The player with the highest Match Total wins.", "合計得点の高いチームが勝ちです。"), RuleLineStyle.Emphasis)
				])
			]),
			new RulePage(t("GOAL & SCORE", "目標と得点"), [
				new RuleSection(t("GOAL", "目標"), [
					new RuleLine(t("Build stable scoring orbits around the Sun.", "太陽のまわりに安定した軌道を作りましょう。"))
				]),
				new RuleSection(t("SCORE", "得点の目安"), [
					new RuleLine(t("3 pts   Excellent orbit", "3点　理想的な軌道")),
					new RuleLine(t("2 pts   Good orbit", "2点　良い軌道")),
					new RuleLine(t("1 pt    Near the target orbit", "1点　目標に近い軌道")),
					new RuleLine(t("0 pt    Outside the scoring range", "0点　得点範囲の外")),
					new RuleLine(t("The rings show position-based scoring zones.", "リングは位置だけを示す目安です。"), RuleLineStyle.Emphasis),
					new RuleLine(t("Closer to the target orbit gives a smaller position error.", "目標軌道に近いほど、位置のずれは小さくなります。"))
				]),
				new RuleSection(t("POSITION + MOTION", "位置と速さがポイント"), [
					new RuleLine(t("Moving toward or away from the Sun adds a speed penalty.",
						"太陽に近づく・遠ざかる速さに応じて減点されます。"), RuleLineStyle.Emphasis),
					new RuleLine(t("Final score uses position error + radial-speed penalty.",
						"位置のずれと速度ペナルティの合計で採点します。"), RuleLineStyle.Emphasis),
					new RuleLine(t("A Stone inside a ring can still receive a lower score.", "リングの内側でも、得点が下がることがあります。"))
				]),
				new RuleSection(t("DETAILS", "詳しい計算方法"), [
					new RuleLine(t("Target orbit: " + targetAu + " from the Sun", "目標軌道：太陽から " + targetAu), RuleLineStyle.Detail),
					new RuleLine(t("Effective error = distance error + radial speed x " + velocityYears,
						"実効誤差 ＝ 位置のずれ ＋ 動径方向の速さ × " + velocityYears), RuleLineStyle.Detail),
					new RuleLine(t("3 points: <= " + threePointAu, "3点：実効誤差が " + threePointAu + " 以下"), RuleLineStyle.Detail),
					new RuleLine(t("2 points: <= " + twoPointAu, "2点：実効誤差が " + twoPointAu + " 以下"), RuleLineStyle.Detail),
					new RuleLine(t("1 point: <= " + onePointAu + "   otherwise: 0 points",
						"1点：" + onePointAu + " 以下　それより大きければ0点"), RuleLineStyle.Detail),
					new RuleLine(t("Example: 0.12 AU position + 0.05 AU speed penalty",
						"例：位置のずれ 0.12 AU ＋ 速度分 0.05 AU"), RuleLineStyle.Detail),
					new RuleLine(t("= 0.17 AU effective error => 3 points", "＝ 実効誤差 0.17 AU なので3点"), RuleLineStyle.Detail)
				])
			]),
			new RulePage(t("HOW TO PLAY", "遊び方"), [
				new RuleSection(t("THROW A PLANET", "惑星を投げよう"), [
					new RuleLine(t("1. Pull the marked planet back to aim.", "1. 光る惑星を投げたい方向の反対に引きます。")),
					new RuleLine(t("2. The arrow shows launch direction and power.", "2. 矢印の向きと長さが投球の方向と強さです。")),
					new RuleLine(t("3. Dots predict its path. The diamond marks the end.", "3. 点線が予測した軌道、白いひし形が終点です。")),
					new RuleLine(t("4. Release to launch.", "4. 指やマウスのボタンを離すと投球します。")),
					new RuleLine(t("5. The universe then advances " + simulationYears + ".",
						"5. 投球後、ゲーム内の時間が" + simulationYears + "進みます。"))
				]),
				new RuleSection(t("THE GRAVITY FIELD", "重力の変化"), [
					new RuleLine(t("Placed planets stay for the current End.", "投げた惑星はエンドが終わるまで盤面に残ります。"), RuleLineStyle.Emphasis),
					new RuleLine(t("They keep moving and their gravity changes future shots.",
						"惑星は動き続け、その引力が次の投球に影響します。"), RuleLineStyle.Emphasis),
					new RuleLine(t("EVERY SHOT CHANGES THE GRAVITY FIELD.", "投げるたびに、盤面の重力が変わります。"), RuleLineStyle.Emphasis)
				]),
				new RuleSection(t("PREDICTION / TRAIL", "予測線と実軌跡"), [
					new RuleLine(t("Dotted line: predicted path at launch.", "点線：投げる時点での予測です。")),
					new RuleLine(t("Solid line: actual path.", "実線：実際に通った軌道です。")),
					new RuleLine(t("Future planets can change the gravity field.", "次の投球で重力のかかり方が変わります。")),
					new RuleLine(t("The actual path may later differ from the prediction.",
						"その後の軌道は予測と異なることがあります。"), RuleLineStyle.Emphasis)
				])
			]),
			new RulePage(t("COLLISIONS & TACTICS", "衝突と作戦"), [
				new RuleSection(t("PLANETS CAN COLLIDE", "惑星同士の衝突"), [
					new RuleLine(t("Hit an opponent to knock it out of a scoring orbit,", "相手の惑星にぶつけて軌道を変えれば、")),
					new RuleLine(t("change its trajectory, or send it toward the Sun.", "得点圏から押し出したり、太陽に落としたりできます。")),
					new RuleLine(t("Orbiting rocks can deflect shots but never score.", "小惑星に当たると軌道は変わりますが、小惑星は得点になりません。"))
				]),
				new RuleSection(t("SUN", "太陽への吸収"), [
					new RuleLine(t("A planet that hits the Sun is absorbed.", "太陽に触れた惑星は吸収されます。"), RuleLineStyle.Emphasis),
					new RuleLine(t("ABSORBED: 0 points and removed from the gravity field.",
						"吸収された惑星は0点。引力もなくなります。"), RuleLineStyle.Emphasis)
				]),
				new RuleSection(t("CHOOSE YOUR TACTIC", "作戦を選ぼう"), [
					new RuleLine(t("Open MATCH SETTINGS before a match.", "試合前に「対戦設定」で惑星・ステージ・年数を選べます。")),
					new RuleLine(t("Heavy planets push harder. Larger ones hit more easily.", "重い惑星は押しに強く、大きい惑星は当てやすくなります。")),
					new RuleLine(t("Launch speed compares the same pull on each planet.", "初速は同じ長さだけ引いたときの速さです。")),
					new RuleLine(t("A heavier Sun curves the path more.", "太陽が重いほど、軌道は大きく曲がります。")),
					new RuleLine(t("Score, defend, or attack your opponent.", "得点を狙うか、守るか、相手を攻めるかはあなた次第です。"), RuleLineStyle.Emphasis)
				]),
				new RuleSection(t("VS CPU", "CPU対戦"), [
					new RuleLine(t("You are RED. CPU is BLUE.", "あなたは赤、CPUは青です。")),
					new RuleLine(t("Easy / Normal / Hard change shot-search precision.", "難易度によってCPUが調べる候補の数が変わります。")),
					new RuleLine(t("CPU plays by the same physics and scoring rules.",
						"物理法則と採点方法は人間もCPUも同じです。"), RuleLineStyle.Emphasis)
				])
			])
		]);
	}

	/** 既に生成済みの翻訳可能なpage dataを保持します。 */
	constructor(pages: RulePage[]) {
		if (pages.length === 0) throw new Error("rules content requires at least one page.");
		this.pages = pages;
	}

	/** metre値を現在の天文単位定数で割り、UI向けAU表記へ変換します。 */
	private static formatAu(metres: number, fractionDigits: number): string {
		return (metres / PhysicalConstant.AstroUnit).toFixed(fractionDigits) + " AU";
	}

	/** 秒数を現在の1ゲーム年設定で割り、表示言語の年数表記へ変換します。 */
	private static formatYears(seconds: number, copy: GameText): string {
		const years: number = seconds / Setting.SecondsPerYear;
		return years.toFixed(years % 1 === 0 ? 0 : 1) + copy.t(years === 1 ? " game year" : " game years", "年");
	}
}
