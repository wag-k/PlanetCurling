# PlanetCurling

PlanetCurlingは、惑星同士の万有引力を使ったカーリング風ゲームを目指すAkashic Engine製のプロトタイプです。Local 2PとCPU対戦の2エンド制に加え、Stone別の得点内訳と、意味を識別しやすい位置得点リングをPC、スマートフォン横持ち、タブレットで利用できます。

## 現在できること

- Red / Blueを人間が操作するLocal 2P
- Human=Red、CPU=BlueのVs CPU（Easy / Normal / Hard、Normal推奨）
- 現在盤面のcloneを多数の候補初速度で10年進める、決定論的な1-ply物理探索AI
- HumanとCPUで共通のNewton重力、6時間dt、Chronological Collision、吸収、得点ルール
- 2エンド制（各エンドは各プレイヤー3投、1試合合計12投）
- End 1はRed先手・Blue最終投、End 2はBlue先手・Red最終投
- 現在ターンの惑星をドラッグして初速度を決める操作
- 4種類の惑星の性能比較とチーム別選択、太陽質量や小惑星帯が異なる4ステージ
- 投球後に10ゲーム年だけ進み、照準中は停止する物理シミュレーション
- 投球済み惑星を盤面とPhysicsWorldへ残す多体重力
- 中心天体を追従する半径2 AUのターゲット軌道と位置得点帯
- 相対位置と相対動径速度を使う0～3点の暫定採点（1人につき1エンド最大9点、1試合最大18点）
- **SCORE DETAILS** で確認できるStone別の位置誤差・速度ペナルティ・実効誤差・得点
- 発光する水色のTARGETと、太さ・間隔・色・ラベルで見分けられる3 PT、2 PT、1 PTの位置ガイド
- エンド終了時の得点固定、エンド間の完全な盤面リセット、2エンド合計による勝敗
- 本番と同じ多体重力・積分器・6時間dtによる10年先の軌道予測
- 投球時の予測を残し、後続天体の重力によるズレを比較できる実軌跡
- 6時間dtでもすり抜けを抑える連続円衝突判定と、質量差を考慮した投石同士の反発
- 中央天体へ接触した投石の吸収、得点0、接触点で終わる軌跡
- 投石衝突と吸収を区別する短時間フラッシュ
- 盤面と分離した右サイドHUD、表示toggle、結果overlay、Rematch
- スマートフォン横持ちとタブレットへ拡縮するGitHub Pages版
- activeStoneだけに有効な大型透明タッチ領域
- 起動前の **HOW TO PLAY** とプレイ中の **RULES** から共有する4ページのルール説明
- Rules表示中のSimulation、Turn、CPU planning / preview、人間入力の一時停止と継続再開
- 6時間の固定物理タイムステップ
- Symplectic Euler / Velocity Verletの切り替え
- Akashic Engineに依存しない物理層の単体テスト

回転・摩擦・トルク、ネット対戦などはまだ実装していません。

## 惑星とステージの選択

タイトル右下の **PLANETS & STAGE** で、各惑星の **RED** / **BLUE** を押して割り当て、下段でステージを1つ選びます。BlueはCPUにも適用され、両チームで同じ惑星も選べます。**APPLY** でタイトルに戻り、**VS CPU** または **LOCAL 2P** で始めます。**CANCEL** は変更を破棄し、**RESET** は編集中の内容をすべてCLASSICに戻します。設定を開かなくても従来どおり遊べます。

| 惑星 | 質量 | 衝突半径 | 同じ引き幅での初速 | 特徴 |
|---|---:|---:|---:|---|
| CLASSIC | 1.0倍 | 1.0倍 | 1.0倍 | 従来の黄・水色。ゲージの白線がこの基準 |
| MINT | 0.6倍 | 0.8倍 | 1.2倍 | 小さくて速い。狭い隙間を狙いやすい |
| MAGMA | 1.8倍 | 1.1倍 | 0.8倍 | 最も重い。相手の惑星を押し出しやすい |
| AURORA | 0.9倍 | 1.4倍 | 0.9倍 | 最も大きい。接触を利用して軌道を変えやすい |

![追加惑星の通常顔と投球顔。左からMINT、MAGMA、AURORA](image/planets.png)

ステージは両チーム共通です。太陽の質量が変わっても、ターゲットの半径、得点式、試合の長さは同じです。

