# Animal Health Analytics Dashboard

A sleek, dark‑orange themed, client‑side analytics dashboard that visualises animal disease data, provides interactive exploration, and includes an in‑browser Naïve Bayes disease predictor.

## ✨ Features
- **Four SPA pages** – Overview, Disease Analysis, Animal Analysis, Prediction Engine
- **Rich visualisations** – Chart.js bar, donut, stacked, scatter, radial progress gauges
- **Dynamic filters** – Animal type, disease, gender, age range, vital‑sign status (global, instant updates)
- **In‑browser machine learning** – Naïve Bayes classifier trained on the supplied CSV
- **Responsive design** – Glass‑morphism cards, subtle micro‑animations, dark orange palette
- **Zero backend** – All logic runs locally in the browser; just serve the static files.

---

## 📸 Screenshots

### 🏠 Overview Page – Dashboard Summary
![Dashboard Overview](Images/1.jpeg)
> KPI cards (total records, unique diseases, model accuracy, healthy vs. diseased counts), Disease Distribution bar chart, and Animal Type donut chart.

### 📊 Overview Page – Top Diseases & Vitals Vigor
![Top Diseases by Animal Type & Vitals Vigor](Images/2.jpeg)
> Stacked bar chart showing top diseases per species, and a donut chart for Healthy vs. Diseased (High Risk) vitals classification.

---

### 🔬 Disease Analysis – Disease Frequency & Symptom Prevalence
![Disease Frequency & Symptom Prevalence](Images/3.jpeg)
> Ranked horizontal bar charts: Top 20 diseases by case count (left) and proportion of cases exhibiting each clinical sign (right).

### 📋 Disease Analysis – Clinical Vitals Summary Table
![Top Disease Clinical Vitals Summary](Images/4.jpeg)
> Tabular view of the top 10 diseases with average temperature, heart rate, and symptom rate progress bars for Appetite Loss, Vomiting, Diarrhea, Coughing, and Lameness.

---

### 🐾 Animal Analysis – Age & Gender Distribution
![Age Distribution & Gender Distribution](Images/5.jpeg)
> Age histogram grouped into 3‑year buckets and a gender split donut chart (Male vs. Female).

### 📈 Animal Analysis – Weight vs. Age Scatter Plot
![Weight vs. Age by Species](Images/6.jpeg)
> Scatter plot showing the relationship between physical size (kg) and age (years) across all 8 species.

### 🧬 Animal Analysis – Disease Proportions by Breed
![Disease Proportions by Breed](Images/7.jpeg)
> Table ranking the top 10 breeds by case count, with average weight, top disease, and disease prevalence percentage.

---

### 🤖 Prediction Engine – Diagnostic Input & Output
![Prediction Engine – Diagnostic Form & Results](Images/8.jpeg)
> Left: Diagnostic Input Form (animal type, breed, vitals, clinical symptoms). Right: Prediction Output with primary diagnosis, confidence gauge, health evaluation, and differential diagnosis probability chart.

### 📉 Prediction Engine – ML Model Performance by Species
![ML Model Performance by Species](Images/9.jpeg)
> Bar chart showing Naïve Bayes prediction accuracy per animal type on the 20% held‑out validation set.

---

## 🚀 Quick start
```bash
# From the project root (Desktop/Animal Health Analytics Dashboard)
python -m http.server 5500   # or any static‑file server of your choice
```
Open your browser at `http://localhost:5500` – the dashboard loads the CSV, trains the model, and renders the visualisations.

## 📂 Project structure
```
├─ index.html          # SPA skeleton, navigation, containers
├─ index.css           # Dark‑orange design system, variables, layout
├─ app.js              # Data loading, cleaning, ML, chart rendering, UI logic
├─ cleaned_animal_disease_prediction.csv  # Source data (431 rows)
├─ README.md           # ← you are here
└─ Images/             # Dashboard screenshots (1.jpeg – 9.jpeg, overview_dashboard.png)
```

## 🔧 Development & customization
- **Styling** – Edit `index.css` variables (`--orange`, `--bg`, etc.) to tweak the theme.
- **Charts** – All Chart.js configurations live in `app.js`; add new chart types by extending `renderChart(page)`.
- **ML model** – The Naïve Bayes implementation (`NaiveBayesClassifier`) can be swapped for a different algorithm if desired.
- **Data** – Replace `cleaned_animal_disease_prediction.csv` with a CSV matching the same column schema to visualise your own dataset.

## 📜 License
MIT – feel free to fork, modify, and share!

---
