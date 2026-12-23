# book_alias.json → supabase/migrate_book_alias.sql  (python build_book_alias.py)
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
A = json.load(open(os.path.join(HERE, "book_alias.json"), encoding="utf-8"))


def q(s):
    return "'" + s.replace("'", "''") + "'"


rows = ",\n".join("  (public._title_key(%s), %s)" % (q(v), q(c)) for c, vs in A.items() for v in vs)
sql = open(os.path.join(HERE, "supabase", "book_alias.tmpl.sql"), encoding="utf-8").read().replace("--ROWS--", rows)
open(os.path.join(HERE, "supabase", "migrate_book_alias.sql"), "w", encoding="utf-8", newline="\n").write(sql)
