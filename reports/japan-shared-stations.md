# 同站换乘线位审阅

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
