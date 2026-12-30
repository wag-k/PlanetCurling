import {CollisionEvent, CollisionEventKind} from "../src/collision";
import {
	calculateSimulationProgress, CollisionCueFilter, CollisionPresentationEvent, formatMatchResult, formatMatchResultForMode,
	TrajectoryVisibility
} from "../src/game_presentation";
import {GameMode} from "../src/game_session";
import {GameText, selectLanguage} from "../src/language";
import {MatchResult} from "../src/match_controller";
import {Pos} from "../src/motion";
import {Planet} from "../src/planet";

describe("G5 presentation pure logic", (): void => {
	it("有効な保存値を優先し、未選択時は日本語ブラウザのみ日本語で開始する", (): void => {
		expect(selectLanguage("ja-JP")).toBe("ja");
		expect(selectLanguage("ja", "unknown")).toBe("ja");
		expect(selectLanguage("ja-JP", "en")).toBe("en");
		expect(selectLanguage("en-US", "ja")).toBe("ja");
		expect(selectLanguage("fr-FR")).toBe("en");
	});

	it("日本語で対戦モード別の勝敗と衝突を表示し、既定の英語表示には干渉しない", (): void => {
		const copy = new GameText("ja");
		expect(formatMatchResultForMode(MatchResult.RedWin, GameMode.VsCpu, copy)).toBe("あなたの勝ち！");
		expect(formatMatchResultForMode(MatchResult.BlueWin, GameMode.VsCpu, copy)).toBe("CPUの勝ち！");
		expect(formatMatchResultForMode(MatchResult.RedWin, GameMode.LocalTwoPlayer, copy)).toBe("赤の勝ち！");
		expect(formatMatchResultForMode(MatchResult.BlueWin, GameMode.LocalTwoPlayer, copy)).toBe("青の勝ち！");
		expect(formatMatchResult(MatchResult.Draw, copy)).toBe("引き分け");
		const hit = new CollisionEvent(CollisionEventKind.StoneStone, new Planet(), new Planet(), new Pos(0, 0));
		const absorbed = new CollisionEvent(CollisionEventKind.StoneCentralBody, new Planet(), new Planet(), new Pos(0, 0));
		expect(new CollisionPresentationEvent(hit, copy).text).toBe("衝突！");
		expect(new CollisionPresentationEvent(absorbed, copy).text).toBe("吸収！");
		expect(new CollisionPresentationEvent(hit).text).toBe("HIT!");
	});

	it("0年・5年・10年を0%・50%・100%へ変換する", (): void => {
		expect(calculateSimulationProgress(0, 10)).toBe(0);
		expect(calculateSimulationProgress(5, 10)).toBe(0.5);
		expect(calculateSimulationProgress(10, 10)).toBe(1);
	});

	it("RedWin・BlueWin・Drawを英語overlay文言へ変換する", (): void => {
		expect(formatMatchResult(MatchResult.RedWin)).toBe("RED WINS");
		expect(formatMatchResult(MatchResult.BlueWin)).toBe("BLUE WINS");
		expect(formatMatchResult(MatchResult.Draw)).toBe("DRAW");
	});

	it("Vs CPUだけYOU / CPU文言にし、Local 2Pは従来の色名を維持する", (): void => {
		expect(formatMatchResultForMode(MatchResult.RedWin, GameMode.VsCpu)).toBe("YOU WIN");
		expect(formatMatchResultForMode(MatchResult.BlueWin, GameMode.VsCpu)).toBe("CPU WINS");
		expect(formatMatchResultForMode(MatchResult.Draw, GameMode.VsCpu)).toBe("DRAW");
		expect(formatMatchResultForMode(MatchResult.BlueWin, GameMode.LocalTwoPlayer)).toBe("BLUE WINS");
	});

	it("trajectory toggleは独立した表示状態だけを変更する", (): void => {
		const visibility: TrajectoryVisibility = new TrajectoryVisibility();
		visibility.togglePrediction();
		expect(visibility.predictionVisible).toBe(false);
		expect(visibility.trailsVisible).toBe(true);
		visibility.toggleTrails();
		expect(visibility.trailsVisible).toBe(false);
	});

	it("高重力で同じペアが反発し続けても音と光を重ねず、別の衝突や吸収は残す", (): void => {
		const cues = new CollisionCueFilter();
		const a = new Planet();
		const b = new Planet();
		const rock = new Planet();
		const hit = new CollisionEvent(CollisionEventKind.StoneStone, a, b, new Pos(1, 2));
		const reverse = new CollisionEvent(CollisionEventKind.StoneStone, b, a, new Pos(1, 2));
		const other = new CollisionEvent(CollisionEventKind.StoneStone, a, rock, new Pos(2, 2));
		const absorbed = new CollisionEvent(CollisionEventKind.StoneCentralBody, rock, new Planet(), new Pos(3, 2));
		const events = [hit, reverse, hit, other, absorbed];
		expect(cues.takeFrame(events)).toEqual([hit, other, absorbed]);
		expect(events).toHaveLength(5);
		const contacts = Array(150).fill(hit);
		for (let frame = 0; frame < 100; ++frame) {
			expect(cues.takeFrame(contacts)).toHaveLength(0);
		}
		for (let i = 0; i < CollisionCueFilter.DurationFrames; ++i) cues.takeFrame([]);
		expect(cues.takeFrame([hit])).toEqual([hit]);
	});

	it("Actual collision eventだけを音付き演出へ明示変換する", (): void => {
		const first: Planet = new Planet();
		const second: Planet = new Planet();
		const hit = new CollisionPresentationEvent(new CollisionEvent(
			CollisionEventKind.StoneStone, first, second, new Pos(1, 2), 3
		));
		const absorbed = new CollisionPresentationEvent(new CollisionEvent(
			CollisionEventKind.StoneCentralBody, first, second, new Pos(1, 2), 3
		));
		expect(hit.text).toBe("HIT!");
		expect(hit.shouldPlaySound).toBe(true);
		expect(absorbed.text).toBe("ABSORBED!");
		expect(absorbed.isAbsorption).toBe(true);
	});
});
