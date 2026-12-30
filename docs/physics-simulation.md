# 物理シミュレーション設計

## 責務の流れ

```mermaid
flowchart TD
    Input["Input<br/>Akashicのドラッグ入力"] --> Simulation["Simulation<br/>実時間をゲーム内時間へ換算"]
    Simulation --> Runner["SimulationRunner<br/>accumulatorと固定dt"]
    Runner --> Collision["Collision System<br/>swept collision / earliest TOI"]
    Collision --> Integrator["Physics Integrator<br/>Symplectic Euler / Velocity Verlet"]
    Integrator --> Collision
    Collision --> Model["Physics Model<br/>PhysicsWorld / Planet"]
    Model --> Renderer["Renderer<br/>モデルからViewへ同期"]
    Renderer --> Akashic["Akashic Engine<br/>Scene / Sprite"]
```

`Planet`、`PhysicsWorld`、重力計算、積分器、`SimulationRunner` は `g.Scene` や `g.Sprite` を参照しません。描画依存は `PlanetView` と `PlanetRenderer` が引き受けます。これにより、物理層をAkashic Engineなしで単体テストできます。

## 単位系

物理層は原則としてSI単位系を使用します。

- 位置・半径: m
- 質量: kg
- 時間: s
- 速度: m/s
- 加速度: m/s²
- 万有引力定数: m³ kg⁻¹ s⁻²

pxへの変換は `rendering.ts` だけで行い、物理モデルへpxを保存しません。

## Newtonの万有引力

天体 `i` が天体 `j` から受ける加速度は次式です。

```text
a_i,j = G * m_j / |r_j - r_i|^3 * (r_j - r_i)
```

`calculateAccelerations(bodies)` は、ある同一時刻の全位置を読み取って全加速度をまとめて返します。積分器は天体を順番に完全更新しないため、更新済み位置と更新前位置が同じ重力評価に混在しません。

同じ位置にある異なる天体間では式が特異になります。本番の時系列ソルバーは全体の仮積分から最初の接触を求めるため、初期配置で中心座標を完全に一致させないでください。重力ソフトニングは行いません。

## 固定タイムステップ

`Setting.PhysicsStepSeconds` の初期値は6時間、つまり21,600秒です。物理dtを固定すると、描画fpsの揺れによって積分精度や軌道が変わることを避けやすく、同じ入力に対する再現性も高まります。

`SimulationRunner.advance(simulationSeconds)` は渡されたゲーム内時間をaccumulatorへ加算します。accumulatorが固定dt以上の間だけ `integrator.step()` を繰り返し、固定dt未満の端数は次回へ保持します。たとえば30日は次の120ステップです。

```text
30 days / 6 hours = 120 steps
```

各固定ステップは、初期重なり・吸収の安全処理、開始位置保存、積分、連続衝突解決、通知の順です。衝突系は積分器の外側にあるため、Symplectic EulerとVelocity Verletのどちらでも同じルールを使います。

## 選択による初期条件

`MatchSetup` はクラシックの投球質量・接触半径・初速と太陽質量に対する倍率を指定します。各Endの太陽質量は `GameBalance.CentralBodyMassKg × stage.sunMass` です。基準は `6 × 10^26 kg` で、既定の高重力ステージはその1.6倍、クラシックと小惑星帯は1.0倍、低重力は0.6倍です。ステージを切り替えても万有引力定数、太陽の吸収半径、目標軌道、得点閾値は変えません。

小惑星帯では各Endの開始時に太陽中心の極座標（AU、度）をmとラジアンへ変換します。軌道半径を `r`、太陽質量を `M` とし、接線方向に `sqrt(G × M / r)` の初速度（m/s）を与えます。これは初期値であって固定軌道ではありません。以後は他の天体と同じ重力・積分・衝突・吸収の対象です。小惑星の質量は標準の投球惑星の0.35倍、接触半径は0.7倍です。

## 円衝突と連続判定

ゲームプレイ用の接触半径`Planet.collisionRadiusMetres`は`Planet.radius`と分離し、cloneにも保持します。投石は0.15 AU × 惑星別の半径倍率、中央天体は0.25 AUです。固定dtが6時間と大きいため、ステップ終了位置の重なりだけでなく、相対移動に対して次の二次方程式を解きます。

```text
|relativeStart + relativeMove × t|² = (radiusA + radiusB)²
0 <= t <= 1
```

