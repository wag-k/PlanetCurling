# PlanetCurling の画像素材

内蔵の画像生成ツール（`image_gen`）で個別に制作し、配信用に縮小・圧縮した4点です。ゲームはリポジトリ内のファイルだけを読み込みます。ビルドや実行に画像生成ツールや外部配信サービスは不要です。

| 用途 | ファイル | `game.json` のID | 寸法（px） | 形式 |
|---|---|---|---:|---|
| タイトル背景 | [title-space.jpg](../image/title-space.jpg) | `titleSpace` | 1280×720 | JPEG（品質93） |
| タイトルロゴ | [title-logo.png](../image/title-logo.png) | `titleLogo` | 560×229 | 透過PNG |
| 盤面の星雲 | [nebula.jpg](../image/nebula.jpg) | `nebula` | 720×720 | JPEG（品質94） |
| 赤・青・太陽 | [orbs.png](../image/orbs.png) | `orbs` | 384×128 | 透過PNG、横3コマ |

タイトルの左側はメニュー用に暗く保ち、ボタンと難易度の文字は背景に焼き込まず、ゲーム側で描きます。盤面中央も暗く保ち、物理位置に追従するリングや軌跡は描画層に任せます。

惑星の画像は左から赤、青、太陽です。差し替えるときは `src/orb_view.ts` の各コマの中心と切り出し範囲を確認してください。盤面・得点欄・結果・ルールの各画面で同じコマを使います。背景とロゴを含めて差し替える場合は、`game.json` のIDと寸法を保ち、`npm run build` と `npm run export-html` で確認します。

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

### 赤・青・太陽

```text
Use case: stylized-concept
Asset type: one production sprite sheet on genuine transparency for a colorful orbital curling arcade game.
Primary request: horizontal row of THREE SEPARATE fully visible, beautiful compact circular planet icons. Each orb of identical size, symmetric perfectly round, rendered as a stylish miniature cel-shaded 3D sphere, painted marbled swirls, richly shaded lower right, one sparkling white glint on upper left, bright thin inner rim. Designed to be very clear at tiny size.
Left to right: 1 a vivid scarlet red planet with one coral-red curving cloud band, 2 a bright sapphire blue planet with one cyan curving cloud band, 3 a brilliant orange and sunny yellow star in the shape of an orb with a short fiery corona, keeping a round silhouette. One of each, only three!
Composition: canvas of 3:1 aspect ratio, arranged in a single line, like a grid of three equal square cells with invisible boundaries. Their centers at x = one sixth, one half, five sixths, same exact y on horizontal midline. Each sphere diameter about 80% of height. Completely isolated, generous transparent padding and clear gaps all around. Nothing touches frame or each other.
Style: bold clean shapes, charming polished Japanese arcade game detail with high contrast and solid color, no hard black outlines. A premium miniature, not busy. No faces, letters, icons on the spheres, text, stars in background, frames, dividers, cast shadows, rings, trails or moons. Transparent background with alpha channel.
```