- **CLASSIC**：従来の太陽、障害物なし。
- **LOW GRAVITY**：太陽質量0.6倍。曲がりにくいので、まずは短めに引きます。
- **HIGH GRAVITY**：太陽質量1.6倍。引力が強いので、長めに引いて吸収を避けます。
- **ASTEROID BELT**：標準の太陽を5個の小惑星が周回します。岩も重力と衝突で動き、太陽に吸収されます。操作や得点の対象にはなりません。

選択は両エンドと再戦で共通です。エンドごとに太陽と小惑星は初期配置に戻ります。設定を変えるには試合後に **CHANGE MODE** を選んでください。ページを再読み込みすると標準設定に戻ります。

## 遊び方

1. タイトルの **HOW TO PLAY** から、投球順、得点、投げ方、衝突を図解で確認できます。
2. CPUと遊ぶ場合は難易度（初期値は **NORMAL**）を選んで **VS CPU** を押します。2人で交互に遊ぶ場合は **LOCAL 2P** を押します。
3. 惑星の縁の色が所有者（赤＝Red、青＝Blue）です。白い目印が付いた惑星を投げたい方向と逆に引きます。黄色の矢印が発射方向と強さ、右側の数値が初速度（m/s）です。
4. 点線は現在の盤面で最大10ゲーム年先までの予測です。照準中の白い菱形が予測の終点です。水色の **TARGET** を目安に狙い、離すと投球が確定します。
5. 投げた惑星は一瞬ぎゅっと目をつぶって飛び出します。投球後は物理世界が10ゲーム年進み、実際に通った経路が実線で延びます。
6. Vs CPUのBlue turnでは候補を1frameに1件ずつ探索し、最善手の予測線を約0.5秒見せてから自動投球します。
7. リリース済み惑星は、中心天体との距離と相対動径速度から暫定採点されます。リングは位置成分だけのガイドです。
8. **SCORE DETAILS** を開くと、現在EndのR1～R3 / B1～B3について、位置誤差、速度の距離換算ペナルティ、実効誤差、得点を確認できます。
9. End 1でRedとBlueが3投ずつ終えると得点を固定します。**NEXT END** で盤面を初期化し、Blue先手のEnd 2を開始します。
10. End 2も3投ずつ終えると、End 1とEnd 2の合計得点で勝敗を表示します。
11. **RULES** はプレイ中やCPU THINKING中にも開けます。**CLOSE** 後は同じ状態から再開します。
12. **Rematch** は同じモード・難易度・惑星・ステージを維持し、**Change Mode** で選択overlayへ戻れます。

最終軌道得点は、`位置誤差 + 動径速度ペナルティ`で求めた実効軌道誤差から決まります。速度ペナルティは、太陽へ近づく／離れる相対動径速度を1ゲーム年分の距離へ換算した値です。そのためStoneが3 PT位置リング内に見えても、動径速度が大きければ2点以下になる場合があります。

照準中は物理時間が停止するため、過去の惑星は動きません。投球済み惑星は中央天体や後続の投球惑星と同じNewton重力の重力源になり、互いに衝突すると反発します。中央天体へ接触した投石だけは吸収され、物理世界と重力源から除外されて得点0になります。過去の惑星を再度ドラッグすることはできません。

盤面下の凡例では、点線（Prediction）が投球時の予測、実線（Actual trail）が実際に通った軌跡です。**PREDICTION** と **TRAILS** で個別に表示を切り替えられます。後から投げた惑星の重力や衝突によって、実軌跡が投球時の予測から外れることがあります。

スマートフォンは横持ちを正式サポートします。縦にすると回転案内を表示して試合と入力を一時停止し、横に戻すと再開します。タブレットの縦持ちでは、案内を表示したまま操作できます。ゲーム内部の論理解像度は端末によらず1280×720です。

## 技術構成

- TypeScript 3.9
- Akashic Engine 3
- Jest / ts-jest
- ESLint

物理モデル、重力計算、積分器、固定刻みランナーはAkashic Engineに依存しません。Akashic固有のSceneとSpriteは起動処理と描画層で扱い、1フレームに必要な物理サブステップを終えてから描画を同期します。[画像素材と生成条件](docs/visual-assets.md)も参照してください。

## ディレクトリ概要

