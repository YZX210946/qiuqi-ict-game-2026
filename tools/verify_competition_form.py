from docx import Document
from pathlib import Path

path = Path(r"D:\Develop\ICT创新赛\release\求其-第十一届华为ICT大赛-作品信息收集表.docx")
doc = Document(path)
table = doc.tables[0]
print("tables", len(doc.tables), "rows", len(table.rows))
for ri in [1,2,4,5,6,7,10,11,12,13,14,15]:
    cell = table.cell(ri, 1)
    text = cell.text.strip()
    print(f"--- R{ri} ---")
    print(text[:2500])
    print("paragraphs", len(cell.paragraphs))
    print("images", len(cell._tc.xpath('.//a:blip')))
    for pi, p in enumerate(cell.paragraphs[:3]):
        print("  fmt", pi, p.style.name, p.alignment, p.paragraph_format.space_before, p.paragraph_format.space_after, [r.font.name for r in p.runs[:2]], [r.font.size.pt if r.font.size else None for r in p.runs[:2]])
