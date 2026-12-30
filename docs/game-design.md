# PlanetCurlingゲーム設計

## Phase G4の目的

Phase G4では、G1～G3のターン、強い多体重力、得点・勝敗、軌道表示を維持し、投石同士の反発と中央天体への吸収を追加します。予測と本番に同じ衝突系を使い、ノックアウトをゲーム性として扱います。

## 決定済みルール

| 項目 | 現在の仕様 |
|---|---|
| Players | Local 2P: Red / Blue Human、Vs CPU: Red Human / Blue CPU |
| Ends per match | 2 |
| Shots per player / End | 3 |
| Turn order | End 1はRed先手、End 2はBlue先手で交互に投球 |
| Total shots | 12（6投 × 2 End） |
| Simulation after shot | 10・20・30年から試合前に選択（標準20年、1年は365日） |
| Physics step | 6時間固定 |
| Planet / Stage | チームごとに1種ずつ、ステージは試合共通。各4択。初期値は両チームCLASSIC、高重力（太陽質量1.6倍） |
| Launch velocity | 基準速度 × 1.5 × 選択した惑星の初速倍率 |
| Target orbit | 現在の中心天体から半径2 AU |
| Score | 1投0～3点、1人につき各End最大9点、試合最大18点 |
| Aiming | 物理時間を停止 |
| Central body | 固定せず通常の動的な物理天体 |
| Prediction | 現在盤面をcloneし、本番と同じ物理・同じ年数で1投分 |
| Trajectory sample | 10ゲーム日ごと |
| Display | 点線=予測、実線=実軌跡 |
| Stone collision | 半径0.15 AU × 惑星別の半径倍率、反発係数0.9 |
| Central contact | 半径0.25 AU、投石を吸収して0点 |

状態は次の順で遷移します。

```text
Aiming
  ↓ release（isReleased = true）
Simulating
  ↓ selected duration (10 / 20 / 30 game years)
TurnTransition
  ↓
Aiming

End 1の6投目のシミュレーション終了
  ↓ EndResultへscoreを固定
EndTransition
  ↓ NEXT END / board reset / Blue starts
Aiming (End 2)
  ↓ 6 shots
End 2 score confirmation / Match Total result decision
  ↓
MatchFinished
```

`Aiming`、`EndTransition`、`MatchFinished`では物理時間を進めません。`EndTransition`では終了済み盤面を表示し、`MatchFinished`では新しいPlanetを生成せず、投球入力も受け付けません。

## 試合前の惑星比較とステージ選択

