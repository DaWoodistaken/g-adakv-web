# G-AdaKV Academic Poster Website

Standalone, zero-dependency, multi-page static website for **G-AdaKV: Cross-Layer Dynamic KV Cache Management for Efficient LLM Inference**.

Target URL: **https://g-adakv.github.io/**

## Pages

- `index.html` — Poster overview (abstract, key metrics, architecture figure, summary tables, citation)
- `method.html` — Motivation, mathematical formulation, Algorithm 1 pseudocode, and zero-padding cache implementation
- `demo.html` — Interactive offline 32×8 KV budget allocation simulator powered by real empirical LongBench `.npz` data
- `results.html` — Filterable 16-task LongBench benchmark explorer, statistical significance, and GPU profiling tables
- `analysis.html` — Robustness gap, Pareto frontier, attention entropy correlation, overhead breakdown, and reproducibility commands

## Local Preview

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000/index.html` in your browser. All links and assets are relative and work without a build step or external CDN dependencies.

## Deploy to GitHub Pages (`https://g-adakv.github.io/`)

1. Create a free GitHub Organization named `g-adakv` (if `g-adakv` is taken, use `global-adakv` or `g-adakv-project`).
2. Inside that organization, create a **Public** empty repository named `g-adakv.github.io` (matching the organization name).
3. Push this repository:

```bash
git remote add origin https://github.com/g-adakv/g-adakv.github.io.git
git push -u origin main
```

4. In GitHub, open **Settings → Pages**, select **Source: Deploy from a branch**, **Branch: `main` / `/(root)`**, and click **Save**.

The `.nojekyll` file in the root disables Jekyll processing so GitHub Pages serves the static HTML/CSS/JS files directly.
