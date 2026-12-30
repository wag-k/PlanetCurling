import {CpuCandidateGenerator} from "../src/cpu_candidate";
import {CpuShotSimulator, CpuSimulationContext} from "../src/cpu_simulation";
import {GameBalance} from "../src/game_balance";
import {CpuDifficulty} from "../src/game_session";
import {calculateLaunchVelocity} from "../src/input_velocity";
import {MatchController, Player} from "../src/match_controller";
import {MatchSetup, planetLaunchVelocity, planetTypes, stages} from "../src/match_setup";
import {createPhysicsIntegrator} from "../src/physics_integrator";
import {PhysicsWorld} from "../src/physics_world";
import {Setting} from "../src/setting";
import {SimulationRunner} from "../src/simulation_runner";
import {TrajectoryPredictor} from "../src/trajectory";

/** 本番と同じ時間、積分器で選択を反映した盤面を生成します。 */
function createMatch(setup: MatchSetup): MatchController {
	const match = new MatchController(new SimulationRunner(
		new PhysicsWorld(), createPhysicsIntegrator(Setting.IntegratorKind), Setting.PhysicsStepSeconds
	));
	match.newGame(setup);
	return match;
}

describe("惑星・ステージ選択", (): void => {
	const span = GameBalance.WorldSpanMeters;

	it("初期選択は太陽質量1.6倍・20年で、選択肢にない年数は受け付けない", (): void => {
		const match = createMatch(new MatchSetup());
		expect(match.setup.stage.name).toBe("HIGH GRAVITY");
		expect(match.centralBody.mass).toBe(GameBalance.CentralBodyMassKg * 1.6);
		expect(match.setup.shotYears).toBe(20);
		expect(match.setup.shotDurationSeconds).toBe(Setting.PredictionDurationSeconds);
		expect(Setting.ShotYearOptions).toEqual([10, 20, 30]);
		expect(() => new MatchSetup(undefined, undefined, undefined, 0)).toThrow();
	});

	it.each([10, 20, 30])("%i年の予測・本番・CPU候補は同じ期間を使い、再戦でも保持する", (years: number): void => {
		const match = createMatch(new MatchSetup(undefined, undefined, stages[0], years));
		const runner = match.simulationRunner;
		const stone = match.activeStone!;
		const duration = years * Setting.SecondsPerYear;
		const predictor = new TrajectoryPredictor(Setting.IntegratorKind, Setting.PhysicsStepSeconds,
			Setting.PredictionDurationSeconds, Setting.TrajectorySampleIntervalSeconds);
		const velocity = planetLaunchVelocity(match.setup.red, -150, 100, span, 1280);
		const path = predictor.predict(runner.world, stone.body, velocity, runner.getCollisionSystem(),
			match.setup.shotDurationSeconds);
		expect(path[path.length - 1].elapsedSeconds).toBe(duration);
		match.setActiveStoneVelocity(velocity);
		match.releaseActiveStone();
		expect(match.advanceSimulation(duration / 2)).toBe(duration / 2);
		expect(match.simulationProgress).toBe(0.5);
		expect(match.advanceSimulation(duration)).toBe(duration / 2);
		expect(match.simulationProgress).toBe(1);
		expect(stone.actualTrajectory).toEqual(path);
		expect(match.completeTurnTransition()).toBe(true);
		expect(CpuSimulationContext.fromMatchController(match).simulationDurationSeconds).toBe(duration);
		match.newGame();
		expect(match.setup.shotYears).toBe(years);
		expect(match.simulationProgress).toBe(0);
	});

	it("従来の設定も維持し、各惑星の比較値が接触半径、質量、初速度に反映される", (): void => {
		const classic = createMatch(new MatchSetup(undefined, undefined, stages[0], 10));
		expect(classic.simulationRunner.world.bodies).toHaveLength(2);
		expect(classic.activeStone!.body.mass).toBe(GameBalance.StoneMassKg);
		expect(classic.centralBody.mass).toBe(GameBalance.CentralBodyMassKg);
		const base = calculateLaunchVelocity(50, -100, span, 1280);
		expect(planetLaunchVelocity(classic.setup.red, 50, -100, span, 1280)).toEqual(base);
		for (const type of planetTypes) {
			const match = createMatch(new MatchSetup(type));
			const body = match.activeStone!.body;
			expect(body.mass).toBe(GameBalance.StoneMassKg * type.mass);
			expect(body.collisionRadiusMetres).toBe(GameBalance.StoneCollisionRadiusMetres * type.radius);
			const velocity = planetLaunchVelocity(type, 50, -100, span, 1280);
			expect(velocity.x).toBeCloseTo(base.x * type.speed, 10);
			expect(velocity.y).toBeCloseTo(base.y * type.speed, 10);
		}
	});

	it("太陽質量に応じて同じ初期条件でも軌道が変わり、標準の定数は上書きしない", (): void => {
		const positions = stages.slice(0, 3).map(stage => {
			const match = createMatch(new MatchSetup(undefined, undefined, stage));
			expect(match.centralBody.mass).toBe(GameBalance.CentralBodyMassKg * stage.sunMass);
			expect(match.asteroids).toHaveLength(0);
			match.releaseActiveStone();
			match.advanceSimulation(Setting.PhysicsStepSeconds);
			return match.stones[0].body.pos.x;
		});
		expect(positions[1]).toBeLessThan(positions[0]);
		expect(positions[2]).toBeGreaterThan(positions[0]);
	});

	it("小惑星とぶつかる予測・本番と、次のBlueの候補simulationは同じ世界で一致する", (): void => {
		const match = createMatch(new MatchSetup(planetTypes[3], planetTypes[2], stages[3], 10));
		const runner = match.simulationRunner;
		const initial = runner.world.clone();
		const red = match.activeStone!;
		expect(match.asteroids).toHaveLength(5);
		expect(match.stones).toEqual([red]);
		const prediction = new TrajectoryPredictor(Setting.IntegratorKind, Setting.PhysicsStepSeconds,
			match.setup.shotDurationSeconds, Setting.TrajectorySampleIntervalSeconds);
		const velocity = planetLaunchVelocity(match.setup.red, -150, 100, span, 1280);
		const path = prediction.predict(runner.world, red.body, velocity, runner.getCollisionSystem());
		expect(runner.world.bodies).toEqual(initial.bodies);
		match.setActiveStoneVelocity(velocity);
		match.releaseActiveStone();
		match.advanceSimulation(match.setup.shotDurationSeconds);
		expect(red.actualTrajectory).toEqual(path);
		expect(match.consumeCollisionEvents().some(event =>
			[event.firstBody, event.secondBody].includes(red.body)
				&& match.asteroids.some(rock => rock === event.firstBody || rock === event.secondBody))).toBe(true);
		expect(match.asteroids[0].pos).not.toEqual(initial.bodies[1].pos);
		expect(match.currentEndBlueScore).toBe(0);
		expect(match.completeTurnTransition()).toBe(true);
		const context = CpuSimulationContext.fromMatchController(match);
		const beforeCpu = runner.world.clone();
		expect(context.planetType).toBe(planetTypes[2]);
		const gen = new CpuCandidateGenerator(span, 1280);
		const coarse = gen.generateGlobalCandidates(CpuDifficulty.Normal, context.planetType);
		const local = gen.generateRefinementCandidates(CpuDifficulty.Normal, coarse[0], coarse, context.planetType);
		for (const candidate of [coarse[0], local[0]]) {
			expect(candidate.velocity).toEqual(planetLaunchVelocity(match.setup.blue,
				candidate.virtualDragXPixels, candidate.virtualDragYPixels, span, 1280));
		}
		const result = new CpuShotSimulator().simulate(context, local[0]);
		expect(runner.world.bodies).toEqual(beforeCpu.bodies);
		expect(result.finalStoneStates).toHaveLength(2);
		match.setActiveStoneVelocity(local[0].velocity);
		match.releaseActiveStone();
		match.advanceSimulation(match.setup.shotDurationSeconds);
		expect(match.currentEndBlueScore).toBe(result.metrics.cpuScore);
		expect(match.currentEndRedScore).toBe(result.metrics.humanScore);
		expect(match.stones[1].body.pos.x).toBe(result.finalStoneStates[1].xMetres);
	}, 20000);

	it("次エンドと再戦で小惑星を作り直し、標準へ変更すると中立天体が残らない", (): void => {
		const setup = new MatchSetup(planetTypes[1], planetTypes[2], stages[3], 10);
		const match = createMatch(setup);
		const first = match.asteroids;
		const initial = first.map(rock => rock.clone());
		// 一投一ステップの進行用runnerでなく本番時間を使い、吸収済みの参照も検査します。
		first[0].pos.x = match.centralBody.pos.x + GameBalance.CentralBodyCollisionRadiusMetres;
		first[0].pos.y = match.centralBody.pos.y;
		for (let i = 0; i < match.maximumShotsPerEnd; ++i) {
			expect(match.releaseActiveStone()).toBe(true);
			match.advanceSimulation(match.setup.shotDurationSeconds);
			if (i === 0) expect(match.simulationRunner.world.bodies).not.toContain(first[0]);
			match.completeTurnTransition();
		}
		expect(match.completeEndTransition()).toBe(true);
		expect(match.setup).toBe(setup);
		expect(match.activeStone!.owner).toBe(Player.Blue);
		expect(match.activeStone!.body.mass).toBe(GameBalance.StoneMassKg * setup.blue.mass);
		expect(match.asteroids).toEqual(initial);
		expect(first.some(rock => match.simulationRunner.world.bodies.includes(rock))).toBe(false);
		const second = match.asteroids;
		match.newGame();
		expect(match.activeStone!.owner).toBe(Player.Red);
		expect(match.setup).toBe(setup);
		expect(match.asteroids).toEqual(initial);
		expect(match.asteroids[0]).not.toBe(second[0]);
		match.newGame(new MatchSetup());
		expect(match.simulationRunner.world.bodies).toEqual([match.centralBody, match.activeStone!.body]);
		expect(match.asteroids).toHaveLength(0);
	}, 30000);
});