各軸について、開始時の距離が半径和と区間の相対移動量の絶対値の和を超えるペアは接触できないので除外します。残るペアの区間内の最小解を接触時刻とし、その時刻まで全体を再積分してから衝突を解決し、残り時間も同じ積分器で全天体を進めます。これにより、1ステップ中に両者の位置が入れ替わる高速衝突も検出します。

投石同士は法線方向へ反発係数0.9のインパルスを適用します。逆質量を使う一般式なので異なる質量にも対応し、接線方向速度は変更しません。分離中の接触には再度インパルスを加えず、めり込みだけを逆質量比で補正します。

中央天体との接触は反発ではなく吸収です。接触した投石や小惑星を`PhysicsWorld`と衝突対象一覧から除外するため、以後は重力源にもなりません。中央天体の位置・速度・質量は吸収によって変更しません。

## 描画周期との分離

Akashicの更新周期は実時間ベース、物理積分はゲーム内時間ベースです。1フレームの処理順は次のとおりです。

```text
Akashic update
  -> 実時間をゲーム内時間へ換算
  -> 0回以上の固定物理step
  -> PlanetRenderer.update()を1回
```

6時間ごとのサブステップではSpriteを操作しません。初期の `Setting.SimulationSecondsPerSecond` は実時間1秒で900日分であり、30fpsでは従来と同じく1フレームあたり約30日進みます。物理dtと見た目の進行速度は別設定です。

## Symplectic Euler

`SymplecticEulerIntegrator` は次の順で更新します。

1. 現在位置から全天体の `a(t)` を計算する
2. 全天体の速度を `v(t+dt) = v(t) + a(t) dt` で更新する
3. 更新後の全速度で位置を `x(t+dt) = x(t) + v(t+dt) dt` と更新する

通常の陽的Euler法より軌道問題の長期的な性質を保ちやすく、計算量も比較的小さい方式です。本プロジェクトでは既存挙動との連続性のため既定値にしています。

## Velocity Verlet

`VelocityVerletIntegrator` は次の順で更新します。

1. 現在位置から全天体の `a(t)` を計算する
2. 全天体の位置を `x(t+dt) = x(t) + v(t)dt + 0.5 a(t)dt²` で更新する
3. 更新後の全位置から全天体の `a(t+dt)` を再計算する
4. 全天体の速度を `v(t+dt) = v(t) + 0.5(a(t)+a(t+dt))dt` で更新する

位置を2次精度で扱い時間対称性を持つ一方、1ステップで重力を2回評価します。どの条件でも必ずSymplectic Eulerより良いとは限りません。

## 積分器の切り替え

`src/setting.ts` の `Setting.IntegratorKind` を変更します。

```ts
static get IntegratorKind(): PhysicsIntegratorKind {
    return PhysicsIntegratorKind.VelocityVerlet;
}
```

どちらの積分器も同じ `IPhysicsIntegrator.step(world, dt)` と `PhysicsWorld` を使用します。実行中の切り替えが必要になった場合は `SimulationRunner.setIntegrator()` を使用できますが、今回は切り替えUIを提供しません。

## 時間設定の変更

- 物理精度・計算量を変える: `Setting.PhysicsStepSeconds`
- 見た目の時間進行速度を変える: `Setting.SimulationSecondsPerSecond`

両者は独立しています。物理dtを小さくすると同じゲーム内時間を進めるステップ数が増えます。シミュレーション速度だけを上げても固定dtは変化しません。

## ドラッグ速度の分離

ドラッグ量から初速度への換算は `calculateLaunchVelocity()` が担当します。人間とCPUは `planetLaunchVelocity()` を通し、`Setting.InputVelocityReferenceSeconds` と `Setting.DragVelocityDivisor` で換算した速度に `Setting.LaunchVelocityMultiplier`（1.5）と惑星の初速倍率を掛けます。`PhysicsStepSeconds` は参照しないため、物理dtを変更しても操作感が直接変化しません。

## 本番物理を使う軌道予測

`TrajectoryPredictor`は簡易式や粗いdtを使わず、現在の`PhysicsWorld`をdeep cloneして、本番と同じ`PhysicsIntegratorKind`、6時間dt、選択した1投の年数を別の`SimulationRunner`で計算します。衝突系も天体参照をclone側へ対応付けて複製するため、activeStoneの表示予測に投石反発と中央吸収が反映されます。`PhysicsWorld.cloneWithMapping()`が元の`Planet`参照からclone側の対応天体を返すため、予測対象を配列indexの意味に依存せず指定できます。