タイトルの **対戦設定（MATCH SETTINGS）** を開くと、`SetupView` は `GameSessionConfig.setup` を初期値にして選択を編集します。質量・接触半径・同じ引き幅での初速を、標準の1倍を示す白線、ゲージ、倍率で比較します。RedとBlueの割り当ては独立し、CPUもBlueの選択に従います。ステージと1投の年数は全員共通です。[性能表と遊び方](../README.md#惑星とステージの選択)を参照してください。

`RESET` は編集内容をクラシックの惑星・高重力ステージ・20年に戻し、`CANCEL` は編集を破棄、`APPLY` だけが設定を確定します。タイトルを閉じるまで試合とCPUは動きません。各モードの開始時に、選択済みの `MatchSetup` を `MatchController.newGame()` へ渡します。エンド移行と再戦では選択のみを保ち、天体の状態は一切持ち越しません。対戦設定はリロードを越えて保存しません。

`match_setup.ts` の `planetTypes` と `stages` を比較画面と試合の両方で参照します。小惑星は太陽・投球惑星と同じ物理世界に加えますが、`CurlingStone` ではありません。入力、投球枠、軌跡、個別採点、CPUの吸収評価から除外します。表示上の太陽の大きさを質量によって変えるのは選択カードだけです。

## 表示言語と試合中断

タイトル上部から日本語と英語を切り替えます。`language.ts` は明示的な保存値（`PlanetCurling.language`）、ブラウザの言語、英語の順で初期表示を決めます。ブラウザの保存制限時にも言語変更は可能です。レイアウトとフォント、選択言語の `GameText` をまとめた `GameScreen` が全表示とフレーム更新を所有します。言語変更時はその画面だけを作り直し、シーン、素材、対戦設定、予測線・実軌跡の表示設定を維持します。日本語のチーム表記は赤・青で、内部のPlayerや投球IDを変更しません。

試合中はエンド間を含めてHUD右上の **中断（PAUSE）** を使えます。`PauseView` はほかのモーダルと同じ `RulesInteractionGate` で物理、投球、発射・衝突演出、CPU探索とプレビューを停止します。**再開** はモーダルを閉じるだけです。**試合を終了してタイトルへ** を押してボタン内で離した場合のみCPU探索を破棄し、`Universe.newGame()` で盤面・得点・予測をリセットしてタイトルに戻ります。試合の途中保存や勝敗の確定はしません。試合終了後は結果画面の **タイトルへ** を使います。

## ゲーム進行層と物理層の境界

```text
Game
  MatchController
    Player / MatchState / EndResult / MatchResult
    CurlingStone / isReleased
    provisional and confirmed scores
  OrbitScoreEvaluator
    OrbitEvaluation
  TrajectoryPredictor
  TrajectoryRecorder
  TrajectoryPoint

Physics
  Planet
  PhysicsWorld
  Gravity
  PhysicsIntegrator
  SimulationRunner
  CollisionDetector / CollisionResolver / CollisionSystem
```

`CurlingStone`が所有者、投球番号、リリース状態、対応する`Planet`、`predictedTrajectory`、`actualTrajectory`を持ちます。軌跡はゲーム側メタデータであり、`Planet`にはRed/Blue、得点、軌跡を追加しません。`OrbitScoreEvaluator`、`TrajectoryPredictor`、`TrajectoryRecorder`もAkashic Engineに依存しません。

各ターンの開始時に速度0の新しいPlanetを共通発射位置へ生成し、PhysicsWorldへ追加します。同じエンドの投球済みPlanetは中央天体と他の投球惑星へ既存のNewton重力を及ぼします。中央天体へ吸収された場合だけPhysicsWorldから除外し、`CurlingStone`の所有者・履歴・軌跡はそのエンドの終了までゲーム側へ残します。

## 衝突・ノックアウト

投石同士は質量差を考慮した円衝突として反発します。6時間dt中の開始位置と終了位置を使う連続判定により、高速ですれ違う場合も最初の接触を検出します。回転、摩擦、トルク、変形はG4に含めません。

中央天体へ接触した投石は吸収状態になります。物理世界と重力源から除外し、Spriteを非表示にし、得点は0です。実軌跡は接触位置を最終点として止まります。投石同士の衝突後は実軌跡を継続し、曲がった経路を残します。衝突と吸収は異なる色の短時間フラッシュで区別します。

## 1投の進行時間と発射速度

```text
MatchSetup.shotDurationSeconds = 選択年数 × 365日 × 86,400秒/日
PhysicsStepSeconds = 6時間
Steps per shot = 14,600 / 29,200（標準） / 43,800
LaunchVelocityMultiplier = 1.5
```

`MatchController`は完了した固定ステップの時間と`SimulationRunner`のaccumulator端数を追跡し、選択年数の境界より先へ進めません。いずれの年数も6時間の整数倍なので、ターン終了時にaccumulatorは0になります。

人間とCPUはともに`planetLaunchVelocity()`で、ドラッグ量から求めた基準速度に共通倍率と種類別の倍率を掛けます。物理dtは入力変換に使わないため、6時間固定dtとは独立しています。

## 軌道予測

照準中のドラッグ速度が表示thresholdを超えると、次の流れで予測します。

```text
current PhysicsWorld
  ↓ PhysicsWorld.cloneWithMapping()
deep-cloned PhysicsWorld + source body mapping
  ↓ activeStone.bodyに対応するcloneへ仮速度
same IntegratorKind / 6-hour physics dt / selected shot years
  ↓ sample every 10 game days
TrajectoryPoint[]
```

`Planet.clone()`がmass、radius、collisionRadiusMetres、position、velocity、accelerationをdeep cloneします。`PhysicsWorldClone`は元の天体参照からclone側天体を取得する対応を保持し、物理配列indexへ`activeStone`というゲーム上の意味を暗黙に持たせません。予測はclone側だけを進めるため、本番世界の位置・速度・加速度へ副作用を与えません。

予測期間・積分器は本番1投と同じです。6時間dtの全ステップを計算し、通常の描画点は10日間隔（吸収がなければ開始点込みで10年366点・20年731点・30年1,096点）で記録します。反発・吸収時は接触点も別途残します。

ドラッグ中は、同じ入力または4px未満の入力変化について再計算を抑えます。これは表示計算のキャッシュであり、実際に設定する投球速度は丸めません。盤面が変わる次のactiveStoneやNew Gameではキャッシュを無効化します。

## 実軌跡と予測比較

リリース時に未反映の微調整があれば最終速度で予測を更新し、その結果を`CurlingStone.predictedTrajectory`へ保存し、`actualTrajectory`を投球位置から開始します。`SimulationRunner`は各固定ステップ完了後に任意コールバックを呼び、`MatchController`が全リリース済み投球の`TrajectoryRecorder`を進めます。記録責務は積分器へ追加していません。

実軌跡も10ゲーム日ごとにsampleします。同じエンドの後続投球のシミュレーション中も過去の全投球を記録し続けるため、相互重力で変化する経路が延長されます。エンド間では全軌跡を消去します。Aiming、EndTransition、MatchFinishedでは固定物理ステップが発生せず、同一位置を重複追加しません。

投球直後は同じ盤面、速度、積分器、dt、期間なので予測と実際は一致します。一方、過去投球の予測時には後続惑星が存在しなかったため、試合が進むと実軌跡が保存済み予測から外れる場合があります。これは正常であり、PlanetCurlingの多体重力によるゲーム性です。

描画は1投につき1つの`StoneTrajectoryView`が担当します。予測は画面上で近すぎる点を省いた点線、実軌跡は同じ画素に重なる点を省いた実線です。照準中の菱形は最後に記録した予測点（吸収時は接触点）を示します。リリース後はその投球の予測を薄く残し、実軌跡と比較できます。表示対象は現在エンドの最大6投分で、元の記録やサンプリングは変更しません。

## ターゲット軌道と得点

ターゲット軌道は、ワールド座標に固定せず、現在の中心天体から半径2 AUの円として扱います。投球惑星と中心天体について次を計算します。

```text
relativePosition = stone.position - central.position
relativeVelocity = stone.velocity - central.velocity
r = |relativePosition|
radialDistanceError = |r - targetRadius|
radialVelocity = dot(relativeVelocity, relativePosition) / r
radialVelocityPenalty = |radialVelocity| × ScoreVelocityReferenceSeconds
effectiveOrbitError = radialDistanceError + radialVelocityPenalty
```

`ScoreVelocityReferenceSeconds`は1ゲーム年です。動径速度が0に近いほど、円軌道の半径を維持しやすい状態として高く評価します。接線方向速度そのものや軌道要素の完全一致はG2では判定しません。

| 実効軌道誤差 | 得点 |
|---:|---:|
| 0.20 AU以下 | 3 |
| 0.50 AU以下 | 2 |
| 1.00 AU以下 | 1 |
| 1.00 AU超 | 0 |

境界値は上側を含みます。`OrbitEvaluation`は`radiusMetres`、`radialDistanceErrorMetres`、符号付き`radialVelocityMetresPerSecond`、距離換算済み`radialVelocityPenaltyMetres`、`effectiveOrbitErrorMetres`、`points`を保持します。SI単位の計算責務は`OrbitScoreEvaluator`だけが持ち、UIは距離値をAUへ表示変換するだけです。

画面の同心円は位置誤差だけを表すため、見た目がリング内でも動径速度が大きければ得点は下がります。最終軌道得点の判定式は次の関係です。

```text
Final orbit score threshold input
= position error
+ radial-speed penalty converted to distance
```

## 暫定得点と勝敗

採点対象は`isReleased === true`かつ未吸収の投球だけです。照準中の`activeStone`は物理世界に存在していても得点へ含めず、吸収済み投石は常に0点です。

現在エンドのRed / Blue得点は、表示時点の中心天体とそのエンドの全リリース済み投球から再計算します。そのため、同じエンドの後続投球の重力で過去の投球や中心天体が動くと暫定得点も変化します。各エンドの6投目のシミュレーション終了時に得点を`EndResult`へ固定し、2つの`EndResult`の合計から次の勝敗を保存します。

- `RedWin`: Redの確定得点が高い
- `BlueWin`: Blueの確定得点が高い
- `Draw`: 確定得点が同じ

同点時の延長戦やタイブレークはG6.2に含めません。

## 描画

タイトルと盤面で使う[画像素材](visual-assets.md)は`game.json`に登録します。タイトルの操作、成績表、ルールと得点詳細は`ui.ts`の配色・ボタン・枠を共有します。惑星と太陽、小惑星は`orb_view.ts`でそれぞれの画像から切り出し、中心を物理座標の投影先に揃えます。光彩と、操作できる惑星の四方向のマークには入力判定を持たせません。

CLASSICは元絵の黄・水色を維持します。MINT・MAGMA・AURORAの絵は両チーム共通で、縁と軌跡でチーム色を示します。人間・CPUともに`CurlingStone.isReleased`が確定すると、盤上のその惑星だけが0.6秒間目をつぶり、光彩と一緒に弾みます。前半だけ進行方向の後ろに短い線を描きます。`OrbLaunch`はモーダル表示中に進めず、HUDや太陽の顔、物理位置、速度、衝突半径、タッチ領域を変更しません。

7本の半径は`createScoringRingDefinitions()`が`GameBalance`のTargetと3点・2点・1点のしきい値から生成します。`OrbitGuide`は水色の連続した目標線、太さと間隔の違う境界の破線、引出線を1枚にキャッシュします。背景から順に、リング、軌跡、ラベル、惑星、衝突演出を重ね、軌跡が注釈を隠さないようにします。リングとラベルは同じ太陽の中心に追従します。

静止中は全軌跡の再描画要求を繰り返しません。人間のドラッグ、CPUのプレビュー、物理進行に応じて表示を更新し、直前の衝突演出は物理時間が止まってからも終了まで描画します。モーダルで一時停止した場合は演出も停止します。

## New Game

`New Game`はPhysicsWorld、SimulationRunner、投球数、全`EndResult`、得点、勝敗、全予測・実軌跡、予測入力キャッシュを消去します。End 1へ戻し、選択ステージの太陽・小惑星と未リリースのRed 1投目を生成して、ターゲット軌道の追従先も新しい中心天体へ切り替えます。

## Phase G5 UI・演出

`GameHudView`は`MatchController`から各チームの現在得点（This end）と確定済みエンドの合計（Match total）を受け取ります。各投の内訳は得点詳細と同じ`ScoreDetailsModel`を使い、物理進行中と手番・状態の変化時に同期します。HUDにはエンド番号、手番（TURN）と投球中（SHOT）の区別、個人投数とエンド通算投数、照準中の初速度（m/s）、CPU探索やシミュレーションの進捗も示します。

Aiming中のLaunch GuideはactiveStoneの実velocity方向（ドラッグと逆の実発射方向）を示し、長さだけを表示上clampします。物理velocityはclampしません。legacy gravity / velocity vectorは通常表示から除外しました。Prediction / Trails toggleは描画フラグだけを変更します。

Actual collisionだけがpresentation eventとなり、Stone–Stoneは`HIT!`、中央吸収はより大きい`ABSORBED!`を表示し、既存SEを再生します。`CollisionCueFilter`は同じペアの連続反発を音と光に限りまとめ、15フレーム以上離れた接触や別ペア・吸収は個別に扱います。Prediction仮衝突は演出入口へ渡りません。予測は点線、actual trailは明瞭な実線として区別し、吸収点まで残します。終了時は盤面を背景に勝者・最終得点・Rematchを中央overlay表示し、Rematchは既存`newGame()`を再利用します。

## Phase G5.1 Mobile / Tablet Support

Akashic内部は従来どおり1280×720の固定論理解像度です。`ResponsiveLayout`は物理device viewportからDesktop Landscape、Compact Landscape、Portraitを判定しますが、変更するのはView・HUD・入力用矩形だけです。レイアウト側から物理座標、得点、collision radius、launch換算、trajectory samplingを変更しません。

論理画面の左720×720が盤面、右560×720がHUDです。`ResultView`の成績表は盤面中央に収め、HUDの操作は遮りません。REMATCHとCHANGE MODEは各250×80、NEXT ENDは260×80、HUDのボタンは高さ64～72論理pxで、背景全体が入力対象です。

Stone Spriteの見た目と入力を分離し、Aiming中のactiveStoneだけ112～128px角の透明touch targetを表示します。targetはStoneを追従し、盤面境界内へclampします。過去Stoneと吸収Stoneでは非表示のため操作できません。ドラッグの論理量からlaunch velocityへの換算式は従来どおりです。

Compact modeでは発射矢印をStoneから離して長く太く描きます。矢印の先端、予測点、実軌跡、軌道ガイドの描画寸法も拡大します。予測期間、sample間隔、target radius、score thresholdは変更しません。

スマートフォン縦持ちでは`Please rotate your device`が操作を遮り、ルールや得点詳細と同じゲートで試合とCPUを停止します。横に戻すと、開いていたモーダルがなければ同じ状態から再開します。タブレット縦持ちは操作を残した小さな案内だけを表示します。向きの監視では画面寸法が変わるまで前回のレイアウトを再利用します。

GitHub Pages成果物は`akashic-cli-export-html --magnify`でbrowser viewportへfitさせます。`export/mobile-support.html`をexporterの`--inject`で毎回追加し、既存viewport metaへ`viewport-fit=cover`を設定します。CSSのsafe-area inset、`touch-action: none`、`overscroll-behavior: none`は再exportやGitHub Actionsでも同じ結果になります。FullscreenとPWA化は対象外です。

## Phase G6 CPU opponent

`GameSessionConfig`は物理層から独立して`LocalTwoPlayer` / `VsCpu`、`Easy` / `Normal` / `Hard`、`MatchSetup`を保持します。起動時overlayで選択し、Rematchでは同じ値を維持します。Vs CPUはRedをHuman、BlueをCPUに固定し、Blue Aiming中は大型透明touch targetを含むStone入力を無効化します。`MatchController`は従来どおりTurn、Stone、Score、MatchState、Physics progressionだけを管理し、CPU判断を持ちません。

CPUは現在のBlue Aiming盤面だけを見る1-ply searchです。minimaxや後続Human shot予測、乱数、scripted shotは使いません。

```text
current Blue Aiming PhysicsWorld
  ↓ polar virtual drag candidates (all 360 degrees)
  ↓ calculateLaunchVelocity() shared with Human
PhysicsWorld.cloneWithMapping()
  ↓ CollisionSystem.cloneForWorld()
same Integrator / same 6-hour base dt / exact selected shot duration
  ↓ final board only (no TrajectoryPoint[] per candidate)
CpuBoardEvaluator
  ↓ global best local refinement
best velocity → existing setActiveStoneVelocity()
  ↓ existing TrajectoryPredictor / 15-frame preview
existing releaseActiveStone()
```

候補gridはEasyが12方向×3速度=36件でrefinementなし、Normalが16×4=64件とglobal best周辺3×3（中心重複を除き合計72件）、Hardが24×5=120件と5×5（合計144件）です。virtual dragは0超300 logical px以下で、物理dtや人間入力自体をclampしません。局所gridが範囲端へ来た場合はgrid全体を内側へずらし、候補数と範囲を維持します。

選択した年数が経過した時点の全リリース済みStoneと今回のactive Stoneを`OrbitScoreEvaluator`で再採点します。吸収されclone世界から削除されたStoneは0点です。連続軌道品質は次式をStoneごとに求めて合計します。

```text
orbitQuality = clamp(1 - effectiveOrbitError / OnePointOrbitError, 0, 1)

utility = 1000 × (cpuScore - humanScore)
        +   60 × (cpuOrbitQuality - humanOrbitQuality)
        +  120 × newlyAbsorbedHumanCount
        -  120 × newlyAbsorbedCpuExistingCount
        -  180 × activeCpuStoneAbsorbed
```

同utility時は、active CPU Stone得点、CPU合計得点、Human合計得点の低さ、launch speedの小ささ、angleの小ささの順で決定します。探索とtie-breakは決定論的です。自己吸収はpenaltyですが絶対禁止ではないため、相手高得点Stoneを落として得点差が改善する自己犠牲は選択可能です。

`CpuPlanningSession.step(1)`が1frameに1candidateだけをclone simulationし、HUDへ`CPU THINKING n / total`を表示します。MatchStateはAimingのまま、アプリケーション側`CpuTurnState`がIdle / Planning / Previewingを管理します。best決定後だけ既存TrajectoryPredictorを呼び、15frameの`CPU READY`表示後に通常releaseします。CPU候補と実投球は同じSimulationRunner・CollisionSystem経路なので、Stone衝突、Chronological TOI、multiple collision、中央吸収も一致します。

## Phase G6.1 How to Play / Rules UI

Mode Selectionの`HOW TO PLAY`とGame HUDの`RULES`は、同一の`RulesOverlayView`を開きます。`RulesContent`はAkashic描画から分離した`RulePage` / `RuleSection` / `RuleLine`を持ち、各ページを選択言語で生成します。選択年数や惑星を変えた場合はキャッシュ済みの説明と図を更新します。

4ページの責務は次のとおりです。

- **MATCH FORMAT**: 2 End、各3投、先後交代、エンド間盤面reset、Match Total
- **GOAL & SCORE**: 得点帯、位置と動径速度、2 AU targetと包含閾値
- **HOW TO PLAY**: drag、launch guide、prediction、release、選択年数のsimulation、残留Planetの多体重力、Dotted / Solid
- **COLLISIONS & TACTICS**: opponentへの衝突、Sun吸収、攻撃・防御、Vs CPUの色と探索精度

得点説明のtarget radius、velocity reference、0.20 / 0.50 / 1.00 AU閾値は`OrbitScoreEvaluator`の現在値を`PhysicalConstant.AstroUnit`と`Setting.SecondsPerYear`で表示変換します。Rules専用の得点定数は持ちません。

`RulesOverlayState`はpage navigationと表示状態だけを所有し、`RulesInteractionGate`がその`isVisible`を参照します。表示中は1frameの`Universe.update()`と`CpuTurnController.update()`をまとめてskipするため、Simulating、TurnTransition、CPU Planning、CPU Previewを同じstateのまま停止します。Human Stone入力とHUD操作も同じgateを通し、全画面touchable背景を入力の最終防壁にします。CLOSE時にMatchStateやCpuPlanningSessionを変更しないため、その続きから再開します。

`ResponsiveLayout`はRules panel、本文、CLOSE、PREV、NEXT、page indicator、Mode Selection / HUD入口を論理画面内へ収めます。pageを分割し、Compact Landscapeでもtouch targetを64 logical px以上に保ちます。

## Phase G6.2 2 End制・先後交代

`MatchController`は各エンドの現在盤面得点と、終了済みエンドだけを合計するMatch Totalを明確に分離します。End 1は`Red → Blue → Red → Blue → Red → Blue`、End 2は`Blue → Red → Blue → Red → Blue → Red`です。第6投のシミュレーション完了時に`EndResult(endNumber, startingPlayer, lastPlayer, redScore, blueScore)`を生成し、以後の物理状態から独立した値として保持します。

End 1後の`EndTransition`から`NEXT END`を実行すると、`PhysicsWorld`、中央天体、CollisionSystem、Stone、吸収状態、予測・実軌跡、投球カウンタを完全に初期化します。確定済み`EndResult`だけを維持し、End 2のBlue 1投目を生成します。CPU探索ロジックと候補評価は変更せず、Vs CPUのBlue Aiming検出によりEnd 2開始直後から通常どおり探索します。

最終overlayはEnd 1、End 2、Match Totalを表形式で表示します。Rematchは全エンド履歴を消してEnd 1へ戻り、Change Modeは従来どおりMode Selectionを表示します。

## Issue #2 得点内訳・スコアリングリング

`ScoreDetailsModel`は現在Endの`MatchController.stones`だけをR1～R3、B1～B3へ変換します。リリース済みかつ未吸収のStoneは既存`OrbitScoreEvaluator`を呼び、位置誤差、速度ペナルティ、実効誤差、点数を同じ`OrbitEvaluation`から取得します。未投球は`-`、吸収済みは内訳なしの`ABS`・0点です。過去Endの物理内訳は保持せず、確定得点は従来どおり`EndResult`へ残します。

`ScoreDetailsOverlayView`は読み取り専用です。Rules、Score Details、中断画面、スマートフォンの回転案内を`ModalVisibilityGroup`へまとめ、いずれかの表示中は同じ`RulesInteractionGate`がSimulation、Turn、CPU planning / preview、人間入力、表示toggleを停止します。開閉でPhysicsWorld、Score、Prediction、Trajectory、CPU candidate状態を作り直しません。

ResponsiveLayoutはScore Details panel、6行5列の表、CLOSE buttonを1280×720論理画面内へ配置します。Desktop、smartphone landscape、tabletの各モードで同じ論理情報を保ち、Compactではfontとtouch targetを拡大します。CPU候補評価は従来どおり同じ得点と`effectiveOrbitErrorMetres`を使用し、候補数・utility weight・難易度は変更しません。

## ロードマップ

- G1 Local turn-based match — DONE
- G2 Target orbit / score / result — DONE
- G3 Trajectory prediction / trail — DONE
- G4 Collision — DONE
- G4.1 Collision chronological fix — DONE
- G5 UI / effects / game balance — DONE
- G5.1 Mobile / Tablet support — DONE
- G6 CPU opponent — DONE
- G6.1 How to Play / Rules UI — DONE
- G6.2 2 Ends / alternating starts — DONE
- 惑星比較・ステージ選択 — DONE
- G7 Simple online multiplayer