```text
src/
  main.ts                 Akashic Sceneの構築とイベント接続
  planet.ts               Akashic非依存の天体モデル
  physics_world.ts        同時刻の天体群
  gravity.ts              Newton重力による全加速度計算
  physics_integrator.ts   2種類の積分器と切り替え
  simulation_runner.ts    accumulator付き固定刻み実行器
  collision.ts            連続円衝突判定・反発・中央吸収
  trajectory.ts           Akashic非依存の予測計算・sample記録
  game_balance.ts         SI単位の暫定ゲームバランス値
  game_session.ts         対戦モード・CPU難易度・適用済みの選択
  match_setup.ts          惑星・ステージ定義、初速倍率、小惑星の初期条件
  setup_view.ts           惑星比較、チーム別の割り当てとステージ選択
  cpu_settings.ts         候補密度・演出時間・utility weight
  cpu_candidate.ts        virtual dragの全方向候補生成
  cpu_simulation.ts       clone世界の10年候補simulation・盤面評価
  cpu_planner.ts          global / refinementのincremental探索
  cpu_turn_controller.ts  Blue CPUのplanning・preview・release接続
  match_controller.ts     プレイヤー・End成績・駒・状態・ターン進行
  orbit_score.ts          Akashic非依存の軌道評価と得点計算
  score_details.ts        現在End Stoneの純粋な得点内訳モデル
  score_details_view.ts   読み取り専用Score Details modal
  scoring_ring.ts         GameBalance由来の7本の位置リング定義
  rendering.ts            物理座標の投影、軌道ガイド・軌跡・衝突演出
  orb_view.ts             惑星と太陽の共通Sprite・投球時の表情・光彩・操作マーク
  ui.ts                   配色・文字・操作ボタン・モーダル枠
  game_mode_view.ts       タイトル、モード・難易度選択
  responsive_layout.ts    盤面・HUD・touch targetの純粋レイアウト
  game_hud_view.ts        右サイドHUD・盤面凡例・回転案内
  result_view.ts          エンド結果・最終得点表・再戦操作
  rules_content.ts        4ページの翻訳可能なRules data
  rules_state.ts          Page navigationとpause/input gate
  rules_overlay_view.ts   Mode Selection / HUD共通のRules描画
  input_velocity.ts       ドラッグ量から初速度への変換
  universe.ts             入力・ゲーム進行・描画の調停
spec/                     単体・数値回帰・起動テスト
docs/                     設計文書
image/, audio/             既存アセット
```

## セットアップと実行

Node.js 24を用意し、リポジトリ直下で次を実行します。CIも同じメジャーバージョンを使用します。

```sh
npm ci
npm run build
npm start
```

Akashic Sandboxが表示するURLをブラウザで開いて動作を確認します。

## テストとlint

```sh
npm test
npm run lint
```

## 開発フロー

変更はfeature branchから`master`向けPull Requestを作成します。Pull Requestではbuildとtestだけを行い、GitHub Pagesへは公開しません。merge後の`master`で再度buildとtestを行い、成功した場合だけHTMLをexportして公開します。

```text
feature branch
↓
Pull Request
↓
CI build
↓
CI test
↓
master merge
↓
build
↓
test
↓
HTML export
↓
GitHub Pages deploy
```

## ローカルでの公開前確認

GitHub Actionsと同じ順序で確認します。

```sh
npm ci
npm run build
npm test
npm run export-html
```

`npm run export-html`は`--magnify`を使い、リポジトリ内の`game/`へviewportへfitする静的ファイルを生成します。管理対象の`export/mobile-support.html`がsafe area、viewport-fit、canvas上のscroll・overscroll対策を自動注入するため、生成後の手修正は不要です。`game/`は一時成果物でありGit管理しません。

## GitHub Pages

- `master`へのpushで **Deploy GitHub Pages** ワークフローが起動し、自動更新します。
- Pull Requestの時点では公開しません。
- buildまたはtestに失敗した成果物は公開しません。
- deployに失敗した場合は、GitHubの **Actions** タブで失敗したstepを確認します。
- **Deploy GitHub Pages** の `workflow_dispatch`（**Run workflow**）から手動deployを再実行できます。
- 旧`PlanetCurlingExe`リポジトリへのexport、コピー、pushは行いません。

GitHub Pagesの初回有効化と、CI成功をmerge条件にするRulesetの設定は[CI/CD・GitHub Pages設定](docs/deployment.md)を参照してください。

## 物理シミュレーション設定

設定は `src/setting.ts` に集約しています。

