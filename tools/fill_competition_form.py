from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from pathlib import Path

SOURCE = Path(r"D:\下载\【赛题1-模板1】创新赛-作品信息收集表-学校-队名-队长姓名-手机号 （初赛阶段）.docx")
DEST = Path(r"D:\Develop\ICT创新赛\release\求其-第十一届华为ICT大赛-作品信息收集表-最终版.docx")
SHOTS = Path(r"D:\Develop\ICT创新赛\screenshots")

BACKGROUND = """当代年轻人长期处在短视频、社交消息与连续通知包围的高刺激数字环境中，注意力很难真正停下来；想在课间、通勤、睡前用 3–5 分钟放松一下，却常常被新的信息流带走。现有休闲游戏往往广告多、规则复杂、需要注册或联网，视觉刺激过强，很难做到“打开即玩、玩完即走”。

「求其」是一款中式极简风格的无广告解压小游戏合集，以温暖米白底色、克制动效和低压力反馈，提供颜色反应、华容道拼图、舒尔特、数独、数织、打地鼠、小球追踪、寻钥之路、得失之间 9 个轻量玩法。用户无需注册、无需联网，打开即可开始；产品支持无限随机关卡、连续通过统计、可排除不想玩的游戏，以及在本地保存各游戏最佳成绩。它把“短时专注、轻量认知训练、情绪松绑”结合起来，适合碎片时间使用，也为不习惯复杂游戏的人提供一个低门槛的放松入口。"""

CODEARTS = """本项目从一句“做一个极简、温暖、无广告、可离线的小游戏合集”出发，使用华为云码道 CodeArts 代码智能体参与从需求到上线的完整开发过程。

需求理解：CodeArts 将自然语言目标拆解为信息架构、9 个游戏清单、交互规则、适配要求和验收标准，并生成分阶段任务，减少遗漏。

代码生成：在 CodeArts 辅助下搭建 Expo + React Native Web + TypeScript 工程，生成路由、游戏注册表、9 个游戏的逻辑模块与页面组件，以及新手引导、设置、本地记录等公共模块；对关卡生成、随机调度、计时、手势和主题等重复逻辑进行批量实现和重构。

项目构建与问题修复：通过 CodeArts 辅助类型检查、单元测试补全、代码审查和问题定位，修复跨端布局、手势冲突、计时器清理、边界条件等问题；将游戏规则与 UI 分层，形成可独立测试的纯函数模块。

交付上线：通过 CodeArts 完成 Android 原生工程生成、Release 构建和 APK 打包，并导出 Web 版本作为在线预览；最终交付形态为可直接安装的 Android App。

最终交付 9 个完整玩法、69 项自动化测试全部通过、TypeScript 严格模式零错误的可运行作品，并完成 Android APK 构建。CodeArts 让“想法→原型→可玩版本→可安装 App”的周期明显缩短，验证了 AI 代码智能体在小型创意产品中的实际提效价值。"""

TECH = """「求其」采用 Expo SDK 58 + React Native 0.88 + React 19 + TypeScript 构建，一套代码同时覆盖 Web 与原生端。应用使用自研轻量路由管理首页、游戏列表、游戏页、设置页与随机关卡；每个游戏由“纯 TypeScript 规则模块 + React Native 页面组件”组成，规则层不依赖 UI，可独立做单元测试。整体采用竖屏、安全区、固定棋盘和统一暖色主题，保证小屏设备上的稳定布局。

用户在本地保存最佳成绩、引导完成状态与偏好，不收集账号和个人数据；随机关卡从玩家保留的游戏集合中抽题，保证相邻关卡不重复，并持续记录总通过数、当前连续通过和最长连续通过。整个作品在华为云码道 CodeArts 的辅助下完成需求拆解、模块实现、问题修复和静态构建。

关键技术模块：
模块1 游戏规则引擎：9 个游戏各有独立 engine/levels 模块，负责盘面生成、合法性校验、计分、胜负判定和随机调度；随机数可注入，便于复现和测试。
模块2 游戏页面与交互：基于 React Native Web 组件、PanResponder 和自适应布局实现点击、拖拽、滑动、长按等手势；通过固定棋盘、尺寸计算和主题变量避免页面跳动。
模块3 随机关卡与本地记录：无限关卡调度器支持游戏排除、相邻不重复和连续通过统计；AsyncStorage 保存最佳成绩、引导记录和设置；教程系统为每个游戏提供分步说明与图形演示。
模块4 主题与无障碍：统一暖色主题、棋盘配色、音效与触感反馈；交互元素提供 accessibilityLabel，帮助入口贯穿所有游戏。

方案最终达到的效果：
- 9 个可玩小游戏，覆盖反应、记忆、逻辑、观察、路径规划等能力；
- 随机关卡无固定关数，可无限挑战；
- 69 项自动化测试全部通过，TypeScript 严格模式 0 错误；
- 已生成 Android Release APK，支持 Android 7.0 及以上，可直接安装并离线运行；
- 同时提供无需密码的 Web 在线预览，便于评审快速体验。"""

