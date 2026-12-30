# PlanetCurling の画像素材

内蔵の画像生成ツール（`image_gen`）で制作・編集し、配信用に縮小・圧縮した6点です。ゲームはリポジトリ内のファイルだけを読み込みます。ビルドや実行に画像生成ツールや外部配信サービスは不要です。

| 用途 | ファイル | `game.json` のID | 寸法（px） | 形式 |
|---|---|---|---:|---|
| タイトル背景 | [title-space.jpg](../image/title-space.jpg) | `titleSpace` | 1280×720 | JPEG（品質93） |
| タイトルロゴ | [title-logo.png](../image/title-logo.png) | `titleLogo` | 560×229 | 透過PNG |
| 盤面の星雲 | [nebula.jpg](../image/nebula.jpg) | `nebula` | 720×720 | JPEG（品質94） |
| 惑星と太陽 | [orbs.png](../image/orbs.png) | `orbs` | 384×256 | 透過PNG、3列×2段 |
| 追加惑星 | [planets.png](../image/planets.png) | `planets` | 384×256 | 透過PNG、3列×2段 |
| 小惑星 | [asteroids.png](../image/asteroids.png) | `asteroids` | 240×80 | 透過PNG、3列×1段 |

タイトルの左側はメニュー用に暗く保ち、ボタンと難易度の文字は背景に焼き込まず、ゲーム側で描きます。盤面中央も暗く保ち、物理位置に追従するリングや軌跡は描画層に任せます。

`orbs.png` は1コマ128×128 pxで、左からRedの黄色い惑星、Blueの水色の惑星、太陽です。上段は通常の顔、下段は投球時に目をぎゅっとつぶった顔です。太陽は上段だけを使います。盤面では惑星の輪郭にチーム色を添え、得点欄・結果・ルールでは通常の顔を使います。

`planets.png` は同じコマ割りで左から MINT・MAGMA・AURORA。両チームが同じ種類を選んでも盤面の縁と軌跡で判別できます。`asteroids.png` は1コマ80×80 pxの岩を配置順に繰り返します。追加の2枚は `orbs.png` を絵柄の参照にして作成し、透過を維持したまま各コマの中心と大きさをそろえています。

差し替える場合は `src/orb_view.ts` の切り出し範囲と上下のコマの中心を揃え、`game.json` のIDと寸法を保ちます。`npm run build` と `npm run export-html` で確認します。

## 生成時のプロンプト

以下は元画像用の指示です。同じ指示でも同一の画像にはならないため、ビルドでは上記の配信用素材を使用します。

### タイトル背景

```text
Use case: stylized-concept
Asset type: finished, full-bleed 16:9 key art background for a bright, stylish arcade game title screen. Original high-end digital illustration with EXTRA WIDE landscape framing, no words or UI.
Primary request: A breathtaking kinetic orbital chase between a brilliant vermilion-red miniature planet and a smaller electric cerulean blue miniature planet, curling around a radiant golden sun. They streak across deep outer space leaving long elegant luminous swooping curved comet trails in matching colors. Express the thrill of orbital physics in one bold graphic gesture.
Composition/framing: ALL the action on the RIGHT HAND 55% of the picture. The entire LEFT 45% must be nearly empty very deep midnight navy, subtly dotted with faint pinprick stars, a clean quiet negative space to place title and buttons later. No vertical seam, gradual fading into the space on the left. Large iconic foreground pearlescent RED orb at 70% across, 65% down with marbled scarlet and coral swirling storm bands, round and sharply rim-lit with a bright glint, 22% of frame width in diameter. The luminous smaller BLUE orb high toward the upper right, snowy cyan cloud bands, azure glow. They are plunging along two huge flowing sweeping arcs in opposite directions. A distant warm golden sun near the right center, blazing through the gaps between the orbits. Spacious, dynamic diagonal composition, silhouettes readable at thumbnail scale.
Style/medium: premium illustrated space arcade poster, graphic cel-shaded shapes, gently painterly swirls, clean striking highlights, elegant finely tapered light trails, vibrant little four-point glints, sparse flecks of light and distant stars over dreamy deep indigo, blue and purple nebula wisps. Cinematic, charming, not photoreal. An original polished game illustration with lush saturated complementary color and deep rich shadows.
Constraints: Landscape 16:9. Absolutely no typography, lettering, numbers, frames, HUD, controls, logos, watermark, people, faces, spacecraft, sports equipment, buildings or characters. Preserve empty dark left side all the way from top to bottom.
```

