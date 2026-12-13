from docx import Document
from docx.shared import Pt
from pathlib import Path
import json

path = Path(r"D:\下载\【赛题1-模板1】创新赛-作品信息收集表-学校-队名-队长姓名-手机号 （初赛阶段）.docx")
doc = Document(path)
section = doc.sections[0]
print("page", section.page_width, section.page_height)
print("margins", section.left_margin, section.right_margin, section.top_margin, section.bottom_margin)
table = doc.tables[0]
for ri in [0,1,2,3,4,7,8,9,10,11,12,13,14,15]:
    cell = table.cell(ri, 1)
    print(f"\nROW {ri} cell id={id(cell._tc)}")
    for pi, p in enumerate(cell.paragraphs):
        print(f"  P{pi} style={p.style.name} align={p.alignment} before={p.paragraph_format.space_before} after={p.paragraph_format.space_after} line={p.paragraph_format.line_spacing}")
        for run in p.runs:
            print(f"    RUN {run.text!r} font={run.font.name} size={run.font.size} bold={run.bold} eastAsia={run._element.rPr.rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia') if run._element.rPr is not None and run._element.rPr.rFonts is not None else None}")
