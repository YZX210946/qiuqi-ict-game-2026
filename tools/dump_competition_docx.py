from docx import Document
from pathlib import Path
import json

path = Path(r"D:\下载\【赛题1-模板1】创新赛-作品信息收集表-学校-队名-队长姓名-手机号 （初赛阶段）.docx")
document = Document(path)
data = {
    "paragraphs": [
        {"index": i, "text": p.text, "style": p.style.name}
        for i, p in enumerate(document.paragraphs)
    ],
    "tables": [],
}
for ti, table in enumerate(document.tables):
    rows = []
    for ri, row in enumerate(table.rows):
        rows.append([
            {"text": cell.text, "style": None}
            for cell in row.cells
        ])
    data["tables"].append({"index": ti, "rows": rows, "cols": len(table.columns)})
Path("tools/competition_docx_dump.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
print("written")