### タイトルロゴ

```text
Use case: logo-brand
Asset type: transparent hand-lettered title wordmark for an original space sports arcade game.
Text (verbatim): "PLANET" on the top line and "CURLING" on the bottom line. Only the two words PLANET CURLING, must be spelled exactly, all caps and extremely legible.
Style: punchy fast original 2D arcade sports logo. Bold forward-slanted custom chunky geometric extra-wide sans serif lettering, subtly beveled cut corners, tight tracking, racing speed. White with a very light ice-blue edge on PLANET. Brilliant hot golden yellow with a little tangerine on the lower edges of CURLING. Deep indigo hard-edged inset drop extrusion and thin dark navy outline make it read against dark space. A single elegantly tapered icy turquoise orbital swoosh underlines CURLING and ends with a small four-point star glint. Clean precise finish, very legible. Compact, timeless, ultra-polished colorful illustrated lettering.
Composition/framing: Landscape wide short lockup, two closely stacked equally wide words, visually centered, nearly filling the canvas with small fully transparent margins on all sides. Baselines horizontal, each word is straight across with italic letters. Absolutely no cropping, no background at all.
Constraints: genuine transparent background PNG, no scene, no other text, no characters, no emblems, no balls, no planet illustration, no enclosing badge, no watermark and no scattered little details.
```

### 盤面の星雲

```text
Use case: stylized-concept
Asset type: subtle square background for the top-down playfield of an original arcade game about throwing planets into orbit. Backdrop only. Exact 1:1 square.
Primary request: A beautiful very dark midnight-blue field of deep space with a gentle nebula framing the edges. A few soft swirls of luminous richly saturated indigo, dark sapphire blue and a hint of violet stardust dust along the extreme lower left corner and a delicate ribbon in the top right corner. A sparse sprinkle of TINY pinprick white and blue stars in varied sizes, very few small tapered four-point glints. Impression of great depth and scale, artistic stylized painted space game art, elegant, calm.
Composition: 80 percent negative space, mostly almost-black with a rich midnight blue tint. Very dark and very quiet in the entire middle area to maximize contrast for game pieces added later. No horizon. No big bright objects. All details very small, wispy and subtle. Corners are more colorful.
Constraints: strictly empty space backdrop with NO planets, no rings, no moon, no sun, no orbits, no grid, no lens flares, no spaceships, no text, characters, UI, logos, borders or watermarks.
```

### 惑星と太陽（背景透過と投球時の表情）

[planet1.PNG](../image/planet1.PNG)、[planet2.PNG](../image/planet2.PNG)、[sun.PNG](../image/sun.PNG) の順に元絵を渡し、青い背景と軌道線を除いて表情差分を作成しました。元ファイルはそのまま保存し、透過した各コマの中心とサイズを揃えて配信用シートにまとめています。

