# Explainer video

Remotion source for the project page's explainer video. All scenes live in `src/Explainer.tsx`.

```bash
npm i
npx remotion studio                                   # preview and scrub
npx remotion render explainer ../static/videos/explainer.mp4 --image-format=png
npx remotion still explainer ../static/images/explainer_poster.jpg --frame=200 --image-format=jpeg
```

The grid in the second scene is the official split's real small-model labels (`aimo-interp/train-main-v2`),
and the results are Table 1 of the paper. The problem in the first scene is a toy example, not one from the paper.
