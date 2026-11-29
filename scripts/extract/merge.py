"""Merge the outputs of layout.py runs over different exports into one bank.

usage: python merge.py <taxonomy.txt> <out_dir> <layout_out> [<layout_out> ...]

Each layout_out is a layout.py output directory (questions.json and glyphs.svg) made with the
same taxonomy; each holds the questions its PDFs contain. Questions come out in taxonomy order,
each taken from the first directory that has it (list the original export first, so a question
that appears in several exports keeps the version the bank already had). The glyph sprite is
the union of the sprites, trimmed to the glyphs the bank uses. Glyph ids hash the glyph's shape,
so the same id from two exports is the same glyph; its outline can differ in the last rounding
digit (same path structure), and the first directory's copy is kept.
"""
import json
import os
import re
import sys

NUM = r"-?\d+(?:\.\d+)?(?:e-?\d+)?"


def load_taxonomy(path):
    order = []
    for line in open(path, encoding="utf-8"):
        m = re.match(r"^([MR]\d+[a-z]*\d*) ([0-9a-f]{8}) (.*)$", line.rstrip("\n"))
        if m:
            order.append((m.group(1), m.group(2), m.group(3)))
    return order


def load_sprite(path):
    return dict(re.findall(r'<path id="([^"]+)" d="([^"]*)"/>', open(path).read()))


def main():
    tax, out, srcs = sys.argv[1], sys.argv[2], sys.argv[3:]
    if not srcs:
        raise SystemExit(__doc__)
    found = [{q["id"]: q for q in json.load(open(os.path.join(s, "questions.json"), encoding="utf-8"))} for s in srcs]

    bank, missing, taken = [], [], [0] * len(srcs)
    for code, qid, desc in load_taxonomy(tax):
        for k, qs in enumerate(found):
            if qid in qs:
                q = qs[qid]
                if q["code"] != code or q["pattern"] != desc:
                    raise SystemExit(f"{qid}: {srcs[k]} was made with a different taxonomy")
                bank.append(q)
                taken[k] += 1
                break
        else:
            missing.append(f"{code} {qid}")
    if missing:
        raise SystemExit("not in any export: " + ", ".join(missing))

    lib = {}
    for s in srcs:
        for gid, d in load_sprite(os.path.join(s, "glyphs.svg")).items():
            if gid not in lib:
                lib[gid] = d
            elif re.sub(NUM, "#", lib[gid]) != re.sub(NUM, "#", d):
                raise SystemExit(f"glyph {gid} differs in shape between exports")
    text = json.dumps(bank, ensure_ascii=False)
    used = set(re.findall(r'href=\\"#(g[0-9a-f]+)\\"', text))
    if used - lib.keys():
        raise SystemExit(f"glyphs missing from every sprite: {sorted(used - lib.keys())[:5]}")

    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "questions.json"), "w", encoding="utf-8") as fh:
        json.dump(bank, fh, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(out, "glyphs.svg"), "w") as fh:
        fh.write('<svg xmlns="http://www.w3.org/2000/svg"><defs>')
        for gid in sorted(used):
            fh.write(f'<path id="{gid}" d="{lib[gid]}"/>')
        fh.write("</defs></svg>")
    print(f"questions {len(bank)} (" + ", ".join(f"{n} from {s}" for n, s in zip(taken, srcs)) + f"), glyphs {len(used)}")


if __name__ == "__main__":
    main()