- `Setting.PhysicsStepSeconds`: 物理計算1回の時間。初期値は6時間（21,600秒）
- `Setting.SimulationSecondsPerSecond`: 実時間1秒あたりに進めるゲーム内時間。初期値は900日相当
- `Setting.SimulationDurationPerShotSeconds`: 1投後に進める時間。365日基準の10年
- `Setting.ShotsPerPlayerPerEnd`: 各プレイヤーが1エンドで投げる回数。現在は3投
- `Setting.EndsPerMatch`: 1試合のエンド数。現在は2エンド
- `Setting.IntegratorKind`: 使用する積分器
- `Setting.InputVelocityReferenceSeconds`: ドラッグ速度換算の基準時間。物理dtとは独立
- `Setting.LaunchVelocityMultiplier`: 全種類共通の基準倍率（1.5）。この値と惑星別の初速倍率を掛け合わせます
- `Setting.ScoreVelocityReferenceSeconds`: 動径速度を距離誤差へ換算する時間。現在は1年
- `Setting.PredictionDurationSeconds`: 軌道予測期間。現在は本番1投と同じ10年
- `Setting.TrajectorySampleIntervalSeconds`: 予測・実軌跡の描画sample間隔。現在は10日

`src/game_balance.ts`にある標準値を基に、惑星とステージの倍率を適用します。CLASSICの中央天体は`6 × 10^26 kg`、投球惑星は`6 × 10^24 kg`（中央天体の1%）です。衝突半径は描画・物理モデルの半径と独立しており、投石0.15 AU、中央天体0.25 AU、投石同士の反発係数は0.9です。万有引力定数やNewton重力式は変更していません。

積分器を変更するには `Setting.IntegratorKind` を次のいずれかへ変更します。

```ts
return PhysicsIntegratorKind.SymplecticEuler;
return PhysicsIntegratorKind.VelocityVerlet;
```

詳細な数式、更新順序、時間設定、拡張ポイントは [物理シミュレーション設計](docs/physics-simulation.md) を参照してください。
現在のゲームルール、物理層との境界、今後の実装順は[ゲーム設計](docs/game-design.md)を参照してください。

## 既知の制約

- 衝突対象外の天体を追加して同一位置へ置いた場合は、Newton重力の特異点となるため計算を停止します。
- 衝突は平面上の円として扱い、回転・摩擦・トルク・変形は計算しません。
- 新たに予測するのはactiveStoneだけです。既存の投石もclone内の衝突処理に参加し、盤面には投球時に保存した予測線も残ります。
- 点線リングは位置誤差だけの目安です。実際の得点には相対動径速度も加わります。
- 暫定得点は現在の物理状態から毎回再計算するため、後続投球の重力で過去の得点が変化します。
- 予測は現在盤面だけを基準にするため、後から追加される投球惑星の影響は予測できません。
- 10日ごとのsamplingで描画点を削減していますが、予測物理計算自体は6時間dtの全14,600ステップです。
- 投球惑星の質量、発射位置、得点閾値はG2用の暫定値であり、プレイテスト後の調整が必要です。
- 6時間dtは現在の初期条件向けの既定値で、すべての軌道の精度を保証しません。
- シミュレーション速度が高いため、1画面更新で多数の固定ステップを実行します。
- CPUは現在盤面だけを見る1-ply探索で、後続のHuman投球は予知しません。
- Hardは144候補を1frame 1件ずつ処理するため、端末性能によりNormalより待ち時間が長くなります。

## Phase G4.1 / G5

6時間の固定base stepは変更せず、衝突候補があるstepだけ内部substepへ分割します。solverは同じIntegratorで残時間を仮積分し、Stone–StoneとStone–CentralBodyの全候補から最小time-of-impactを選び、full physics snapshotへ復元してTOIまで全天体を再積分します。衝突後の残時間も同じNewton重力と選択中Integratorで進み、1step最大12イベントまで連鎖衝突を処理します。PredictionとActualは同じ`SimulationRunner`経路です。

G5ではRed/Blue得点、turn、player shot / total shot、Stone別の`0～3` / `ABS` / `-`、10ゲーム年の進捗を表示します。G5.1ではこれらを720×720盤面と右560px HUDへ分離し、button、font、Launch Guide、Prediction、Trail、Target Orbitを小画面でも見える論理寸法へ調整しました。物理・得点・衝突・launch速度の値は変更していません。

## Phase G6 CPU opponent

Vs CPUではRedだけをHuman、BlueだけをCPUが操作します。CPUは最大300 logical pxのvirtual dragを`planetLaunchVelocity()`経由で`calculateLaunchVelocity()`へ渡し、人間と同じ初速度範囲から360度全方向を探索します。Easyは36 global候補、Normalは64 global＋3×3 refinement（重複中心を除く合計72）、Hardは120 global＋5×5 refinement（合計144）です。

