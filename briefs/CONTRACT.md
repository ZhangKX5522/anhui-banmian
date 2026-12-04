# 场景制作合同（所有格的子代理必读）

项目：《安徽牛肉板面》，137 s，1920×1080 **60fps**，120 BPM。仓库根目录 `/Users/zhangkx/AntigravityProject/anhui-banmian`。
语气：一本正经的小纪录片。笑点来自郑重其事的镜头和日常吃面习惯，不靠夸张变形。

## 1. 你拥有（可以改）的文件
- 你的场景文件 `src/scenes/sNN_xxx.js`（目前是占位，整体替换）。
- 你的面带段内关键点 `src/rig/knots/sNN.js`（不含两端交接点）。
- 如果简报另有说明（例如 14/15 格的 `src/rig/ladle.js`），以简报为准。
- 可以新建私有辅助文件 `src/scenes/lib/sNN_*.js`。

**其他文件一律不要改**，包括 kit、main、rig.js、boundaries.js、captions.js、meta.js 和其他格。确实需要改共享文件（例如交接点位置、字幕时间），请用 send_message 告诉总调度，说明理由，然后继续做别的。

## 2. 场景接口
```js
export default {
  id: 's05_song',
  // 可选。返回镜头 {zoom, cx, cy}（逻辑坐标中心）。段首、段尾 ±0.3 s 内必须是 {zoom:1, cx:500, cy:500}，
  // 否则过框会跳。不提供时默认为强拍轻推（第 1 拍 +2.5%，余下回落）。
  camera(c) {},
  // 必需。在逻辑坐标下作画：每格 1000×1000，屏幕上是中央 1080×1080；左右延展区 x∈[-389, 1389] 也要画满（不能留黑边）。
  draw(g, c) {},
  // 可选。段中把面带改成任意形状（例如碗中的面、被挑起的面、摔板形变），返回 {pts:[[x,y]...], w?}。
  // main 会在段首、段尾各 0.6 s 内把它自动混回 rig 轨迹，过框那一帧与 rig 完全一致。
  shapeRibbon(rib, c) {},
  // 必需。用本格画风画面带。rib = 混合后的面带 {pts（由尾到头）, w, head:{p, theta, speed}, visible, blend}。
  drawRibbon(g, rib, c) {},
  // 可选。画在面带上方的前景（例如筷子、手、画框）。
  drawFront(g, c) {},
};
```
- `g.drawingContext` 是 Canvas2D，已经建立好逻辑坐标变换。直接用 ctx 作画，或用 kit 工具。
- `c = { t, local（段内秒，0–6）, dur, k, pan:[x,y]（本段镜头平移累计量，内容应左移 pan[0]）, rib（原始 rig 面带）, ribShaped, p（p5 2D 实例）, env }`。
- 过框时，main 会在 T±0.25 s 内同时调用上下两格的 `draw`，所以你的场景在 `local` 略小于 0 或略大于 6 时也必须能正常画（夹住即可）。
- 面带的笔触、材质、配色在强拍那一帧切换成你的画风；几何由 rig 保证连续。
- 面宽请使用 `rib.w`。段中可以变宽变窄，但段首、段尾 0.6 s 内要回到 `rib.w`。用 `shapeRibbon` 返回 `w` 最省事。

## 3. 确定性与性能（硬性要求）
- 禁止使用 `Math.random`、`Date`、`performance.now`，以及未经 seed 的 `p.random`/`p.noise`。随机统一用 `kit.rng(seed)`、`kit.hash2`、`kit.vnoise`、`kit.fbm`。
- 同一个 t 必须永远画出同一帧，与渲染顺序无关。缓存只能以静态参数作为 key（`kit.cached`、`textureLayer`、`brushLayer`、`washLayer`、`rubbingLayer`）。
- 性能目标：单帧平均 ≤ 30 ms（1920×1080）。大面积纹理、山石、底稿一律缓存成离屏 canvas，逐帧只做合成和少量动态笔画。
- 皮影、像素、聊天动图三处的画面内容量化到每秒 8–12 次更新（例如 `tq = Math.floor(t*10)/10`），但镜头运动按 60fps 走。其他格按 60fps 连续运动。

