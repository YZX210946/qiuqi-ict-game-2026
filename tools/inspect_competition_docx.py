from docx import Document
from pathlib import Path

path = Path(r"D:\下载\【赛题1-模板1】创新赛-作品信息收集表-学校-队名-队长姓名-手机号 （初赛阶段）.docx")
document = Document(path)
print("PARAGRAPHS")
for index, paragraph in enumerate(document.paragraphs):
    text = paragraph.text.strip()
    if text:
        print(f"P{index}: {text!r}")
print("\nTABLES", len(document.tables))
for table_index, table in enumerate(document.tables):
    print(f"\nTABLE {table_index}: rows={len(table.rows)} cols={len(table.columns)}")
    for row_index, row in enumerate(table.rows):
        cells = []
        for cell in row.cells:
            cells.append(cell.text.replace("\n", " / "))
        print(f"R{row_index}: {cells}")