```text
Use case: background-extraction
Asset type: one 3-column by 2-row character animation sprite sheet on genuinely transparent alpha. Wide landscape, ratio 3:2.
Input images: Image 1 is the original yellow planet to cut out; Image 2 is the original sky-blue planet to cut out; Image 3 is the original little smiling sun to cut out. All three are edit targets.
Primary request: remove the slate blue square backgrounds and the stray white orbital lines around these very cute handmade characters. Extract the three original drawings intact onto the TOP row, in order. Repeat the very same characters below, in exact registration and the same size, but on the BOTTOM ROW ONLY squeeze the two planets' eyes very tightly shut in an adorable expression of effort on takeoff, like > <. Those are two bold black inward-pointing angle shapes for eyes; definitely not a wink, no pupils. Preserve the smiling mouths. Keep the third character, the sun, with the same happy face as before.
Top left: bright yellow round planet, playful little short black angled eyebrows above two dot eyes and a little tilted smile, face off center toward upper right as in Image 1. Top middle: light sky-blue planet with gentle closed U-shaped eyes and a serene, tilted smile like Image 2. Top right: warm apricot-orange sun with a scalloped golden yellow corona, two tiny dot eyes and little smile high up as in Image 3. Use the original facial features, positions and colors, smooth dark nearly-black outlines and slightly bold legible ink for tiny scale.
Style: preserve the sweet simple doodle faces, shape, flat solid fill colors, slightly tilted expressions and hand drawn black line quality of the originals. NO shading, no modeled surfaces. Do not redesign or add embellishments. The only animation change from row to row is the sharply pinched tightly closed eyes of the yellow and blue planets. Bottom left and bottom middle BOTH have very clear > < eyes.
Framing: SIX isolated round sprites spaced evenly in a regular invisible 3x2 grid of equal square cells. Each character centered in its individual cell, same diameter occupying about 84% of the cell width. Clear transparent gap between all orbs. Full uncropped silhouettes. Each body's fill must be fully opaque, with transparency outside the silhouettes only.
Avoid: absolutely no background, checkerboard, stars, orbit lines, rectangles, text, other objects, frames, seams, streaks, shadows, outer white stroke, highlights, pink cheeks, tongues, limbs, accessories, surrounding particles or extra details.
```

### 追加惑星

```text
Use case: stylized-concept
Asset type: a transparent, production-ready hand-drawn 2D videogame sprite atlas, 3 columns and 2 rows exactly, landscape 3:2.
Input image 1 is the STYLE AND FACE REFERENCE ONLY: the game's current classic planet sheet. Make three NEW original planet characters as their friends with the very same simple smiley face drawing style. No sun in this one.
Primary request: SIX circular planet drawings only. Each column is one distinctive planet, each row one expression. Each body a perfectly round solid-color disk with a fine dark ink outline just as in the reference, same size, lots of uninterrupted body color and a few simple bold graphic markings for planet identity. Each one has a distinct cute, slightly tilted hand-inked face near upper middle, placed carefully away from the markings. Use black dot eyes and simple little curved mouths. Make the facial features bold enough to read at 40 pixels.
Column one: bright mint-aqua planet with two or three teal crescent-shaped craters along its lower left edge, a cheerful dot-eyed smile a little toward top right and a tiny coral blush on its cheeks. Column two: tangerine-coral volcanic planet with a couple of bold darker vermilion angular lava stripes along the lower edge, two mischievous little sharp brows above black dot eyes and a confident little grin. Column three: periwinkle-lilac planet with two warm pink and pale cream wavy bands along its lower third, relaxed sweet U-shaped eyes and a little happy smile with a tilted face toward top left. NO rings or objects outside the circles.
TOP ROW: normal expressions as described. BOTTOM ROW: repeat the exact same three designs and markings directly underneath, in identical order and size. Change ONLY the eyes of each one to tightly squeezed > < shaped eyes like the reference bottom left, two black angle strokes pointing inward, absolutely no pupils on bottom row. Preserve the smile. Even spacing between sprites, wide transparent margin between and around cells. Fully opaque body color. Actual transparent alpha outside of each circle. No gradients, 3D, textures, shadows or complex lighting. No stars, no outer objects, no text, no checkerboard, no lines between cells.
```

### 小惑星

```text
Use case: stylized-concept
Asset type: Transparent sprite strip for a hand-drawn orbital curling game. Wide, 3:1 ratio, one horizontal row of three SEPARATE, equal-sized, small floating asteroid game pieces.
Input image 1 is only an illustration style reference for the simple dark linework. These new pieces are grey rocks, not planets or characters.
Primary request: Three different cute chunky grey-blue space rocks. Each asteroid is a nearly round but visibly irregular faceted boulder with a few angular corners, dark navy thin outer outline, a little silver rim along its top left edge, and two or three chunky dark indented moon-craters. Two or three flat color tones in cool slate with a lighter top and a little dark bluish bottom facet. Very clean bold readable shape, large simple details legible as a 22px game sprite. Left has a small notch at top right, middle is slightly asymmetric with a low left shoulder, right has a broad flat top with a crater. No eyes or faces. Isolate each in an equal square cell with clear transparent margins all the way around and space in between. No surface under the stones, shadows, dust, tiny extra particles, background, words, frames or checkerboard. Genuinely transparent alpha.
```
