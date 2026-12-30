import {GameClient, GameContext, RunnerGame} from "@akashic/headless-akashic";
import * as path from "path";
import {CpuSettings} from "../src/cpu_settings";
import {GameBalance} from "../src/game_balance";
import {CurlingStone} from "../src/match_controller";
import {planetTypes, stages} from "../src/match_setup";
import {LayoutRect, ResponsiveLayout} from "../src/responsive_layout";
import {Setting} from "../src/setting";

/** 実際に表示されているEntityだけを集め、非表示のモーダルやボタンを除外します。 */
function visibleEntities(parent: g.Scene | g.E): g.E[] {
	const result: g.E[] = [];
	(parent.children || []).forEach((child: g.E): void => {
		if (child.visible()) result.push(child, ...visibleEntities(child));
	});
	return result;
}

/** Akashicの実際の入力経路を通して、矩形の中央を1回タップします。 */
function tap(context: GameContext, client: GameClient<RunnerGame>, rect: LayoutRect): void {
	const x: number = rect.x + rect.width / 2;
	const y: number = rect.y + rect.height / 2;
	client.sendPointDown(x, y, 1);
	client.sendPointUp(x, y, 1);
	context.step();
}

/** 固定論理解像度で生成したSceneの子要素を操作して、描画と入力の整合を確認します。 */
describe("PlanetCurling playfield", (): void => {
	const layout: ResponsiveLayout = ResponsiveLayout.calculate(1280, 720, 1280, 720);
	let context: GameContext;
	let client: GameClient<RunnerGame>;
	let scene: g.Scene;

	beforeEach(async (): Promise<void> => {
		context = new GameContext({gameJsonPath: path.join(__dirname, "..", "game.json")});
		client = await context.getGameClient();
		context.step();
		scene = client.game!.scene()! as unknown as g.Scene;
	});
	afterEach(async (): Promise<void> => context.destroy());

	/** ゲーム盤の大型透明入力領域だけを選びます。 */
	function stoneInputs(): g.E[] {
		return visibleEntities(scene).filter((node): boolean => node.touchable && node.width === layout.stoneTouchTargetSize);
	}

	/** HUDの小さなアイコンと太陽を除き、盤上の惑星だけを投球順で返します。 */
	function boardPlanets(): g.Sprite[] {
		return visibleEntities(scene).filter((node): node is g.Sprite =>
			!!(node as g.Sprite).src && node.width === layout.stoneSpriteSize && node.anchorX === 0.5 && node.anchorY === 0.5);
	}

	it("太陽・軌道・操作中の惑星を物理座標の中心に揃え、投球中は入力を外す", (): void => {
		expect(stoneInputs()).toHaveLength(0);
		tap(context, client, layout.localTwoPlayerButtonRect);
		const entities: g.E[] = visibleEntities(scene);
		const pixelsPerMetre: number = layout.boardRect.width / GameBalance.WorldSpanMeters;
		const x: number = Math.floor(GameBalance.ShotStartXMetres * pixelsPerMetre);
		const y: number = Math.floor(GameBalance.ShotStartYMetres * pixelsPerMetre);
		const sunX: number = Math.floor(GameBalance.CentralBodyStartXMetres * pixelsPerMetre);
		const sunY: number = Math.floor(GameBalance.CentralBodyStartYMetres * pixelsPerMetre);
		const bodies: g.E[] = entities.filter((e): boolean => !!(e as g.Sprite).src && e.anchorX === 0.5 && e.anchorY === 0.5);
		expect(bodies).toEqual(expect.arrayContaining([
			expect.objectContaining({x: sunX, y: sunY, width: layout.sunSpriteSize, srcX: 256, srcY: 0}),
			expect.objectContaining({x, y, width: layout.stoneSpriteSize, srcX: 0, srcY: 0, srcWidth: 128, srcHeight: 128})
		]));
		const target: g.E = entities.filter((e): boolean => (e as g.Label).text === "TARGET")[0];
		expect((target.parent as g.E).parent).toMatchObject({x: sunX, y: sunY});
		const path = entities.filter((e): boolean => "stone" in e)[0];
		expect(path).toBeDefined();
		expect(entities.indexOf(path)).toBeLessThan(entities.indexOf(target));
		expect(entities.indexOf(target)).toBeLessThan(entities.indexOf(bodies[0]));
		expect(stoneInputs()).toHaveLength(1);
		const hit: g.E = stoneInputs()[0];
		expect(hit.x + hit.width / 2).toBe(x);
		expect(hit.y + hit.height / 2).toBe(y);
		client.sendPointDown(x, y, 1);
		client.sendPointMove(x - 28, y + 48, 1);
		context.step();
		expect(texts().some(text => text.indexOf("Release to launch") === 0 && text.endsWith("m/s"))).toBe(true);
		client.sendPointUp(x - 28, y + 48, 1);
		context.step();
		expect(stoneInputs()).toHaveLength(0);
		expect(texts()).toContain("RED SHOT");
		expect(texts().some(text => text.indexOf("Release to launch") === 0)).toBe(false);
	});

	it("リリースした惑星だけが一度目をつぶり、弾んで通常の顔と大きさに戻る", (): void => {
		tap(context, client, layout.localTwoPlayerButtonRect);
		const red = boardPlanets()[0];
		const x = red.x;
		const y = red.y;
		client.sendPointDown(x, y, 1);
		client.sendPointMove(x - 48, y + 92, 1);
		context.step();
		expect(red).toMatchObject({srcY: 0, scaleX: 1, scaleY: 1});
		client.sendPointUp(x - 48, y + 92, 1);
		context.step();
		expect(red.srcY).toBe(red.srcHeight);
		expect(red.scaleX).toBeGreaterThan(1);
		expect(red.scaleY).toBeLessThan(1);
		// 太陽とチーム欄のアイコンは通常顔のままにします。
		const squinting = visibleEntities(scene).filter(e => (e as g.Sprite).srcY === red.srcHeight);
		expect(squinting).toEqual([red]);
		for (let i = 0; i < 5; ++i) context.step();
		expect(red.scaleY).toBeGreaterThan(red.scaleX);
		expect(red.srcY).toBe(red.srcHeight);
		expect(red.y).toBeLessThan(y);
		for (let i = 0; i < client.game!.fps; ++i) context.step();
		expect(red).toMatchObject({srcY: 0, scaleX: 1, scaleY: 1});
	});

	it("照準待ちの静止盤面を毎フレーム再描画せず、入力すると再び同期する", (): void => {
		tap(context, client, layout.localTwoPlayerButtonRect);
		for (let i: number = 0; i < client.game!.fps; ++i) context.step();
		const target = visibleEntities(scene).filter(e => (e as g.Label).text === "TARGET")[0];
		const center = (target.parent as g.E).parent as g.E;
		const sync = jest.spyOn(center, "modified");
		context.step();
		expect(sync).not.toHaveBeenCalled();
		const stone = stoneInputs()[0];
		tap(context, client, new LayoutRect(stone.x, stone.y, stone.width, stone.height));
		expect(sync).toHaveBeenCalled();
		sync.mockRestore();
	});

	/** 操作ボタン・スコア・案内のうち、その時点で見えている文字を取得します。 */
	function texts(): string[] {
		return visibleEntities(scene).map((node: g.E): string => (node as g.Label).text).filter(Boolean);
	}

	/** 比較表の列と各チームのボタンを、表示と同じ配置規則でタップします。 */
	function choosePlanet(index: number, red: boolean): void {
		const setup = layout.setup;
		tap(context, client, setup.teamButton(setup.column(setup.planets, index, planetTypes.length), red));
	}

	/** ステージ名や画像の上からもカード全体で選択できることを確認します。 */
	function chooseStage(index: number): void {
		const setup = layout.setup;
		tap(context, client, setup.column(setup.stages, index, stages.length));
	}

	/** 画面に並ぶゲーム年の選択肢をタップします。 */
	function chooseYears(years: number): void {
		const options = Setting.ShotYearOptions;
		tap(context, client, layout.setup.column(layout.setup.years, options.indexOf(years), options.length));
	}

	/** 遊び方の3ページ目まで進み、表示期間を取得してモーダルを閉じます。 */
	function readPlayInstructions(button: LayoutRect): string {
		tap(context, client, button);
		tap(context, client, layout.rulesNextButtonRect);
		tap(context, client, layout.rulesNextButtonRect);
		const result = texts().join(" ");
		tap(context, client, layout.rulesCloseButtonRect);
		return result;
	}

	/** 参照画像で判別し、色や大きさが似た他の天体は除きます。 */
	function sprites(id: string): g.Sprite[] {
		const sheet = scene.asset.getImageById(id);
		return visibleEntities(scene).filter((node): node is g.Sprite => (node as g.Sprite).src === sheet);
	}

	it("両チームに同種の惑星を選べ、キャンセル・リセット・再編集を区別する", (): void => {
		const setup = layout.setup;
		tap(context, client, layout.howToPlayButtonRect);
		tap(context, client, layout.rulesCloseButtonRect);
		tap(context, client, setup.open);
		expect(texts()).toEqual(expect.arrayContaining(["Mass", "Hit radius", "Launch speed", "RED  /  CLASSIC", "BLUE  /  CLASSIC"]));
		planetTypes.forEach(type => {
			expect(texts()).toContain(type.name);
			[type.mass, type.speed, type.radius].forEach(value => expect(texts()).toContain(value.toFixed(1) + "x"));
		});
		stages.forEach(stage => expect(texts()).toContain(stage.name));
		choosePlanet(3, true);
		choosePlanet(3, false);
		chooseStage(2);
		expect(texts()).toEqual(expect.arrayContaining(["RED  /  AURORA", "BLUE  /  AURORA"]));
		tap(context, client, setup.apply);
		expect(texts()).toContain("HIGH GRAVITY");
		expect(sprites("planets").map(sprite => sprite.srcX)).toEqual([256, 256]);
		tap(context, client, setup.open);
		choosePlanet(1, false);
		chooseStage(1);
		tap(context, client, setup.cancel);
		expect(texts()).toContain("HIGH GRAVITY");
		expect(texts()).not.toContain("LOW GRAVITY");
		tap(context, client, layout.howToPlayButtonRect);
		expect(sprites("planets").filter(sprite => sprite.width === 58 && sprite.srcX === 256)).toHaveLength(12);
		tap(context, client, layout.rulesCloseButtonRect);
		tap(context, client, setup.open);
		expect(texts()).toContain("BLUE  /  AURORA");
		tap(context, client, setup.reset);
		expect(texts()).toEqual(expect.arrayContaining(["RED  /  CLASSIC", "BLUE  /  CLASSIC"]));
		tap(context, client, setup.apply);
		expect(sprites("planets")).toHaveLength(0);
		tap(context, client, layout.vsCpuButtonRect);
		expect(texts()).toContain("HIGH GRAVITY");
		expect(texts()).not.toContain("CLASSIC");
		expect(texts()).toContain("YOUR TURN");
		expect(boardPlanets()).toHaveLength(1);
	});

	it("惑星と小惑星を設定し、投球表情、移動、入力、得点の対象を区別する", (): void => {
		tap(context, client, layout.setup.open);
		choosePlanet(1, true);
		choosePlanet(2, false);
		chooseStage(3);
		tap(context, client, layout.vsCpuButtonRect);
		expect(texts()).toContain("APPLY");
		expect(stoneInputs()).toHaveLength(0);
		tap(context, client, layout.setup.apply);
		expect(texts()).toContain("ASTEROID BELT");
		expect(sprites("asteroids")).toHaveLength(0);
		tap(context, client, layout.localTwoPlayerButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["ASTEROID BELT", "LOCAL 2P", "RED TURN"]));
		const rocks = sprites("asteroids");
		expect(rocks).toHaveLength(5);
		expect(rocks.every(rock => !rock.touchable)).toBe(true);
		const positions = rocks.map(rock => [rock.x, rock.y]);
		const red = sprites("planets").find(sprite => sprite.width === Math.round(layout.stoneSpriteSize * planetTypes[1].radius))!;
		expect(red).toMatchObject({srcX: 0, srcY: 0});
		expect(stoneInputs()).toHaveLength(1);
		tap(context, client, layout.scoreDetailsButtonRect);
		expect(sprites("planets").filter(sprite => sprite.width === 38).map(sprite => sprite.srcX)).toEqual([0, 0, 0, 128, 128, 128]);
		tap(context, client, layout.scoreDetailsCloseButtonRect);
		client.sendPointDown(red.x, red.y, 1);
		client.sendPointMove(red.x - 60, red.y + 110, 1);
		context.step();
		expect(rocks.map(rock => [rock.x, rock.y])).toEqual(positions);
		const trail = visibleEntities(scene).find(node => "stone" in node) as g.E & {stone: CurlingStone};
		const before = trail.stone.predictedTrajectory;
		expect(before.length).toBeGreaterThan(1);
		client.sendPointMove(red.x - 61, red.y + 110, 1);
		context.step();
		expect(trail.stone.predictedTrajectory).toEqual(before);
		client.sendPointUp(red.x - 61, red.y + 110, 1);
		context.step();
		expect(red.srcY).toBe(red.srcHeight);
		expect(trail.stone.predictedTrajectory).not.toEqual(before);
		expect(stoneInputs()).toHaveLength(0);
		for (let i = 0; i < client.game!.fps; ++i) context.step();
		expect(rocks.map(rock => [rock.x, rock.y])).not.toEqual(positions);
		expect(red.srcY).toBe(0);
		const frames = Math.ceil(Setting.SimulationDurationPerShotSeconds / Setting.SimulationSecondsPerSecond * client.game!.fps);
		for (let i = client.game!.fps; i < frames; ++i) context.step();
		expect(trail.stone.actualTrajectory).toEqual(trail.stone.predictedTrajectory);
		expect(texts()).toContain("BLUE TURN");
		expect(stoneInputs()).toHaveLength(1);
		expect(sprites("planets").some(sprite => sprite.srcX === 128
			&& sprite.width === Math.round(layout.stoneSpriteSize * planetTypes[2].radius))).toBe(true);
	}, 20000);

	it("タイトルのルール4ページを移動し、閉じるまで背面の対戦を開始しない", (): void => {
		tap(context, client, layout.howToPlayButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["MATCH FORMAT", "THROW ORDER", "1 / 4"]));
		tap(context, client, layout.localTwoPlayerButtonRect);
		tap(context, client, layout.rulesPreviousButtonRect);
		expect(texts()).toContain("1 / 4");
		tap(context, client, layout.rulesNextButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["GOAL & SCORE", "2 / 4"]));
		expect(texts()).not.toContain("THROW ORDER");
		tap(context, client, layout.rulesNextButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["PULL", "LAUNCH", "3 / 4"]));
		tap(context, client, layout.rulesNextButtonRect);
		tap(context, client, layout.rulesNextButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["COLLISIONS & TACTICS", "4 / 4"]));
		tap(context, client, layout.rulesPreviousButtonRect);
		expect(texts()).toContain("3 / 4");
		tap(context, client, layout.rulesCloseButtonRect);
		expect(texts()).not.toContain("3 / 4");
		expect(stoneInputs()).toHaveLength(0);
		tap(context, client, layout.localTwoPlayerButtonRect);
		expect(stoneInputs()).toHaveLength(1);
	});

	it("言語だけを切り替え、選んだ年数・惑星・難易度を保って日本語で対戦できる", (): void => {
		tap(context, client, layout.hardDifficultyButtonRect);
		tap(context, client, layout.setup.open);
		chooseYears(30);
		choosePlanet(1, true);
		chooseStage(3);
		tap(context, client, layout.setup.apply);
		tap(context, client, layout.languageButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["English", "対戦設定", "小惑星帯", "30年", "CPU対戦", "ふたりで対戦"]));
		expect(texts()).not.toContain("LOCAL 2P");
		tap(context, client, layout.setup.open);
		expect(texts()).toEqual(expect.arrayContaining(["1投の年数", "質量", "初速", "赤  /  ミント", "太陽質量 1.6倍"]));
		tap(context, client, layout.setup.cancel);
		expect(readPlayInstructions(layout.howToPlayButtonRect)).toContain("30年進みます");
		tap(context, client, layout.vsCpuButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["CPU戦  /  むずかしい", "あなたの番", "中断", "目標軌道", "3点", "赤1    -"]));
		tap(context, client, layout.predictionButtonRect);
		expect(texts()).toContain("予測線  非表示");
		tap(context, client, layout.scoreDetailsButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["得点の内訳   /   第1エンド", "位置のずれ", "実効誤差", "青3"]));
		tap(context, client, layout.scoreDetailsCloseButtonRect);
		tap(context, client, layout.pauseButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["試合を中断中", "再開", "試合を終了してタイトルへ"]));
		tap(context, client, layout.quitButtonRect);
		tap(context, client, layout.languageButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["日本語", "ASTEROID BELT", "30 YR"]));
		expect(texts()).not.toContain("対戦設定");
		expect(scene.children).toHaveLength(1);
		tap(context, client, layout.vsCpuButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["VS CPU   /   HARD", "PREDICTION  OFF", "TRAILS  ON"]));
		expect(stoneInputs()).toHaveLength(1);
	});

	it("言語ボタンを押したまま別の指で試合を始めても対戦を破棄しない", (): void => {
		const button = layout.languageButtonRect;
		client.sendPointDown(button.x + 20, button.y + 20, 2);
		context.step();
		tap(context, client, layout.localTwoPlayerButtonRect);
		const input = stoneInputs()[0];
		client.sendPointUp(button.x + 20, button.y + 20, 2);
		context.step();
		expect(texts()).toContain("RED TURN");
		expect(stoneInputs()).toEqual([input]);
	});

	it("設定で年数を変更するとタイトル・ルール・予測・進行・次の手番に反映する", (): void => {
		const setup = layout.setup;
		expect(texts()).toContain("20 YR");
		expect(readPlayInstructions(layout.howToPlayButtonRect)).toContain("20 game years");
		tap(context, client, setup.open);
		chooseYears(30);
		tap(context, client, setup.apply);
		expect(texts()).toContain("30 YR");
		tap(context, client, setup.open);
		chooseYears(10);
		tap(context, client, setup.cancel);
		expect(texts()).toContain("30 YR");
		tap(context, client, setup.open);
		tap(context, client, setup.reset);
		tap(context, client, setup.apply);
		expect(texts()).toContain("20 YR");
		tap(context, client, setup.open);
		chooseYears(10);
		chooseStage(0);
		choosePlanet(1, false);
		tap(context, client, setup.apply);
		expect(readPlayInstructions(layout.howToPlayButtonRect)).toContain("10 game years");
		tap(context, client, layout.localTwoPlayerButtonRect);
		expect(readPlayInstructions(layout.rulesButtonRect)).toContain("10 game years");
		const stone = stoneInputs()[0];
		const x = stone.x + stone.width / 2;
		const y = stone.y + stone.height / 2;
		client.sendPointDown(x, y, 1);
		client.sendPointMove(x - 150, y + 100, 1);
		client.sendPointUp(x - 150, y + 100, 1);
		context.step();
		const trail = visibleEntities(scene).find(node => "stone" in node) as g.E & {stone: CurlingStone};
		const path = trail.stone.predictedTrajectory;
		expect(path[path.length - 1].elapsedSeconds).toBe(10 * Setting.SecondsPerYear);
		expect(texts().some(text => text.indexOf("Year ") === 0 && text.endsWith(" / 10.0"))).toBe(true);
		const frames = Math.ceil(10 * Setting.SecondsPerYear / Setting.SimulationSecondsPerSecond * client.game!.fps);
		for (let i = 0; i < frames; ++i) context.step();
		expect(trail.stone.actualTrajectory).toEqual(path);
		expect(texts()).toContain("BLUE TURN");
	});

	it("中断は背面入力・年数・発射演出を止め、再開とタイトルへの終了を選べる", (): void => {
		tap(context, client, layout.setup.open);
		chooseYears(30);
		choosePlanet(1, false);
		chooseStage(0);
		tap(context, client, layout.setup.apply);
		tap(context, client, layout.localTwoPlayerButtonRect);
		const stone = stoneInputs()[0];
		const area = new LayoutRect(stone.x, stone.y, stone.width, stone.height);
		tap(context, client, layout.pauseButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["GAME PAUSED", "RESUME", "QUIT TO TITLE"]));
		tap(context, client, area);
		tap(context, client, layout.rulesButtonRect);
		expect(texts()).not.toContain("1 / 4");
		expect(texts()).toContain("RED TURN");
		const quit = layout.quitButtonRect;
		client.sendPointDown(quit.x + 30, quit.y + 30, 1);
		client.sendPointUp(quit.right + 30, quit.bottom + 30, 1);
		context.step();
		expect(texts()).toContain("GAME PAUSED");
		tap(context, client, layout.resumeButtonRect);
		tap(context, client, area);
		const year = texts().find(text => text.indexOf("Year ") === 0)!;
		expect(year).toContain("/ 30.0");
		const red = boardPlanets()[0];
		const scale = red.scaleY;
		tap(context, client, layout.pauseButtonRect);
		for (let i = 0; i < client.game!.fps; ++i) context.step();
		expect(texts()).toContain(year);
		expect(red.scaleY).toBe(scale);
		tap(context, client, layout.resumeButtonRect);
		for (let i = 0; i < 5; ++i) context.step();
		expect(texts()).not.toContain(year);
		expect(red.scaleY).not.toBe(scale);
		tap(context, client, layout.pauseButtonRect);
		tap(context, client, layout.quitButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["MATCH SETTINGS", "CLASSIC", "30 YR"]));
		expect(texts()).not.toContain("GAME PAUSED");
		expect(stoneInputs()).toHaveLength(0);
		tap(context, client, layout.localTwoPlayerButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["RED TURN", "R1    -", "END 1 / 2"]));
		expect(texts()).not.toContain("MATCH SETTINGS");
		expect(stoneInputs()).toHaveLength(1);
		expect(boardPlanets()[0]).not.toBe(red);
	});

	it("投球中に得点表を開くと年数・背面操作を停止し、閉じると再開する", (): void => {
		tap(context, client, layout.localTwoPlayerButtonRect);
		const stone: g.E = stoneInputs()[0];
		tap(context, client, new LayoutRect(stone.x, stone.y, stone.width, stone.height));
		const year = texts().find(text => text.indexOf("Year ") === 0);
		expect(year).toBeDefined();
		const red = boardPlanets()[0];
		const squashed = red.scaleY;
		expect(squashed).toBeLessThan(1);
		tap(context, client, layout.scoreDetailsButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["SCORE DETAILS   /   END 1", "R1", "B3", "EFFECTIVE"]));
		tap(context, client, layout.trailsButtonRect);
		for (let frame: number = 0; frame < 10; ++frame) context.step();
		expect(texts()).toContain(year);
		expect(red).toMatchObject({srcY: red.srcHeight, scaleY: squashed});
		tap(context, client, layout.scoreDetailsCloseButtonRect);
		for (let frame: number = 0; frame < 10; ++frame) context.step();
		expect(texts()).not.toContain("EFFECTIVE");
		expect(texts()).toContain("TRAILS  ON");
		expect(texts().find(text => text.indexOf("Year ") === 0)).not.toBe(year);
		expect(red.srcY).toBe(red.srcHeight);
		expect(red.scaleY).toBeGreaterThan(squashed);
	});

	/** 速度を与えずに手番の惑星をリリースし、物理シミュレーションが終わるまで進めます。 */
	function playEnd(): void {
		const shotFrames: number = Math.ceil(Setting.SimulationDurationPerShotSeconds
			/ Setting.SimulationSecondsPerSecond * client.game!.fps);
		for (let i: number = 0; i < Setting.ShotsPerPlayerPerEnd * 2; ++i) {
			const targets = stoneInputs();
			expect(targets).toHaveLength(1);
			const stone: g.E = targets[0];
			tap(context, client, new LayoutRect(stone.x, stone.y, stone.width, stone.height));
			for (let frame: number = 0; frame <= shotFrames; ++frame) context.step();
		}
	}

	it("2エンドの盤面操作、結果ボタン、再戦を切り替える", (): void => {
		tap(context, client, layout.localTwoPlayerButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["LOCAL 2P", "RED TURN", "END 1 / 2"]));
		playEnd();
		expect(texts()).toEqual(expect.arrayContaining(["END 1 COMPLETE", "NEXT END", "BLUE STARTS NEXT END"]));
		expect(texts()).not.toContain("REMATCH");
		expect(stoneInputs()).toHaveLength(0);
		tap(context, client, layout.nextEndButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["END 2 / 2", "BLUE TURN", "B1    -"]));
		expect(texts()).not.toContain("NEXT END");
		playEnd();
		expect(texts()).toEqual(expect.arrayContaining(["FINAL SCORE", "END 1", "END 2", "MATCH TOTAL", "CHANGE MODE", "REMATCH"]));
		expect(texts()).not.toContain("NEXT END");
		tap(context, client, layout.rematchButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["LOCAL 2P", "END 1 / 2", "RED TURN"]));
		expect(texts()).toEqual(expect.arrayContaining(["R1    -", "R2    -", "R3    -", "B1    -", "B2    -", "B3    -"]));
		expect(texts().filter(text => text === "0")).toHaveLength(4);
		expect(texts()).not.toContain("FINAL SCORE");
		expect(stoneInputs()).toHaveLength(1);
	}, 20000);

	it("CPU難易度と表示設定を切り替え、CPU思考中は投球を受け付けない", (): void => {
		tap(context, client, layout.easyDifficultyButtonRect);
		tap(context, client, layout.vsCpuButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["VS CPU   /   EASY", "YOUR TURN", "PREDICTION  ON", "TRAILS  ON"]));
		tap(context, client, layout.predictionButtonRect);
		tap(context, client, layout.trailsButtonRect);
		expect(texts()).toEqual(expect.arrayContaining(["PREDICTION  OFF", "TRAILS  OFF"]));
		const stone = stoneInputs()[0];
		tap(context, client, new LayoutRect(stone.x, stone.y, stone.width, stone.height));
		expect(texts().some(text => text.indexOf("Year ") === 0)).toBe(true);
		const frames = Math.ceil(Setting.SimulationDurationPerShotSeconds / Setting.SimulationSecondsPerSecond * client.game!.fps);
		for (let i: number = 0; i <= frames; ++i) context.step();
		expect(stoneInputs()).toHaveLength(0);
		const thinking = texts().find(text => text.indexOf("CPU THINKING") === 0);
		expect(thinking).toBeDefined();
		tap(context, client, layout.rulesButtonRect);
		for (let i: number = 0; i < 10; ++i) context.step();
		expect(texts()).toEqual(expect.arrayContaining(["MATCH FORMAT", "1 / 4", thinking]));
		tap(context, client, layout.rulesCloseButtonRect);
		expect(texts()).not.toContain(thinking);
		const resumed = texts().find(text => text.indexOf("CPU THINKING") === 0);
		expect(resumed).toBeDefined();
		tap(context, client, layout.pauseButtonRect);
		for (let i = 0; i < 10; ++i) context.step();
		expect(texts()).toEqual(expect.arrayContaining(["GAME PAUSED", resumed]));
		tap(context, client, layout.resumeButtonRect);
		expect(texts()).not.toContain(resumed);
		expect(stoneInputs()).toHaveLength(0);
		const blue = boardPlanets().find(planet => planet.srcX === planet.srcWidth)!;
		expect(blue.srcY).toBe(0);
		// headlessのstepは34msで、30fpsでは時折2フレーム進むため、実際の描画更新ごとに数えます。
		let previewFrames = 0;
		scene.onUpdate.add((): void => {
			if (texts().includes("CPU READY") && !texts().includes("GAME PAUSED")) {
				++previewFrames;
				expect(blue).toMatchObject({srcY: 0, scaleX: 1, scaleY: 1});
			}
		});
		for (let i = 0; i < 60 && !texts().includes("CPU READY"); ++i) context.step();
		expect(texts()).toContain("CPU READY");
		tap(context, client, layout.pauseButtonRect);
		for (let i = 0; i <= CpuSettings.PreviewFrames; ++i) context.step();
		expect(texts()).toEqual(expect.arrayContaining(["GAME PAUSED", "CPU READY"]));
		tap(context, client, layout.resumeButtonRect);
		for (let i = 0; i < CpuSettings.PreviewFrames && blue.srcY === 0; ++i) context.step();
		expect(previewFrames).toBe(CpuSettings.PreviewFrames);
		expect(blue.srcY).toBe(blue.srcHeight);
		expect(blue.scaleY).toBeLessThan(1);
		expect(stoneInputs()).toHaveLength(0);
		for (let i = 0; i < client.game!.fps; ++i) context.step();
		expect(blue).toMatchObject({srcY: 0, scaleX: 1, scaleY: 1});
	}, 30000);
});
