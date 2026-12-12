"""Build static/images/ from the paper sources: the result panels and the animated overview.

    python scripts/build_figures.py path/to/paper      (the folder that holds figures/)

Needs pdflatex and pdftocairo (MiKTeX or TeX Live, with poppler).

Result panels: each figure PDF becomes an SVG, and a panel is that SVG with its viewBox set to a
PANELS box. Overview: figures/fig_method.tex is compiled on its own, then each SVG element joins the
smallest STEPS box that contains it; steps fade in one after another, the full diagram holds, then
the loop restarts. Boxes are in PDF points, origin top-left. If a figure's layout changes, update them.
"""
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIGURES = Path(sys.argv[1]).resolve() / "figures"
OUT = ROOT / "static/images"

# panel: (figure, x0, y0, x1, y1). Figures 2 and 3 start below their title line, which the slider heading repeats.
PANELS = {
    "signals_reverse": ("fig_direction_inversion", 0, 10.5, 203, 119.91),
    "offline_vs_hidden": ("fig_direction_inversion", 203, 10.5, 393.65, 119.91),
    "many_directions": ("fig_probe_reads", 0, 10.5, 218.5, 111.6),
    "steering": ("fig_probe_reads", 218.5, 10.5, 394.56, 111.6),
    "validation_batch": ("fig_ladder", 0, 0, 393.12, 165.5),
    "validation_per_call": ("fig_ladder", 0, 165.5, 393.12, 357.41),
}

# The paper sets text in Times; the figure cites Eq. (3), which the page tags with the same number.
STANDALONE = r"""\documentclass[border=2pt]{standalone}
\usepackage[T1]{fontenc}
\renewcommand{\rmdefault}{ptm}
\usepackage{amsmath,xcolor,tikz}
\usetikzlibrary{arrows.meta}
\renewcommand{\eqref}[1]{(3)}
\begin{document}
\input{fig_method}
\end{document}
"""

GAP, FADE, HOLD, END = 0.5, 0.53, 5.33, 0.67  # seconds: between steps, per-step fade, full-diagram hold, fade-out

# (x0, y0, x1, y1) in reveal order. Index 0 is unused, so step i starts at GAP * i.
STEPS = [
    None,
    (0, 0, 398.5, 56),            # test-time lane + title
    (5, 10, 44, 52),              # Problem p
    (31, 35, 57, 45),             # arrow -> model
    (54.5, 10, 95, 52),           # Model m, stacked layers
    (93, 30, 115.5, 50),          # arrows -> states
    (105.5, 10, 156.5, 52),       # States h_l(p)
    (147.5, 30, 172.5, 50),       # arrows -> probes
    (160.5, 10, 207, 52),         # Ridge probes
    (195, 30, 224, 50),           # fan-in -> score
    (213.5, 10, 267, 52),         # Difficulty score D_m(p)
    (257, 35, 274.5, 45),         # arrow -> decision
    (272, 10, 319.5, 52.5),       # Decision
    (317, 29, 352, 50),           # yes / no branches
    (350, 10, 390, 52.5),         # Prediction: robust, spurious
    (0, 53.9, 398.5, 90),         # offline lane + title
    (6, 63.5, 198, 87),           # Training target t(p)
    (180, 49, 187.5, 66),         # offline arrow -> probes
    (198.5, 63.5, 395, 87),       # Threshold tau_m
    (292, 49.5, 299.5, 66),       # offline arrow -> decision
]
TOL = 0.8

SVG, XLINK = "http://www.w3.org/2000/svg", "http://www.w3.org/1999/xlink"
ET.register_namespace("", SVG)
ET.register_namespace("xlink", XLINK)


def to_svg(pdf, tmp):
    out = Path(tmp) / (pdf.stem + ".svg")
    subprocess.run(["pdftocairo", "-svg", str(pdf), str(out)], check=True)
    return out


