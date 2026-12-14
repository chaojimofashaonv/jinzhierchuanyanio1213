# yanio 应用图标

白色主题：图标里直接排英文 **yanio**，用桌面默认的纸白 + 墨色。
字形取自 Georgia Bold，已转成 path，**不依赖本机字体**，任何环境渲染一致。

| 色 | 值 | 用途 |
|---|---|---|
| 墨 | `#26241f` | 字标（桌面 `--ink`） |
| 纸白 | `#fbfaf6` | 底色基准（桌面 `--paper`） |
| 纸白渐变 | `#ffffff → #fdfcf8 → #f5f2ea` | 图标底板，上白下暖 |
| 描边 | `rgba(38,36,31,.085)` + 顶部白色高光 | 1px 纸边 |

字标排版：占宽 **72%**，字距 0.03em，墨迹居中后上移 1.2% 做视觉居中。

## 文件

```
yanio-icon.svg          1024 圆角主图标（纸白渐变，四角透明）
yanio-icon-square.svg   1024 满版方图（无圆角，给 iOS / 安卓启动图标，系统自己蒙版）
yanio-icon-flat.svg     1024 纯白无渐变版
yanio-favicon.svg       64 标签页专用（字排到 88%，16/32px 更认得出）
preview.png             总览图（preview@2x.png 为 2 倍）
png/yanio-{1024,512,256,180,120,96,64,32,16}.png
png/yanio-square-{1024,512,180}.png
_build/build.py         生成脚本（SVG 源）
_build/preview.html     预览页（截图即 preview.png）
```

## 用法

已接在 `index.html`、`views/chat/index.html`：

```html
<link rel="icon" type="image/svg+xml" href="assets/icons/yanio-favicon.svg">
<link rel="apple-touch-icon" href="assets/icons/png/yanio-square-180.png">
```

`views/` 里的页面用 `../../assets/...`。换图标后浏览器会缓存旧标签页图标，
`Ctrl+F5` 或关掉标签重开才看得到新的。

小尺寸场景直接用 `png/` 里对应尺寸，不要拿 1024 让浏览器临时缩。
`yanio` 五个字母在 64px 以上清楚，32px 可辨，16px 会糊成一条——16px 建议改用纯 `y` 单字母版本。

## 重新生成

Windows 上装好 Chrome + Python + `fonttools`：

```bash
python assets/icons/_build/build.py     # 重写 3 个 SVG
```

PNG 由 Chrome headless 截图导出后按尺寸裁切（见 `_build`）。
改占宽 / 字距 / 上下微调，调 `build.py` 里的 `word_path(width_ratio, tracking_em, dy)`。
