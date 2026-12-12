# Easy to Solve, Hard to Break?

Project page for **Easy to Solve, Hard to Break? Label-Free Prediction of Answer Robustness in Reasoning Models**
([arXiv:2611.38628](https://arxiv.org/abs/2611.38628)).

Code and paper artifacts:
[Small Models Track](https://github.com/farhanishraq17/BakeNekos-AIMO-Smol-Interpretability),
[Main Track](https://github.com/farhanishraq17/BakeNekos-AIMO-Large-Interpretability).

Static site: serve with `python -m http.server` and open the printed address.

The figures in `static/images/` are built from the paper sources (needs `pdflatex` and `pdftocairo`):

    python scripts/build_figures.py path/to/paper

The explainer video in `static/videos/` is rendered from the Remotion project in `explainer-video/` (see its README).

# Website License
<a rel="license" href="http://creativecommons.org/licenses/by-sa/4.0/"><img alt="Creative Commons License" style="border-width:0" src="https://i.creativecommons.org/l/by-sa/4.0/88x31.png" /></a><br />This work is licensed under a <a rel="license" href="http://creativecommons.org/licenses/by-sa/4.0/">Creative Commons Attribution-ShareAlike 4.0 International License</a>.
Template borrowed from [Nerfies](https://github.com/nerfies/nerfies.github.io).
