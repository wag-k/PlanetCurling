/** ゲーム内で切り替え可能な表示言語です。 */
export type Language = "en" | "ja";

/** ブラウザ版で利用する表示設定のみを宣言します。headlessではwindow自体がありません。 */
declare const window: {
	/** ブラウザの第一言語です。 */
	navigator: {language: string};
	/** ページ全体の言語属性です。 */
	document: {documentElement: {lang: string}};
	/** ブラウザの設定によってはアクセス時に例外が発生します。 */
	localStorage: {getItem(key: string): string | null; setItem(key: string, value: string): void};
};

/** 同一ホストの別のゲームと共有しない表示言語キーです。 */
const languageKey: string = "PlanetCurling.language";

/** 前回の明示選択、ブラウザの言語、英語の順に初期表示を決めます。 */
export function selectLanguage(browser: string, saved?: string | null): Language {
	if (saved === "ja" || saved === "en") return saved;
	return /^ja(?:-|$)/i.test(browser) ? "ja" : "en";
}

/** ローカルHTMLやプライベートモードで保存が無効でも起動できます。 */
export function initialLanguage(): Language {
	if (typeof window === "undefined") return "en";
	let saved: string | null = null;
	try {
		saved = window.localStorage.getItem(languageKey);
	} catch {
		// 保存できない場合もブラウザの言語は参照できます。
	}
	return selectLanguage(window.navigator.language, saved);
}

/** 表示中の言語をHTMLへ通知し、明示的な変更だけを次回のために保存します。 */
export function applyLanguage(language: Language, save: boolean): void {
	if (typeof window === "undefined") return;
	window.document.documentElement.lang = language;
	if (!save) return;
	try {
		window.localStorage.setItem(languageKey, language);
	} catch {
		// 保存の可否は現在の画面の言語に影響しません。
	}
}

/** 英語の識別名は画像や物理の選択キーとして変えず、表示だけを翻訳します。 */
const japaneseNames: {[name: string]: string} = {
	"CLASSIC": "クラシック",
	"MINT": "ミント",
	"MAGMA": "マグマ",
	"AURORA": "オーロラ",
	"LOW GRAVITY": "低重力",
	"HIGH GRAVITY": "高重力",
	"ASTEROID BELT": "小惑星帯"
};

/** 1つの画面ツリーに属する表示言語です。物理世界や他のゲームの言語には影響しません。 */
export class GameText {
	/** 現在の表示言語です。 */
	readonly language: Language;
	/** 日本語で表示する場合はtrueです。 */
	readonly ja: boolean;
	/** 日英の対になった文言から現在の言語を選びます。 */
	readonly t: (english: string, japanese: string) => string;

	/** タイトルから次の言語切り替えまで使う文言選択関数を作ります。 */
	constructor(language: Language = "en") {
		this.language = language;
		this.ja = language === "ja";
		this.t = (english, japanese): string => this.ja ? japanese : english;
	}

	/** 同じ惑星やステージには設定画面と盤面で同じ名前を表示します。 */
	name(key: string): string {
		return this.ja && japaneseNames[key] ? japaneseNames[key] : key;
	}

	/** ルール、得点内訳、試合結果で共通のエンド番号です。 */
	end(number: number): string {
		return this.t("END " + number, "第" + number + "エンド");
	}

	/** 表の行IDを変えず、日本語では赤・青を文字でも示します。 */
	stone(id: string): string {
		if (!this.ja) return id;
		return (id.charAt(0) === "R" ? "赤" : "青") + id.slice(1);
	}
}
