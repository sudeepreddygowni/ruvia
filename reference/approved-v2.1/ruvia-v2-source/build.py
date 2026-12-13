# Rebuilds canvas/*.dc.html from src/. Run: python3 build.py
import pathlib
d = pathlib.Path(__file__).parent; s = d / 'src'; out = d / 'canvas'
eng = (s/'finance-engine.js').read_text().replace("if (typeof module !== 'undefined') module.exports = RV;\n", '')
(out/'Workspace.dc.html').write_text((s/'workspace.template.html').read_text().replace('/*ENGINE*/', eng).replace('/*LOGIC*/', (s/'workspace-logic.js').read_text()))
(out/'Main.dc.html').write_text((s/'landing.template.html').read_text().replace('/*LIGHTFALL*/', (s/'lightfall.js').read_text()).replace('/*LOGIC*/', (s/'landing-logic.js').read_text()))
print('rebuilt canvas/Main.dc.html and canvas/Workspace.dc.html')
