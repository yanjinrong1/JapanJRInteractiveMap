# Batch 01 · 同站换乘线位审阅

本轮修改 7 站。点站名会打开 `shape_adjustment` 的 Cloudflare 分支预览，地图定位到对应站点及进出站线路。链接在该分支构建发布后生效。

| 站点 | 本轮修改 |
| --- | --- |
| [春日部](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002785&zoom=16.8) | TI 在北，TD 在南。两线共用一个站块。站中心前后约 650 米的检查点均保持该线位顺序。 |
| [国府津](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=005157&zoom=16.8) | 御殿场线在北侧进站，JS 居中，东海道线在南侧。站块覆盖三条线。 |
| [长津田](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=004430&zoom=16.8) | 儿童国线转弯后接入站块北端。田园都市线和横滨线在南侧依次并行，三个站台用一个站块表示。 |
| [栃木](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002313&zoom=16.8) | JR 两毛线在北，东武日光线在南，站区内保持固定线位。 |
| [东饭能](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002997&zoom=16.8) | 八高线在东，西武池袋线在西。两线在共用站块两端平行进出。 |
| [萩山](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=003312&zoom=16.8) | 拝岛线与多摩湖线在站区保持线位，分别接回原线路。 |
| [临空城（りんくうタウン）](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=007996&zoom=16.8) | JR 关西机场线与南海机场线在共用站块两侧保持各自的颜色和线位。 |

## 筛查与验收

- 对全国示意图的 952 个多线路站取样，检查了 1,511 对线路。初筛标出 342 条待核对的线路对，其中包含穿越、图上线位过近以及共轨或重叠服务。这个数字是筛查结果。
- 本轮对表中 7 站进行了局部调整。西船桥作为样式参考，已调整过的走廊沿用已有规则。其他候选还需核对实际站区和立体交叉后再决定。
- 几何回归测试检查站块跨度、进出站线位顺序和终点线路的接入。春日部检查范围包括离站中心约 650 米的进路。

## 第二轮 · 春日部返修与地方小站

春日部重画 TI、TD 在站区两端的曲线，TD 保持从南侧进出。地方站沿各自的主线方向画共用站块，支线从与实际分岔相应的一侧接入。本轮调整范围为以下 11 站。

| 站点 | 本轮修改 |
| --- | --- |
| [春日部](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002785&zoom=16.8) | 重画站区两端的过渡曲线，TD 从 TI 南侧进出。 |
| [东钏路（東釧路）](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=000309&zoom=16.8) | 钏网线在根室线北侧并行，从东端转向北。 |
| [羽前千岁（羽前千歳）](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=001148&zoom=16.8) | 仙山线从奥羽线东侧接入共用站块。 |
| [惠那（恵那）](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=004662&zoom=16.8) | 明知线在中央本线南侧进出，在站东向南分岔。 |
| [伯耆大山](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=004738&zoom=16.8) | 伯备线在山阴线南侧接入，沿站东侧转弯。 |
| [宍道](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=004793&zoom=16.8) | 木次线从山阴本线南侧分出，站区并行。 |
| [大原](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=005229&zoom=16.8) | 夷隅铁道在外房线西侧接入，共用一个站块。 |
| [东津山（東津山）](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=005806&zoom=16.8) | 因美线从姬新线北侧接入，分岔接回各自线路。 |
| [新所原](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=006960&zoom=16.8) | 天龙滨名湖线在东海道线北侧接入共用站块。 |
| [佃](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=008552&zoom=16.8) | 德岛线从土赞线南侧接入，东侧平滑分岔。 |
| [北宇和岛（北宇和島）](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=009471&zoom=16.8) | 予土线位于予赞线东侧，共用一个站块。 |

## 第三轮 · 首轮六站返修

将首轮剩余的六站改用等距采样的连续曲线重画进路，各条线在站外顺着原线路的方向接回。春日部的返修记录见第二轮。

| 站点 | 本轮修改 |
| --- | --- |
| [国府津](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=005157&zoom=16.8) | 延长 JS 与东海道线在站西侧的并行区间，御殿场线在北侧转出。 |
| [长津田](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=004430&zoom=16.8) | 重画儿童国线北侧的进站弧线，并平接三线共用站块。 |
| [栃木](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002313&zoom=16.8) | 两毛线与东武日光线在站区内维持南北线位，两端沿各自方向转出。 |
| [东饭能](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002997&zoom=16.8) | 八高线在东、池袋线在西。重画池袋线在站区两端的转弯。 |
| [萩山](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=003312&zoom=16.8) | 拝岛线与多摩湖线沿同向进入站区，各自顺势分岔。 |
| [临空城（りんくうタウン）](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=007996&zoom=16.8) | 延长 JR 与南海两条线的并行段，站块和两端间距一致。 |

## 长津田与栃木 · 对照实测轨道返修

- [长津田预览](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=004430&zoom=16.8)。恢复田园都市线从西南接近、跨过横滨线后再并行的走向。线位间距从实测跨线位置以东渐入。[田园都市线西侧轨道](https://www.openstreetmap.org/way/360602266) · [横滨线轨道](https://www.openstreetmap.org/way/741671221)
- [栃木预览](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002313&zoom=16.8)。把两毛线站东段移回测绘轨道，沿原走向与东武日光线分开。[两毛线站东轨道](https://www.openstreetmap.org/way/24371169) · [东武日光线轨道](https://www.openstreetmap.org/way/24403323)

## 东饭能、萩山与国府津 · 对照实轨返修

| 站点 | 修改 |
| --- | --- |
| [东饭能](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002997&zoom=16.8) · [饭能](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=002999&zoom=15.5) | 池袋线南北两端沿实轨转弯，饭能站的折返接线也按实际道岔位置重画。八高线沿站台东侧通过，两线仍共用一个站块。[东饭能实轨](https://www.openstreetmap.org/way/41234324) · [饭能接线](https://www.openstreetmap.org/way/683250559) |
| [萩山](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=003312&zoom=16.8) | 去掉拝岛线西侧的人为突起，让多摩湖线在道岔区换边。恢复拝岛线往小平方向的浅弯。[西侧实轨](https://www.openstreetmap.org/way/556395955) · [东侧实轨](https://www.openstreetmap.org/way/284644934) |
| [国府津](https://shape-adjustment.japan-interactive-rail-map.pages.dev/?station=005157&zoom=16.8) | 御殿场线沿实际进站弯道靠拢。湘南新宿线与东海道线共用同一条轨道走向，在示意图上并列表示。[御殿场线实轨](https://www.openstreetmap.org/way/152955225) |