SHOWCASE = """最终交付形态：Android 手机 App（APK 安装包，Android 7.0 及以上，可离线运行；文件名：求其-1.0.0-Android.apk）。
在线预览（无需密码）：https://qiuqi-app-re9n9et011.brewpage.app/
作品形态：Web 预览版用于评审快速体验；正式作品以 Android APK 为准。以下为首页、随机关卡设置和数织页面截图。"""

print("background chars", len(BACKGROUND))
print("codearts chars", len(CODEARTS))
print("tech chars", len(TECH))


def style_run(run, size=10.5, bold=False, color=None):
    run.font.name = "微软雅黑"
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "微软雅黑")
    run.font.size = Pt(size)
    run.font.bold = bold
    if color is not None:
        run.font.color.rgb = color


def reset_cell(cell):
    for paragraph in cell.paragraphs[1:]:
        paragraph._element.getparent().remove(paragraph._element)
    paragraph = cell.paragraphs[0]
    paragraph.text = ""
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
    paragraph.paragraph_format.space_before = Pt(0)
    paragraph.paragraph_format.space_after = Pt(3)
    paragraph.paragraph_format.line_spacing = 1.18
    return paragraph


def add_text(cell, text, first=False, size=10.5, bold=False, color=None,
             align=WD_ALIGN_PARAGRAPH.LEFT, space_before=0, space_after=3):
    paragraph = cell.paragraphs[0] if first else cell.add_paragraph()
    paragraph.alignment = align
    paragraph.paragraph_format.space_before = Pt(space_before)
    paragraph.paragraph_format.space_after = Pt(space_after)
    paragraph.paragraph_format.line_spacing = 1.18
    run = paragraph.add_run(text)
    style_run(run, size=size, bold=bold, color=color)
    return paragraph


def add_heading(cell, text, first=False):
    return add_text(cell, text, first=first, size=11, bold=True,
                    color=RGBColor(0x2D, 0x2A, 0x25), space_before=4, space_after=2)


doc = Document(SOURCE)
table = doc.tables[0]

# 作品名称
cell = table.cell(10, 1)
reset_cell(cell)
add_text(cell, "求其 · 极简解压小游戏合集", first=True, size=12, bold=True)

# 应用领域
cell = table.cell(11, 1)
reset_cell(cell)
add_text(cell, "休闲娱乐、数字疗愈、轻量注意力训练", first=True)

# 应用技术
cell = table.cell(12, 1)
reset_cell(cell)
add_text(cell, "核心开发：华为云码道 CodeArts 代码智能体，用于需求拆解、代码生成、重构、问题定位、测试和构建发布。", first=True, space_after=2)
add_text(cell, "技术栈：Expo SDK 58、React Native 0.88、React 19、TypeScript、React Native Web。", space_after=2)
add_text(cell, "交付形态：Android 手机 App（APK，Android 7.0 及以上，可直接安装、离线运行）；同时提供移动端 Web 预览用于评审快速体验。", space_after=2)

# 作品介绍
cell = table.cell(13, 1)
reset_cell(cell)
add_heading(cell, "1、方案的背景和价值", first=True)
for paragraph_text in BACKGROUND.split("\n\n"):
    add_text(cell, paragraph_text, space_after=3)
add_heading(cell, "2、华为云码道 CodeArts 的使用价值")
for paragraph_text in CODEARTS.split("\n\n"):
    add_text(cell, paragraph_text, space_after=3)

# 技术方案
cell = table.cell(14, 1)
reset_cell(cell)
add_heading(cell, "整体技术方案", first=True)
for paragraph_text in TECH.split("\n\n"):
    add_text(cell, paragraph_text, space_after=3)

# 作品展示
cell = table.cell(15, 1)
reset_cell(cell)
for index, line in enumerate(SHOWCASE.split("\n")):
    add_text(cell, line, first=index == 0, space_after=2)

image_paragraph = cell.add_paragraph()
image_paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
image_paragraph.paragraph_format.space_before = Pt(8)
image_paragraph.paragraph_format.space_after = Pt(2)
for filename, caption in [
    ("01-home.png", "首页"),
    ("24-campaign-setup.png", "随机关卡"),
    ("09a-sudoku-4x4.png", "数独"),
]:
    run = image_paragraph.add_run()
    shape = run.add_picture(str(SHOTS / filename), width=Inches(1.12))
    shape._inline.docPr.set("descr", caption)
    if filename != "09a-sudoku-4x4.png":
        image_paragraph.add_run("  ")

caption_paragraph = cell.add_paragraph()
caption_paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
caption_paragraph.paragraph_format.space_before = Pt(0)
caption_paragraph.paragraph_format.space_after = Pt(3)
caption_run = caption_paragraph.add_run("首页 / 随机关卡 / 数独")
style_run(caption_run, size=9, color=RGBColor(0x6C, 0x65, 0x5B))

DEST.parent.mkdir(parents=True, exist_ok=True)
doc.save(DEST)
print("saved", DEST)
print("size", DEST.stat().st_size)
