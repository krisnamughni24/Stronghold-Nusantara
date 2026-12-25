"""Joins the source files in src/ into the single page public/index.html.

Usage: python3 build.py
The game has no dependencies to install: three.js is loaded from a CDN by the page itself.
If Node.js is installed, the joined script is syntax-checked as well.
"""
import pathlib, re, shutil, subprocess, tempfile

here = pathlib.Path(__file__).parent
src, out = here / "src", here / "public"
# Order matters: later files use what earlier ones define.
FILES = ["core.js", "world.js", "village.js", "nature.js", "army.js", "rivals.js", "campaign.js", "session.js", "naval.js",
         "models.js", "library.js", "surface.js", "gfx.js", "minimap.js", "sound.js", "story.js", "voice.js", "lang.js", "app.js"]

code = "\n".join((src / f).read_text(encoding="utf-8") for f in FILES)
# The sources export for Node tests; the browser page does not need those lines.
code = re.sub(r"^if \(typeof module.*\n", "", code, flags=re.M)
assert "</script" not in code, "a source file would close the page's <script> early"

if shutil.which("node"):
    with tempfile.TemporaryDirectory() as tmp:
        check = pathlib.Path(tmp) / "check.js"
        check.write_text("{\n" + code + "\n}", encoding="utf-8")
        subprocess.run(["node", "--check", str(check)], check=True)

out.mkdir(exist_ok=True)
page = (src / "page.html").read_text(encoding="utf-8").replace("/*CODE*/", code)
(out / "index.html").write_text(page, encoding="utf-8")
print("public/index.html", (out / "index.html").stat().st_size // 1024, "KB")
