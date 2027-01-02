# G-AdaKV Academic Poster Website

Standalone, zero-dependency, multi-page static website for **G-AdaKV: Cross-Layer Dynamic KV Cache Management for Efficient LLM Inference**.

Authors: **Davut Yasir Cano**, **Emir Zal Öztunç**, **Oğuzhan Çelik**, **Mehmet Tunçel** (Istanbul Technical University).

## Pages

- `index.html` — Poster overview (abstract, key metrics, architecture figure, Question-Aware B=128–2048 summary tables, citation, contact)
- `method.html` — Motivation, mathematical formulation, Algorithm 1 pseudocode, HPO configuration (`α=0.05, window=16, maxpool k=9`), and zero-padding cache implementation
- `demo.html` — Interactive offline 32×8 KV budget allocation simulator powered by real empirical LongBench `.npz` data
- `results.html` — Filterable 16-task LongBench Question-Aware benchmark explorer (`B = 128 – 2048`), margin statistics, and GPU profiling tables
- `analysis.html` — Budget scaling curves, cross-model selection, attention entropy correlation, overhead breakdown, and reproducibility commands

## Local Preview

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000/index.html` in your browser. All links and assets are relative and work without a build step or external CDN dependencies.

## Deploy to GitHub Pages

1. Push changes on `main`:

```bash
git push -u origin main
```

2. In GitHub, open **Settings → Pages**, select **Source: Deploy from a branch**, **Branch: `main` / `/(root)`**, and click **Save**.

The `.nojekyll` file in the root disables Jekyll processing so GitHub Pages serves the static HTML/CSS/JS files directly.
