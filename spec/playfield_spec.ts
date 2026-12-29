import {GameClient, GameContext, RunnerGame} from "@akashic/headless-akashic";
import * as path from "path";
import {GameBalance} from "../src/game_balance";
import {LayoutRect, ResponsiveLayout} from "../src/responsive_layout";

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
			expect.objectContaining({x: sunX, y: sunY, width: layout.sunSpriteSize}),
			expect.objectContaining({x, y, width: layout.stoneSpriteSize})
		]));
		const target: g.E = entities.filter((e): boolean => (e as g.Label).text === "TARGET")[0];
		expect((target.parent as g.E).parent).toMatchObject({x: sunX, y: sunY});
		expect(stoneInputs()).toHaveLength(1);
		const hit: g.E = stoneInputs()[0];
		expect(hit.x + hit.width / 2).toBe(x);
		expect(hit.y + hit.height / 2).toBe(y);
		client.sendPointDown(x, y, 1);
		client.sendPointMove(x - 28, y + 48, 1);
		client.sendPointUp(x - 28, y + 48, 1);
		context.step();
		expect(stoneInputs()).toHaveLength(0);
	});
});