def points(el):
    """Rough outline points of an element: path coordinates (cairo emits absolute pairs) or glyph origins."""
    tag = el.tag.split("}")[1]
    if tag == "path":
        n = [float(v) for v in re.findall(r"-?[\d.]+(?:e-?\d+)?", el.get("d", ""))]
        pts = list(zip(n[::2], n[1::2]))
        if el.get("transform"):
            a, b, c, d, e, f = map(float, re.findall(r"-?[\d.]+", el.get("transform")))
            pts = [(a * x + c * y + e, b * x + d * y + f) for x, y in pts]
        return pts
    if tag == "use":
        return [(float(el.get("x")), float(el.get("y")))]
    return [p for ch in el for p in points(ch)]


def step_of(el):
    pts = points(el)
    x0, y0 = min(p[0] for p in pts), min(p[1] for p in pts)
    x1, y1 = max(p[0] for p in pts), max(p[1] for p in pts)
    fits = [i for i, r in enumerate(STEPS) if r and r[0] - TOL <= x0 and r[1] - TOL <= y0
            and x1 <= r[2] + TOL and y1 <= r[3] + TOL]
    assert fits, f"no step box contains ({x0:.1f}, {y0:.1f}, {x1:.1f}, {y1:.1f}): {ET.tostring(el)[:120]}"
    return min(fits, key=lambda i: (STEPS[i][2] - STEPS[i][0]) * (STEPS[i][3] - STEPS[i][1]))


def build_panels(tmp):
    svgs = {}
    for name, (fig, x0, y0, x1, y1) in PANELS.items():
        if fig not in svgs:
            svgs[fig] = to_svg(FIGURES / f"{fig}.pdf", tmp).read_text(encoding="utf-8")
        w, h = x1 - x0, y1 - y0
        box = f'width="{w:g}" height="{h:g}" viewBox="{x0:g} {y0:g} {w:g} {h:g}"'
        text, n = re.subn(r'width="[\d.]+" height="[\d.]+" viewBox="[\d. ]+"', box, svgs[fig], count=1)
        assert n == 1, f"{fig}: root <svg> size not found"
        (OUT / f"{name}.svg").write_text(text, encoding="utf-8", newline="\n")
    print(f"{len(PANELS)} result panels")


def build_overview(tmp):
    shutil.copy(FIGURES / "fig_method.tex", tmp)
    (Path(tmp) / "overview.tex").write_text(STANDALONE)
    subprocess.run(["pdflatex", "-interaction=nonstopmode", "-halt-on-error", "overview.tex"],
                   cwd=tmp, check=True, stdout=subprocess.DEVNULL)
    tree = ET.parse(to_svg(Path(tmp) / "overview.pdf", tmp))
    svg = tree.getroot()
    used = set()
    for el in svg:
        tag = el.tag.split("}")[1]
        if tag == "defs":  # glyph outlines
            continue
        kids = [step_of(u) for u in el] if tag == "g" else []
        if kids and len(set(kids)) > 1:  # a text run spanning several steps: tag glyphs individually
            targets = list(zip(el, kids))
        else:
            targets = [(el, step_of(el))]
        for t, s in targets:
            t.set("class", f"s{s}")
            used.add(s)

    empty = set(range(1, len(STEPS))) - used
    assert not empty, f"step boxes with no elements: {sorted(empty)}"

    total = GAP * len(STEPS) + FADE + HOLD + END
    pct = lambda t: f"{100 * t / total:.2f}%"
    css = [f".s{i}{{animation:k{i} {total:.2f}s ease-out infinite}}"
           f"@keyframes k{i}{{0%,{pct(GAP * i)}{{opacity:0;translate:0 3px}}"
           f"{pct(GAP * i + FADE)},{pct(total - END)}{{opacity:1;translate:0 0}}100%{{opacity:0}}}}"
           for i in sorted(used)]
    css.append("@media (prefers-reduced-motion:reduce){svg [class]{animation:none}}")
    style = ET.Element(f"{{{SVG}}}style")
    style.text = "\n".join(css)
    svg.insert(0, style)
    tree.write(OUT / "overview_anim.svg", encoding="utf-8", xml_declaration=True)
    print(f"overview_anim.svg: {len(used)} steps, {total:.1f}s loop")


with tempfile.TemporaryDirectory() as tmp:
    build_panels(tmp)
    build_overview(tmp)
