"""Tạo docs/DATABASE_COT.md từ cấu trúc cơ sở dữ liệu thật (không đọc dữ liệu).

Cần Supabase CLI đã đăng nhập và: supabase link --project-ref <mã dự án>
Chạy ở gốc kho: python scripts/make_db_doc.py
"""
import datetime
import json
import pathlib
import re
import shutil
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "DATABASE_COT.md"
CMD = {"SELECT": "đọc", "INSERT": "thêm", "UPDATE": "sửa", "DELETE": "xoá", "ALL": "tất cả"}


def cell(s):
    return re.sub(r"\s+", " ", str(s)).replace("|", "\\|")


def load():
    exe = shutil.which("supabase") or "supabase"
    r = subprocess.run([exe, "db", "query", "--linked", "-f", "scripts/db_schema_doc.sql", "-o", "json"],
                       cwd=ROOT, capture_output=True, encoding="utf-8", timeout=90)
    if r.returncode:
        raise SystemExit(r.stderr)
    return json.loads(r.stdout)["rows"][0]["schema"]["tables"]


def table(t):
    out = [f"## `{t['name']}`" + (" (view)" if t["view"] else ""), ""]
    cons = t["constraints"] or []
    fk, checks, keys = {}, [], []
    for c in cons:
        m = re.match(r"FOREIGN KEY \((\w+)\) REFERENCES ([\w.]+)\((\w+)\)(.*)", c["def"])
        if m:
            fk[m[1]] = f"→ `{m[2]}.{m[3]}`" + (", xoá theo" if "ON DELETE CASCADE" in m[4] else ", xoá thì để trống" if "SET NULL" in m[4] else "")
        elif c["type"] == "c":
            checks.append(c["def"])
        else:
            keys.append(c["def"])
    out += ["| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |", "|---|---|---|---|---|"]
    for c in t["columns"]:
        d = "tự tăng" if c["identity"] else "tự tính" if c["gen"] else f"`{cell(c['def'])}`" if c["def"] else ""
        need = "" if t["view"] else "có" if c["notnull"] else "không"
        out.append(f"| `{c['name']}` | {c['type']} | {need} | {d} | {fk.get(c['name'], '')} |")
    out.append("")
    if t["view"]:
        safe = any("security_invoker" in o and o.split("=")[1] in ("true", "on", "1") for o in t["options"] or [])
        out += ["Quyền: " + ("theo RLS của bảng gốc (`security_invoker`)." if safe else "**không** theo RLS của người gọi."), ""]
        return out
    for title, items in (("Khoá", keys), ("Ràng buộc", checks), ("Chỉ mục thêm", [re.sub(r"^CREATE ", "", i) for i in t["indexes"] or []]),
                         ("Trigger", [f"{x['name']} → {x['func']}()" for x in t["triggers"] or []])):
        if items:
            out += [f"{title}:", ""] + [f"- `{cell(i)}`" for i in items] + [""]
    if not t["rls"]:
        out += ["Quyền: **CHƯA BẬT RLS**.", ""]
    elif not t["policies"]:
        out += ["Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.", ""]
    else:
        out += ["Quyền (RLS):", ""]
        for p in t["policies"]:
            cond = [f"khi `{cell(p['using'])}`"] if p["using"] else []
            cond += [f"giá trị ghi phải thoả `{cell(p['check'])}`"] if p["check"] else []
            out.append(f"- **{CMD[p['cmd']]}**: " + "; ".join(cond))
        out.append("")
    return out


def main():
    ts = load()
    day = datetime.date.today().strftime("%d/%m/%Y")
    n = sum(not t["view"] for t in ts)
    out = ["# Tra cứu từng bảng, từng cột", "",
           f"Tạo tự động ngày {day} từ cơ sở dữ liệu thật: {n} bảng, {len(ts) - n} view. **Đừng sửa tay**; "
           "chạy `python scripts/make_db_doc.py` sau mỗi migration.", "",
           "Ý nghĩa các bảng, hàm và việc tự chạy: [DATABASE.md](DATABASE.md).", "",
           " · ".join(f"[{t['name']}](#{t['name']}{'-view' if t['view'] else ''})" for t in ts), ""]
    for t in ts:
        out += table(t)
    OUT.write_text("\n".join(out).rstrip() + "\n", encoding="utf-8", newline="\n")
    print(f"{OUT.name}: {n} bảng, {len(ts) - n} view, {sum(len(t['columns']) for t in ts)} cột")


if __name__ == "__main__":
    main()
