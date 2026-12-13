from docx import Document
from pathlib import Path
from docx.shared import Emu

path = Path(r"D:\下载\【赛题1-模板1】创新赛-作品信息收集表-学校-队名-队长姓名-手机号 （初赛阶段）.docx")
doc = Document(path)
table = doc.tables[0]
print("section content width", doc.sections[0].page_width - doc.sections[0].left_margin - doc.sections[0].right_margin)
print("grid cols", len(table.columns))
for i, col in enumerate(table.columns):
    print("col", i, col.width, "inches", None if col.width is None else col.width / 914400)
print("table width", table.autofit, table._tbl.tblGrid.gridCol_lst if hasattr(table._tbl.tblGrid,'gridCol_lst') else '')
from docx.oxml.ns import qn
grid = table._tbl.tblGrid
for gc in grid.gridCol_lst:
    print("gridCol", gc.get(qn('w:w')), "dxa")
for ri in [7,13,14,15]:
    print("row",ri,"height", table.rows[ri].height)