clone側のmass、radius、collisionRadiusMetres、position、velocity、accelerationはすべて独立しています。仮のlaunch velocityと1投分の予測ステップはcloneだけへ適用され、本番世界へ副作用を与えません。

予測と実軌跡の物理状態は6時間ごとに更新しますが、`TrajectoryRecorder`は10ゲーム日ごとの`TrajectoryPoint`に加え、反発点・吸収点を記録します。samplingは描画量と履歴量だけを削減し、積分結果は変えません。`SimulationRunner.advance()`の任意after-stepコールバックを記録に使い、Integratorは物理計算だけを担当します。

## CPU候補のexact clone simulation

`CpuShotSimulator`もTrajectory Predictorと同じclone境界を利用します。現在のBlue Aiming盤面を`PhysicsWorld.cloneWithMapping()`で複製し、active Stoneのcloneだけへ候補初速度を設定します。`CollisionSystem.cloneForWorld()`で太陽と参加中の投球惑星・小惑星の参照をclone側へ張り替え、選択中の同じIntegrator、21,600秒のbase dt、本番と同じ `MatchSetup.shotDurationSeconds`（10年14,600・20年29,200・30年43,800 base step）を`SimulationRunner`で完走します。

候補simulationは最終位置・速度・吸収有無・得点だけを返し、10日sampleや`TrajectoryPoint[]`を生成しません。最善候補だけは決定後に既存`TrajectoryPredictor`をもう一度使い、Humanへ狙いを表示します。CPU専用の重力式、粗いdt、短い期間、collision省略はありません。

original world、Planetの位置・速度・加速度、MatchController、CurlingStoneのrelease / absorption / trajectoryは候補評価から変更されません。同じ初期盤面と初速度を本番worldへ適用した場合、1投終了時の物理状態は衝突・吸収を含めてclone候補結果と同じになります。

## 将来の拡張ポイント

- 新しい年数の選択肢を追加する場合は、本番・予測・CPUすべてが6時間刻みで完走できる値を使う。CPU難易度で期間は変えない。
- 早送り・低速化: `SimulationSecondsPerSecond` 相当のランタイム倍率をSimulation層へ追加する
- 一時停止: `advance()` に渡すゲーム内時間を0にする
- 描画補間: accumulatorの割合をView用に使い、物理状態を変更せず補間表示する
- 同一TOIの多点拘束: 現在の決定的な逐次解決を、必要なら同時拘束solverへ拡張する

これらは拡張点の説明であり、現時点では実装していません。

## 数値誤差とdtの限界

数値積分には打ち切り誤差と浮動小数点誤差があります。6時間dtは現時点の初期値であり、近接遭遇、高速運動、質量比の異なるあらゆる軌道条件に十分な精度を保証するものではありません。条件を変更した場合は、エネルギー誤差、軌道の発散、NaN/Infinityの有無を回帰テストまたは診断で確認してください。

## G4.1: chronological collision-aware step

`Setting.PhysicsStepSeconds`は常に6時間のbase fixed dtです。`SimulationRunner`は衝突系がある場合だけ、base step内部で次を反復します。

1. 現在の`PhysicsWorld`についてposition / velocity / accelerationとbody順をsnapshotする。
2. 選択中の同じIntegratorで残時間を仮積分する。
3. Stone–Stone / Stone–CentralBodyのswept-circle候補をすべて列挙し、最小TOIを選ぶ。
4. snapshotを既存`Planet`インスタンスへrestoreし、TOIまで全天体を同じIntegratorで進める。
5. 反発または吸収を解決し、残時間について反復する。

同時刻epsilon内では中央吸収、Stone反発、登録body順でtie-breakします。Stone接触は接近中だけImpulseを適用し、zero-time接触は1マイクロ秒の安全前進と最大12イベント/base stepで無限反復を防ぎます。上限後も残時間を同じIntegratorで完走するためhangや未消化時間を作りません。

`CollisionEvent.timeFromStepStartSeconds`は0～6時間の秒値です。Actual trailは吸収点とStone衝突点をこの時刻で追加するため、10日samplingの線分に方向転換が埋もれません。`TrajectoryPredictor`もclone世界を同じ`SimulationRunner`へ渡し、専用collision実装を持ちません。