## 4. 共享工具
- `src/kit/kit.js`：`rng`、`hash2`、`vnoise`、`fbm`、`hex`、`rgba`、`mix`、`cached`、`makeCanvas`、`textureLayer`（材质底）、`ctext`/`wrapText`（中文文字，`FONTS.song|hei|kai|serifEn|mono`）、`resample`、`ribbonPolygon`、`polyPath`、`VIEW`（视野）、`LS`。
- `src/kit/ink.js`（水墨格共用）：`drawPaper(ctx, 'xuan'|'silk'|'rubbing', panX)`、`dryStroke`（飞白笔触）、`wash`（晕染）、`washLayer`、`inkDots`、`seal`（印章）、`rubbingLayer`（拓片肌理）。水墨格共用这些工具，但各格的笔法必须不同。
- `src/kit/brush.js`：`brushLayer(key, W, H, (brush, p) => {...}, {seed, bg})`，在隐藏的 WEBGL 实例上用 **p5.brush**（MIT）作画，返回缓存的 2D canvas。
  - 适合静态材质层：皴擦、水彩、油画笔触底、排线。
  - 尽量给出不透明的 `bg`（与底材同色），透明底上的 fill 会出现白边。
  - 每张约 40–200 ms，**只能在缓存里用，不能逐帧调用**。
- `src/beat/beat.js`：`BEAT=0.5`、`BAR=2`、`smooth`、`smoother`、`easeOut`、`easeIn`、`easeInOut`、`backOut`、`win(x,a,b)`、`inv`、`pulse(t, at, len)`、`lerp`、`clamp`。
- `src/rig/rig.js`：`ribbon(t)`、`bowl(t)`（共享碗口，第 20 格和片尾沿用）、`steam(t, emitters, count, height)`、`ladle(t)`、`panAt(t)`、`headAt(t)`。

## 5. 版式安全区（逻辑坐标）
- 下方字幕带：屏幕 y > 960 px，约等于逻辑 y > 890。这一带的中间不要放关键信息。
- 右下美术风格卡：逻辑 x > 980 且 y > 840。保持安静，不要画重要内容，面带也不要从这里穿过。
- 风格卡和事实字幕由 main 统一绘制，**场景里不要画**。画面内的文字（地图地名、菜单、路牌、UI 文案）由场景自己画。

## 6. 节拍结构（每格 6 s = 3 小节，强拍在 local = 0, 2, 4）
- 第 1 小节（0–2 s）：建立画面。
- 第 2 小节（2–4 s）：给出知识点、笑点或食物特写；事实字幕在 local = 2.0 出现，约 3.4 s。
- 第 3 小节（4–6 s）：用面带或轮廓把动作交给下一格。
- 重要动作踩在拍点上：local = 0、0.5、1.0 … 每 0.5 s 一拍。

## 7. 内容口径（不得改动事实）
- 安徽阜阳太和有传统板面，代表做法以羊肉为主。
- 板面手艺随做面的人来到石家庄，逐渐发展出当地流行的牛肉版本。
- 石家庄街头能看到「安徽牛肉板面」的招牌。
- 宽面代表石家庄版本；菜单上也带到细面，以及可选的卤蛋、兰花干。
- 手工摔面讲的是传统做法和「板」字的来历。
- 店铺、旅途、摊主都是示意性场景。年代只写在风格卡上（main 负责），画面里不要写年份。
- 具体作品致敬仅限已核验的公有领域作品。游戏、聊天、平台界面、图标全部虚构原创，不出现真实品牌名或真实 logo。

## 8. 自查流程（必须做，迭代到满意，最多约 4 轮）
```sh
cd /Users/zhangkx/AntigravityProject/anhui-banmian
node tools/contact.mjs --preset panel --k NN --w 320          # 段内 15 个时间点 + 进出过框各 ±2 帧 → contact/panelNN_60.jpg
node tools/contact.mjs --times 41.0,42.5 --cols 2 --w 960 --out contact/sNN_detail.jpg   # 大图细看
node tools/shot.mjs --t 43.25                                  # 单帧原尺寸 → shots/
node tools/check-handoff.mjs --fps 60                          # 改了段内关键点后跑一次，必须全部 OK
```
用 read_file 打开生成的图片，**亲眼检查**：
- 画风是否到位，要有前、中、后景和材质，不能只是色块。
- 信息是否可读。
- 面带进、出框是否顺。
- 强拍动作是否落在拍点上。
- 字幕区和风格卡区是否干净。

测单帧耗时，可以在浏览器里多次调用 `FILM.renderAt`，也可以看 shot 的总耗时。**不要跑全片渲染。**

## 9. 交付
完成后给总调度发一条简短汇报：
- 做了什么。
- 改了哪些文件。
- 段内面带的形态。
- 单帧大致耗时。
- 已知问题。
- 需要总调度协调的事项（例如交接点位置）。