各候補は現在の`PhysicsWorld`をdeep cloneし、`CollisionSystem.cloneForWorld()`、同じIntegrator、6時間base dt、10ゲーム年を使って最終盤面だけを計算します。全候補の`TrajectoryPoint[]`は作らず、最善1候補だけ既存`TrajectoryPredictor`で表示します。評価はCPUとHumanの最終得点差を最優先し、連続軌道品質、新規Human吸収、既存CPU吸収、active Stone吸収を補助にします。探索順とtie-breakに乱数はなく、同じ盤面・難易度なら同じ投球です。

### バランス値の所在

| 調整値 | 定義 |
| --- | --- |
| Stone / Central mass、両collision radius、restitution、target orbit、score bands | `src/game_balance.ts` (`GameBalance`) |
| launch multiplier、6時間dt、10年simulation、10年prediction | `src/setting.ts` (`Setting`) |
| 惑星別の倍率、太陽質量の倍率、小惑星の配置 | `src/match_setup.ts` (`planetTypes` / `stages`) |

得点は「位置誤差 + 動径速度」の既存ルールを維持します。

## Phase G6.1 How to Play / Rules UI

起動時Mode Selectionの **HOW TO PLAY** とプレイ中HUDの **RULES** は、同じ`RulesOverlayView`を表示します。説明は次の4ページです。

1. **MATCH FORMAT** — 2エンド、各3投、エンドごとの先後、盤面リセット、Match Total
2. **GOAL & SCORE** — 0～3点、2 AU target、位置誤差と動径速度を使う得点詳細
3. **HOW TO PLAY** — Drag / Arrow / Prediction / Release / 10年進行、同一エンドに残る惑星と多体重力、点線と実線
4. **COLLISIONS & TACTICS** — 衝突、Sun吸収、得点・防御・攻撃、Vs CPUの色と難易度

得点の数値はRules側へ複製せず、`OrbitScoreEvaluator`、`GameBalance`、`Setting`、`PhysicalConstant`から表示文を生成します。**EVERY SHOT CHANGES THE GRAVITY FIELD.** を中心ルールとして明示しています。

Rules表示中はApplication層の共通gateが`Universe.update()`と`CpuTurnController.update()`を呼ばず、Simulation、Turn Transition、CPU candidate evaluation、CPU preview countdownを停止します。Stone drag/release、Prediction/Trail toggle、Rematch、Change Modeも同じgateと全画面touchable背景でblockします。CLOSE後はMatchControllerやCpuPlanningSessionを作り直さず、その時点から継続します。

`ResponsiveLayout`はRules panel、CLOSE、PREV、NEXT、page indicator、起動前/HUD buttonを1280×720論理画面内へ配置します。4ページ分割により、smartphone landscapeでも本文を極端に縮小しません。

## Phase G6.2 2 Ends / alternating starts

1試合は2エンドで、各エンドはRed / Blueが3投ずつ行います。End 1はRed、End 2はBlueが先手です。各エンドの第6投後に現在盤面を採点し、先手・最終投・Red / Blue得点を物理世界から独立した`EndResult`へ固定します。

End 1終了時は`EndTransition`で中間結果を表示します。**NEXT END** を押すとStone、予測軌道、実軌跡、吸収状態、衝突参照、中央天体、`PhysicsWorld`を破棄し、新しい盤面を生成します。End 1の`EndResult`だけは保持されます。Vs CPUではBlueがEnd 2の先手として自動探索を開始し、Local 2PではBlueを人間が操作します。

HUDは終了済みエンドだけを合計した`Match total`と現在盤面の`This end`を分けて表示します。End 2終了時はEnd 1、End 2、合計の表を表示し、合計得点から勝敗を決定します。引き分け時の延長戦はありません。

## Issue #2 Score Details / scoring rings

`OrbitEvaluation`は得点に加えて、中心天体からの半径、位置誤差、符号付き動径速度、動径速度を距離換算したペナルティ、実効軌道誤差をすべてSI単位で返します。表示時だけAUへ変換し、View側では得点式を再実装しません。

HUDの **SCORE DETAILS** は現在EndのStoneだけをR1～R3、B1～B3の順で表示します。未投球は`-`、吸収済みは`ABS`・0点です。表示中はRulesと同じ共通gateでPhysics、Turn、CPU planning、Prediction、Trajectory、入力を停止し、閉じると同じ状態から再開します。

盤面の7本の円は`GameBalance`のTargetと3点・2点・1点しきい値から生成します。TARGETは連続した発光線、各得点帯の内外境界は破線です。リングは位置誤差だけのガイドで、最終得点を保証しません。内訳の距離は個別に小数第2位まで丸めて表示しますが、実効誤差と得点の計算には丸め前の値を使います。
