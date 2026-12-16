"""Bundle trusted local scene fragments, stylesheet and player into one offline HTML file."""
from pathlib import Path
import argparse
import html
import re

ASSETS = Path(__file__).resolve().parent.parent / "assets"


def read(path):
    return path.read_text(encoding="utf-8-sig")


def build(files, title, footer):
    scenes = []
    for file in files:
        s = read(file)
        if len(re.findall(r'<section\b[^>]*\bclass\s*=\s*["\'][^"\']*\bscene\b', s, re.I)) != 1:
            raise ValueError(f"{file} 应含一个 section.scene")
        scenes.append(s)
    doc = f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:">
<title>{html.escape(title)}</title><style>{read(ASSETS / 'stage.css')}</style>
<script>{read(ASSETS / 'player.js')}</script></head>
<body>
<main id="stage" data-footer="{html.escape(footer,quote=True)}">
{chr(10).join(scenes)}
</main>
<aside id="speech" hidden></aside>
<nav id="controls" aria-label="放映控制">
<button id="back" title="上一拍（←）" aria-label="上一拍">←</button>
<select id="jump" aria-label="跳转场景"></select>
<span id="marker" aria-live="polite"></span>
<button id="forward" title="下一拍（→ 或空格）">下一拍 →</button>
<span class="sep"></span>
<button id="replay" title="从本页开头播放（R）">重播 R</button>
<button id="pause" title="暂停或继续（P）">暂停 P</button>
<button id="static" title="切换完整静帧（S）">静帧 S</button>
<button id="notes" title="讲稿（N）">讲稿 N</button>
<button id="show" title="放映（F）">放映 F</button>
</nav>
<dialog id="proof"><button title="关闭（Esc）">关闭 ×</button><div></div></dialog>
</body></html>"""
    resource = re.search(r"""<(?:img|audio|video|source|link|script|iframe|image|use)\b[^>]*?\s(?:src|href|poster|xlink:href)\s*=\s*["'](?!data:|#)|(?:url\(\s*["']?(?!["']|data:|#)[^)"'\s]+|@import\s)""", doc, re.I)
    if resource:
        raise ValueError("请先内嵌依赖资源 " + doc[resource.start():resource.start()+110])
    return doc


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("scenes", nargs="*", type=Path, help="按放映顺序提供场景片段，留空构建演示样例")
    cli.add_argument("-o", "--output", type=Path, required=True)
    cli.add_argument("--title")
    cli.add_argument("--footer")
    args = cli.parse_args()
    sample = not args.scenes
    scenes = args.scenes or [ASSETS / "scenes" / (name + ".html") for name in ("reroute", "hub", "trace", "feedback")]
    if args.output.suffix.lower() != ".html" or args.output.resolve() in (p.resolve() for p in scenes):
        cli.error("使用独立的 .html 文件作为输出，不能覆盖场景片段")
    content = build(scenes, args.title or ("PPTskill · 动效样例" if sample else args.output.stem),
                    args.footer if args.footer is not None else ("PPTskill    /    包裹转运示意，所有记录均为虚构" if sample else ""))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(content, encoding="utf-8")
    print(f"{args.output}  ({len(scenes)} scenes)")
