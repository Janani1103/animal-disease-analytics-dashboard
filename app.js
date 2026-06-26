/* ══════════════════════════════════════════════════
   ANIMAL DISEASE ANALYTICS DASHBOARD — app.js
   Naive Bayes ML + Chart.js + PapaParse
   ══════════════════════════════════════════════════ */

'use strict';

// ── GLOBALS ──────────────────────────────────────────
let rawData       = [];   // original cleaned rows
let workingData   = [];   // after filter applied
let mlModel       = null; // trained Naive Bayes
let mlStats       = {};   // accuracy, val size
let chartRegistry = {};   // Chart.js instances
let breedsMap     = {};   // animalType → breeds[]

const CSV_PATH = 'cleaned_animal_disease_prediction.csv';

// Chart.js default palette (orange-centric)
const PALETTE = [
    '#FF8C00','#FFA500','#FFC857','#FFB347','#FF7518',
    '#E87000','#FFD700','#F4A460','#FF6B35','#FF9F40',
    '#FFCA3A','#FF595E','#6A4C93','#1982C4','#8AC926',
    '#FF595E','#FFCA3A','#6A4C93','#1982C4','#8AC926'
];
const SPECIES_COLORS = {
    Dog:    '#FF8C00', Cat:    '#FFC857', Cow:    '#1982C4',
    Horse:  '#8AC926', Rabbit: '#FF595E', Sheep:  '#6A4C93',
    Goat:   '#F4A460', Pig:    '#FF6B35'
};

// ── DISEASE NAME STANDARDISATION MAP ──────────────────
const DISEASE_ALIAS = {
    'Blue Tongue Disease':              'Bluetongue',
    'Blue Tongue':                      'Bluetongue',
    'Blue Tongue Virus':                'Bluetongue',
    'Bluetongue Virus':                 'Bluetongue',
    'Foot-and-Mouth Disease':           'Foot and Mouth Disease',
    'Bovine Johne\'s Disease':          'Johne\'s Disease',
    'Canine Cough':                     'Kennel Cough',
    'Canine Heartworm Disease':         'Heartworm Disease',
    'Canine Infectious Hepatitis':      'Canine Hepatitis',
    'Canine Influenza':                 'Canine Flu',
    'Caprine Arthritis Encephalitis Virus': 'Caprine Arthritis Encephalitis',
    'Caprine Viral Arthritis':          'Caprine Arthritis',
    'Distemper':                        'Canine Distemper',
    'Equine Influenza Virus':           'Equine Influenza',
    'Feline Chlamydia':                 'Feline Chlamydiosis',
    'Feline Leukemia Virus':            'Feline Leukemia',
    'Feline Panleukopenia Virus':       'Feline Panleukopenia',
    'Panleukopenia':                    'Feline Panleukopenia',
    'Feline Respiratory Infection':     'Feline Upper Respiratory Infection',
    'Feline Rhinotracheitis':           'Feline Viral Rhinotracheitis',
    'Parvovirus':                       'Canine Parvovirus',
    'Porcine Epidemic Diarrhea Virus':  'Porcine Epidemic Diarrhea',
    'Rabbit Calicivirus':               'Rabbit Viral Hemorrhagic Disease',
    'Rabbit Hemorrhagic Disease':       'Rabbit Viral Hemorrhagic Disease',
    'Respiratory Syncytial Virus':      'Bovine Respiratory Syncytial Virus',
    'Respiratory Infection':            'Upper Respiratory Infection',
    'Scrapie Disease':                  'Scrapie',
    'West Nile Virus':                  'Equine West Nile Virus',
    'Bovine Parainfluenza':             'Bovine Influenza',
    'Bovine Respiratory Disease Complex': 'Bovine Respiratory Disease',
    'Leptospirosis':                    'Canine Leptospirosis',
    'Caprine Pleuropneumonia':          'Caprine Arthritis Encephalitis',
    'Caprine Respiratory Disease':      'Upper Respiratory Infection',
    'Arthritis':                        'Canine Hepatitis',
};

// Normal vitals ranges per species for health classification
const VITALS_NORMAL = {
    Dog:    { tempMin: 38.3, tempMax: 39.2, hrMin: 60,  hrMax: 140 },
    Cat:    { tempMin: 38.1, tempMax: 39.2, hrMin: 120, hrMax: 160 },
    Cow:    { tempMin: 38.0, tempMax: 39.0, hrMin: 60,  hrMax: 80  },
    Horse:  { tempMin: 37.5, tempMax: 38.5, hrMin: 28,  hrMax: 44  },
    Rabbit: { tempMin: 38.5, tempMax: 40.0, hrMin: 120, hrMax: 150 },
    Sheep:  { tempMin: 38.5, tempMax: 40.0, hrMin: 70,  hrMax: 80  },
    Goat:   { tempMin: 38.5, tempMax: 40.0, hrMin: 70,  hrMax: 80  },
    Pig:    { tempMin: 38.7, tempMax: 39.8, hrMin: 70,  hrMax: 100 },
};

// ── ENTRY POINT ────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    initUI();
    loadCSV(CSV_PATH);
});

// ── LOAD CSV ───────────────────────────────────────────
function loadCSV(path) {
    setStatus('Loading dataset…', 'orange');
    Papa.parse(path, {
        download: true,
        header:   true,
        skipEmptyLines: true,
        complete: (results) => {
            processData(results.data);
        },
        error: () => {
            setStatus('CSV load failed — check file path', 'red');
            console.error('Could not load CSV. Ensure the dashboard is served from the same folder as the CSV.');
        }
    });
}

// ── PROCESS & CLEAN DATA ──────────────────────────────
function processData(rows) {
    // Step 1: parse and coerce types
    let parsed = rows.map(r => {
        const temp = parseFloat((r.Body_Temperature || '').replace('°C', ''));
        const hr   = parseInt(r.Heart_Rate, 10);
        const age  = parseFloat(r.Age);
        const wt   = parseFloat(r.Weight);
        return {
            Animal_Type:      (r.Animal_Type || '').trim(),
            Breed:            (r.Breed || '').trim(),
            Age:              isNaN(age) ? null : age,
            Gender:           (r.Gender || '').trim(),
            Weight:           isNaN(wt)  ? null : wt,
            Symptom_1:        (r.Symptom_1 || '').trim(),
            Symptom_2:        (r.Symptom_2 || '').trim(),
            Symptom_3:        (r.Symptom_3 || '').trim(),
            Symptom_4:        (r.Symptom_4 || '').trim(),
            Duration:         parseDuration(r.Duration),
            Appetite_Loss:    (r.Appetite_Loss   || '').trim(),
            Vomiting:         (r.Vomiting        || '').trim(),
            Diarrhea:         (r.Diarrhea        || '').trim(),
            Coughing:         (r.Coughing        || '').trim(),
            Labored_Breathing:(r.Labored_Breathing || '').trim(),
            Lameness:         (r.Lameness        || '').trim(),
            Skin_Lesions:     (r.Skin_Lesions    || '').trim(),
            Nasal_Discharge:  (r.Nasal_Discharge || '').trim(),
            Eye_Discharge:    (r.Eye_Discharge   || '').trim(),
            Body_Temp:        isNaN(temp) ? null : temp,
            Heart_Rate:       isNaN(hr)   ? null : hr,
            Disease_Prediction: standardiseName(r.Disease_Prediction || ''),
        };
    });

    // Step 2: remove rows with missing critical fields
    parsed = parsed.filter(r =>
        r.Animal_Type && r.Disease_Prediction &&
        r.Body_Temp !== null && r.Heart_Rate !== null &&
        r.Age !== null
    );

    // Step 3: remove duplicates (string-key based)
    const seen = new Set();
    parsed = parsed.filter(r => {
        const key = `${r.Animal_Type}|${r.Breed}|${r.Age}|${r.Gender}|${r.Weight}|${r.Disease_Prediction}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    // Step 4: add health classification
    parsed = parsed.map(addHealthStatus);

    rawData     = parsed;
    workingData = [...rawData];

    // Build breed map
    breedsMap = {};
    rawData.forEach(r => {
        if (!breedsMap[r.Animal_Type]) breedsMap[r.Animal_Type] = new Set();
        breedsMap[r.Animal_Type].add(r.Breed);
    });
    for (const k in breedsMap) breedsMap[k] = [...breedsMap[k]].sort();

    // Train model
    const modelResult = trainNaiveBayes(rawData);
    mlModel = modelResult.model;
    mlStats = modelResult.stats;

    // Populate filter selects
    populateFilters();
    populatePredictionForm();

    // Render
    updateDashboard();

    setStatus(`${rawData.length} records loaded`, 'green');
    document.getElementById('lbl-record-count').textContent = `${rawData.length} records loaded`;
}

function parseDuration(str) {
    if (!str) return null;
    str = str.toLowerCase().trim();
    if (str.includes('week')) return parseFloat(str) * 7;
    return parseFloat(str) || null;
}

function standardiseName(name) {
    name = name.trim();
    return DISEASE_ALIAS[name] || name;
}

function addHealthStatus(r) {
    const norms = VITALS_NORMAL[r.Animal_Type] || { tempMin: 38.0, tempMax: 40.0, hrMin: 50, hrMax: 160 };
    const symptomFields = ['Appetite_Loss','Vomiting','Diarrhea','Coughing','Labored_Breathing','Lameness','Skin_Lesions','Nasal_Discharge','Eye_Discharge'];
    const symptomCount = symptomFields.filter(f => r[f] === 'Yes').length;
    const tempOk = r.Body_Temp >= norms.tempMin && r.Body_Temp <= norms.tempMax;
    const hrOk   = r.Heart_Rate >= norms.hrMin  && r.Heart_Rate <= norms.hrMax;
    r.Health_Status = (tempOk && hrOk && symptomCount <= 3) ? 'Healthy' : 'Diseased';
    r.Symptom_Count = symptomCount;
    return r;
}

// ── NAIVE BAYES CLASSIFIER ────────────────────────────
function trainNaiveBayes(data) {
    // shuffle and split 80/20
    const shuffled = [...data].sort(() => Math.random() - 0.5);
    const splitIdx = Math.floor(shuffled.length * 0.8);
    const trainSet = shuffled.slice(0, splitIdx);
    const valSet   = shuffled.slice(splitIdx);

    // class priors
    const classCounts  = {};
    const featureCounts = {};  // { disease: { feature_val: count } }
    const totalPerClass = {};

    const features = ['Animal_Type', 'Gender', 'Appetite_Loss', 'Vomiting', 'Diarrhea',
                      'Coughing', 'Labored_Breathing', 'Lameness', 'Skin_Lesions',
                      'Nasal_Discharge', 'Eye_Discharge'];

    trainSet.forEach(r => {
        const cls = r.Disease_Prediction;
        classCounts[cls] = (classCounts[cls] || 0) + 1;
        if (!featureCounts[cls]) featureCounts[cls] = {};
        features.forEach(f => {
            const val = r[f] || 'Unknown';
            const key = `${f}::${val}`;
            featureCounts[cls][key] = (featureCounts[cls][key] || 0) + 1;
        });
    });

    const totalTrain = trainSet.length;
    const classes    = Object.keys(classCounts);

    // vocabulary size for each feature for Laplace smoothing
    const vocabPerFeature = {};
    features.forEach(f => {
        const vals = new Set(trainSet.map(r => r[f] || 'Unknown'));
        vocabPerFeature[f] = vals.size;
    });

    function predict(sample) {
        const scores = {};
        classes.forEach(cls => {
            let logProb = Math.log((classCounts[cls] + 1) / (totalTrain + classes.length));
            features.forEach(f => {
                const val = sample[f] || 'Unknown';
                const key = `${f}::${val}`;
                const count = (featureCounts[cls] && featureCounts[cls][key]) || 0;
                const denom = (classCounts[cls] || 0) + vocabPerFeature[f];
                logProb += Math.log((count + 1) / (denom + 1));
            });
            scores[cls] = logProb;
        });
        // softmax-style normalisation for confidence
        const maxScore = Math.max(...Object.values(scores));
        const expScores = {};
        let total = 0;
        classes.forEach(cls => {
            expScores[cls] = Math.exp(scores[cls] - maxScore);
            total += expScores[cls];
        });
        const probs = {};
        classes.forEach(cls => { probs[cls] = expScores[cls] / total; });
        const sorted = Object.entries(probs).sort((a,b) => b[1] - a[1]);
        return { disease: sorted[0][0], confidence: sorted[0][1], top5: sorted.slice(0, 5) };
    }

    // Accuracy per species on val set
    let correct = 0;
    const speciesStats = {};
    valSet.forEach(r => {
        const pred = predict(r);
        if (pred.disease === r.Disease_Prediction) correct++;
        const sp = r.Animal_Type;
        if (!speciesStats[sp]) speciesStats[sp] = { correct: 0, total: 0 };
        speciesStats[sp].total++;
        if (pred.disease === r.Disease_Prediction) speciesStats[sp].correct++;
    });

    const accuracy = valSet.length ? (correct / valSet.length) : 0;
    return {
        model: { predict, classes },
        stats: { accuracy, valSize: valSet.length, speciesStats }
    };
}

// ── UPDATE DASHBOARD ──────────────────────────────────
function updateDashboard() {
    updateKPIs();
    const activePage = document.querySelector('.page.active');
    if (activePage) renderPage(activePage.id);
}

function updateKPIs() {
    const d = workingData;
    const diseases = new Set(d.map(r => r.Disease_Prediction));
    const healthy  = d.filter(r => r.Health_Status === 'Healthy').length;
    const diseased = d.length - healthy;
    // most common disease
    const dCount = {};
    d.forEach(r => { dCount[r.Disease_Prediction] = (dCount[r.Disease_Prediction] || 0) + 1; });
    const topDisease = Object.entries(dCount).sort((a,b) => b[1]-a[1])[0] || ['–', 0];

    setText('val-total',        d.length.toLocaleString());
    setText('val-diseases',     diseases.size.toLocaleString());
    setText('val-accuracy',     mlStats.accuracy ? `${(mlStats.accuracy*100).toFixed(1)}%` : '–');
    setText('val-acc-sub',      mlStats.valSize ? `Validated on ${mlStats.valSize} samples` : 'Training…');
    setText('val-healthy',      healthy.toLocaleString());
    setText('val-healthy-pct',  d.length ? `${((healthy/d.length)*100).toFixed(1)}% of total` : '0%');
    setText('val-diseased',     diseased.toLocaleString());
    setText('val-diseased-pct', d.length ? `${((diseased/d.length)*100).toFixed(1)}% of total` : '0%');
    setText('val-common',       topDisease[0]);
    setText('val-common-count', `${topDisease[1]} cases`);
}

function renderPage(pageId) {
    switch(pageId) {
        case 'page-overview':   renderOverview();   break;
        case 'page-disease':    renderDisease();    break;
        case 'page-animal':     renderAnimal();     break;
        case 'page-prediction': renderPrediction(); break;
    }
}

// ── PAGE 1: OVERVIEW ──────────────────────────────────
function renderOverview() {
    // Disease Distribution bar chart (top 15)
    const dCount = countBy(workingData, 'Disease_Prediction');
    const top15  = sortedTop(dCount, 15);
    createOrUpdateChart('chart-disease-dist', {
        type: 'bar',
        data: {
            labels: top15.map(d => truncate(d[0], 28)),
            datasets: [{
                label: 'Cases',
                data:  top15.map(d => d[1]),
                backgroundColor: top15.map((_,i) => PALETTE[i % PALETTE.length]),
                borderRadius: 5,
                borderSkipped: false,
            }]
        },
        options: barOptions({ title: '', indexAxis: 'x', maxX: top15[0]?.[1] })
    });

    // Animal Type Donut
    const aCount = countBy(workingData, 'Animal_Type');
    const animals = Object.entries(aCount);
    createOrUpdateChart('chart-animal-dist', {
        type: 'doughnut',
        data: {
            labels: animals.map(a => a[0]),
            datasets: [{
                data:  animals.map(a => a[1]),
                backgroundColor: animals.map(a => SPECIES_COLORS[a[0]] || PALETTE[0]),
                borderColor: '#1a1a1a',
                borderWidth: 2,
                hoverOffset: 6,
            }]
        },
        options: donutOptions()
    });

    // Disease by Animal Type stacked bar (top 5 diseases per species)
    renderDiseaseByAnimal();

    // Vigor donut
    const healthy  = workingData.filter(r => r.Health_Status === 'Healthy').length;
    const diseased = workingData.length - healthy;
    createOrUpdateChart('chart-vigor-donut', {
        type: 'doughnut',
        data: {
            labels: ['Healthy (Stable)', 'Diseased (High Risk)'],
            datasets: [{
                data: [healthy, diseased],
                backgroundColor: ['#22c55e', '#ef4444'],
                borderColor: '#1a1a1a',
                borderWidth: 2,
                hoverOffset: 6,
            }]
        },
        options: donutOptions()
    });
}

function renderDiseaseByAnimal() {
    const speciesList = [...new Set(workingData.map(r => r.Animal_Type))].sort();
    // find global top 6 diseases
    const dCount = countBy(workingData, 'Disease_Prediction');
    const top6Diseases = sortedTop(dCount, 6).map(d => d[0]);

    const datasets = top6Diseases.map((disease, i) => ({
        label: truncate(disease, 24),
        data: speciesList.map(sp => {
            return workingData.filter(r => r.Animal_Type === sp && r.Disease_Prediction === disease).length;
        }),
        backgroundColor: PALETTE[i % PALETTE.length],
        borderRadius: 3,
    }));

    createOrUpdateChart('chart-disease-by-animal', {
        type: 'bar',
        data: { labels: speciesList, datasets },
        options: {
            ...barOptions({ stacked: true }),
            plugins: {
                legend: { display: true, position: 'right', labels: { color: '#888', font: { family: 'Outfit', size: 11 }, boxWidth: 12, padding: 10 } },
                tooltip: { ...tooltipStyle() }
            },
            scales: {
                x: { stacked: true, ...axisStyle() },
                y: { stacked: true, ...axisStyle() }
            }
        }
    });
}

// ── PAGE 2: DISEASE ANALYSIS ──────────────────────────
function renderDisease() {
    // Horizontal bar – disease frequency top 20
    const dCount = countBy(workingData, 'Disease_Prediction');
    const top20  = sortedTop(dCount, 20);
    createOrUpdateChart('chart-disease-freq', {
        type: 'bar',
        data: {
            labels:   top20.map(d => truncate(d[0], 32)),
            datasets: [{
                label: 'Cases',
                data:  top20.map(d => d[1]),
                backgroundColor: top20.map((_,i) => PALETTE[i % PALETTE.length]),
                borderRadius: 4,
                borderSkipped: false,
            }]
        },
        options: barOptions({ indexAxis: 'y', showLegend: false })
    });

    // Symptom prevalence horizontal bar
    const symptomFields = [
        ['Appetite_Loss','Appetite Loss'],['Vomiting','Vomiting'],
        ['Diarrhea','Diarrhea'],['Coughing','Coughing'],
        ['Labored_Breathing','Labored Breathing'],['Lameness','Lameness'],
        ['Skin_Lesions','Skin Lesions'],['Nasal_Discharge','Nasal Discharge'],
        ['Eye_Discharge','Eye Discharge']
    ];
    const n = workingData.length || 1;
    const sympData = symptomFields.map(([f, label]) => ({
        label,
        count: workingData.filter(r => r[f] === 'Yes').length
    })).sort((a,b) => b.count - a.count);

    createOrUpdateChart('chart-symptom-prev', {
        type: 'bar',
        data: {
            labels: sympData.map(s => s.label),
            datasets: [{
                label: '% of cases',
                data:  sympData.map(s => +((s.count/n)*100).toFixed(1)),
                backgroundColor: sympData.map((_,i) => PALETTE[i % PALETTE.length]),
                borderRadius: 4,
                borderSkipped: false,
            }]
        },
        options: barOptions({ indexAxis: 'y', maxX: 100, xLabel: '% of Cases', showLegend: false })
    });

    // Disease vitals table (top 20)
    renderDiseaseVitalsTable();
}

function renderDiseaseVitalsTable() {
    const dCount = countBy(workingData, 'Disease_Prediction');
    const top20  = sortedTop(dCount, 20).map(d => d[0]);
    const tbody  = document.getElementById('tbody-disease-vitals');
    if (!tbody) return;

    const symptomFields = ['Appetite_Loss','Vomiting','Diarrhea','Coughing','Lameness'];
    tbody.innerHTML = top20.map((disease, i) => {
        const rows = workingData.filter(r => r.Disease_Prediction === disease);
        const n    = rows.length;
        const avgTemp = avg(rows.map(r => r.Body_Temp));
        const avgHR   = avg(rows.map(r => r.Heart_Rate));
        const sympPcts = symptomFields.map(f => Math.round((rows.filter(r => r[f]==='Yes').length/n)*100));

        return `<tr>
            <td>${i+1}</td>
            <td><span class="badge-disease">${disease}</span></td>
            <td><span class="badge-num">${n}</span></td>
            <td>${avgTemp.toFixed(1)}</td>
            <td>${Math.round(avgHR)}</td>
            ${sympPcts.map(p => `<td><div class="bar-cell"><div class="bar-cell-bar" style="width:${p}px;max-width:80px"></div><span>${p}%</span></div></td>`).join('')}
        </tr>`;
    }).join('');
}

// ── PAGE 3: ANIMAL ANALYSIS ───────────────────────────
function renderAnimal() {
    // Age histogram (bins 0-3, 3-6, 6-9, …)
    const bins = ['0-3','3-6','6-9','9-12','12-15','15+'];
    const binCounts = [0,0,0,0,0,0];
    workingData.forEach(r => {
        const a = r.Age;
        if      (a < 3)  binCounts[0]++;
        else if (a < 6)  binCounts[1]++;
        else if (a < 9)  binCounts[2]++;
        else if (a < 12) binCounts[3]++;
        else if (a < 15) binCounts[4]++;
        else             binCounts[5]++;
    });

    createOrUpdateChart('chart-age-hist', {
        type: 'bar',
        data: {
            labels: bins,
            datasets: [{
                label: 'Number of Cases',
                data:  binCounts,
                backgroundColor: bins.map((_,i) => PALETTE[i]),
                borderRadius: 5,
                borderSkipped: false,
            }]
        },
        options: barOptions({ xLabel: 'Age Group (years)', yLabel: 'Cases', showLegend: false })
    });

    // Gender donut
    const gCount = countBy(workingData, 'Gender');
    createOrUpdateChart('chart-gender-donut', {
        type: 'doughnut',
        data: {
            labels: Object.keys(gCount),
            datasets: [{
                data: Object.values(gCount),
                backgroundColor: ['#3b82f6','#ec4899'],
                borderColor: '#1a1a1a',
                borderWidth: 2,
                hoverOffset: 6,
            }]
        },
        options: donutOptions()
    });

    // Weight vs Age scatter by species
    const speciesList = [...new Set(workingData.map(r => r.Animal_Type))].sort();
    const scatterDatasets = speciesList.map(sp => ({
        label: sp,
        data: workingData
            .filter(r => r.Animal_Type === sp && r.Weight !== null)
            .map(r => ({ x: r.Age, y: r.Weight })),
        backgroundColor: (SPECIES_COLORS[sp] || PALETTE[0]) + 'aa',
        borderColor:     SPECIES_COLORS[sp] || PALETTE[0],
        borderWidth: 1,
        pointRadius: 5,
        pointHoverRadius: 7,
    }));
    createOrUpdateChart('chart-weight-scatter', {
        type: 'scatter',
        data: { datasets: scatterDatasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true, position: 'right', labels: { color: '#888', font: { family: 'Outfit', size: 11 }, boxWidth: 12, padding: 10 } },
                tooltip: { ...tooltipStyle(), callbacks: { label: ctx => `${ctx.dataset.label}: ${ctx.raw.y} kg @ ${ctx.raw.x} yrs` } }
            },
            scales: {
                x: { ...axisStyle(), title: { display: true, text: 'Age (Years)', color: '#888', font: { family: 'Outfit' } } },
                y: { ...axisStyle(), title: { display: true, text: 'Weight (kg)',  color: '#888', font: { family: 'Outfit' } } }
            }
        }
    });

    // Breed table
    renderBreedTable();
}

function renderBreedTable() {
    // Group by breed
    const groups = {};
    workingData.forEach(r => {
        const k = `${r.Animal_Type}||${r.Breed}`;
        if (!groups[k]) groups[k] = { Animal_Type: r.Animal_Type, Breed: r.Breed, rows: [] };
        groups[k].rows.push(r);
    });
    const sorted = Object.values(groups).sort((a,b) => b.rows.length - a.rows.length).slice(0, 30);

    const tbody = document.getElementById('tbody-breed');
    if (!tbody) return;
    tbody.innerHTML = sorted.map((g, i) => {
        const n = g.rows.length;
        const avgW = avg(g.rows.map(r => r.Weight)).toFixed(1);
        const dCount = countBy(g.rows, 'Disease_Prediction');
        const topD   = sortedTop(dCount, 1)[0] || ['–', 0];
        const pct    = ((topD[1]/n)*100).toFixed(0);
        return `<tr>
            <td>${i+1}</td>
            <td><span style="color:${SPECIES_COLORS[g.Animal_Type]||'#FF8C00'};font-weight:700">${g.Animal_Type}</span></td>
            <td>${g.Breed}</td>
            <td><span class="badge-num">${n}</span></td>
            <td>${avgW}</td>
            <td><span class="badge-disease">${topD[0]}</span></td>
            <td><span class="badge-pct">${pct}%</span></td>
        </tr>`;
    }).join('');
}

// ── PAGE 4: PREDICTION ────────────────────────────────
function renderPrediction() {
    // Model performance per species bar chart
    if (mlStats.speciesStats) {
        const species = Object.keys(mlStats.speciesStats).sort();
        const accs    = species.map(sp => {
            const s = mlStats.speciesStats[sp];
            return s.total ? +((s.correct/s.total)*100).toFixed(1) : 0;
        });
        createOrUpdateChart('chart-model-perf', {
            type: 'bar',
            data: {
                labels: species,
                datasets: [{
                    label: 'Accuracy (%)',
                    data:  accs,
                    backgroundColor: species.map(sp => SPECIES_COLORS[sp] || PALETTE[0]),
                    borderRadius: 5,
                    borderSkipped: false,
                }]
            },
            options: barOptions({ yLabel: 'Accuracy (%)', maxY: 100, showLegend: false })
        });
    }
}

// ── PREDICTION FORM ───────────────────────────────────
function populatePredictionForm() {
    const animalSel = document.getElementById('pred-animal');
    const breedSel  = document.getElementById('pred-breed');
    if (!animalSel || !breedSel) return;

    animalSel.innerHTML = '';
    Object.keys(breedsMap).sort().forEach(sp => {
        const opt = document.createElement('option');
        opt.value = sp; opt.textContent = sp;
        animalSel.appendChild(opt);
    });

    const updateBreeds = () => {
        const sp = animalSel.value;
        breedSel.innerHTML = (breedsMap[sp] || []).map(b => `<option value="${b}">${b}</option>`).join('');
    };
    animalSel.addEventListener('change', updateBreeds);
    updateBreeds();
}

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('prediction-form');
    if (form) {
        form.addEventListener('submit', e => {
            e.preventDefault();
            runPrediction();
        });
    }
});

function runPrediction() {
    if (!mlModel) return;
    const sample = {
        Animal_Type:       document.getElementById('pred-animal').value,
        Breed:             document.getElementById('pred-breed').value,
        Gender:            document.getElementById('pred-gender').value,
        Age:               parseFloat(document.getElementById('pred-age').value) || 3,
        Weight:            parseFloat(document.getElementById('pred-weight').value) || 15,
        Body_Temp:         parseFloat(document.getElementById('pred-temp').value) || 39.0,
        Heart_Rate:        parseInt(document.getElementById('pred-hr').value, 10) || 100,
        Appetite_Loss:     document.getElementById('symp-appetite').checked  ? 'Yes' : 'No',
        Vomiting:          document.getElementById('symp-vomiting').checked  ? 'Yes' : 'No',
        Diarrhea:          document.getElementById('symp-diarrhea').checked  ? 'Yes' : 'No',
        Coughing:          document.getElementById('symp-coughing').checked  ? 'Yes' : 'No',
        Labored_Breathing: document.getElementById('symp-breathing').checked ? 'Yes' : 'No',
        Lameness:          document.getElementById('symp-lameness').checked  ? 'Yes' : 'No',
        Skin_Lesions:      document.getElementById('symp-skin').checked      ? 'Yes' : 'No',
        Nasal_Discharge:   document.getElementById('symp-nasal').checked     ? 'Yes' : 'No',
        Eye_Discharge:     document.getElementById('symp-eye').checked       ? 'Yes' : 'No',
    };

    const result = mlModel.predict(sample);
    displayPredictionResult(sample, result);
}

function displayPredictionResult(sample, result) {
    document.getElementById('pred-placeholder').classList.add('hidden');
    const resultEl = document.getElementById('pred-result');
    resultEl.classList.remove('hidden');

    // Disease name
    setText('result-disease-name', result.disease);
    setText('result-disease-desc', `Naive Bayes confidence: ${(result.confidence*100).toFixed(1)}%`);

    // Gauge animation
    animateGauge(result.confidence);

    // Vitals evaluation
    const norms = VITALS_NORMAL[sample.Animal_Type] || { tempMin: 38.0, tempMax: 40.0, hrMin: 50, hrMax: 160 };
    const tempOk = sample.Body_Temp >= norms.tempMin && sample.Body_Temp <= norms.tempMax;
    const hrOk   = sample.Heart_Rate >= norms.hrMin  && sample.Heart_Rate <= norms.hrMax;
    const sympFields = ['Appetite_Loss','Vomiting','Diarrhea','Coughing','Labored_Breathing','Lameness','Skin_Lesions','Nasal_Discharge','Eye_Discharge'];
    const sympCount = sympFields.filter(f => sample[f] === 'Yes').length;
    const healthy = tempOk && hrOk && sympCount <= 3;

    setHTML('res-temp-status', `<span class="${tempOk?'status-ok':'status-bad'}">${tempOk?'Normal':'Elevated'} (${sample.Body_Temp}°C)</span>`);
    setHTML('res-hr-status',   `<span class="${hrOk?'status-ok':'status-warn'}">${hrOk?'Normal':'Abnormal'} (${sample.Heart_Rate} bpm)</span>`);
    setHTML('res-symp-load',   `${sympCount}/9 symptoms`);
    setHTML('res-vigor',       `<span class="${healthy?'status-ok':'status-bad'}">${healthy?'Healthy (Stable)':'Diseased (High Risk)'}</span>`);

    // Model meta
    setText('meta-acc', `Accuracy: ${(mlStats.accuracy*100).toFixed(1)}%`);
    setText('meta-val', `Val: ${mlStats.valSize} samples`);

    // Alternative predictions bar chart
    createOrUpdateChart('chart-alt-pred', {
        type: 'bar',
        data: {
            labels:   result.top5.map(d => truncate(d[0], 24)),
            datasets: [{
                label: 'Probability',
                data:  result.top5.map(d => +(d[1]*100).toFixed(2)),
                backgroundColor: result.top5.map((_,i) => PALETTE[i]),
                borderRadius: 4,
                borderSkipped: false,
            }]
        },
        options: barOptions({ yLabel: 'Probability (%)', maxY: 100, showLegend: false })
    });
}

function animateGauge(confidence) {
    const arc = document.getElementById('gauge-arc');
    const val = document.getElementById('gauge-value');
    if (!arc || !val) return;
    const circumference = 2 * Math.PI * 50;  // r=50
    const offset = circumference * (1 - confidence);
    arc.style.strokeDashoffset = offset;
    // colour based on confidence
    arc.style.stroke = confidence >= 0.6 ? '#22c55e' : confidence >= 0.35 ? '#FF8C00' : '#ef4444';
    val.textContent = `${(confidence*100).toFixed(1)}%`;
}

// ── FILTERS & POPULATION ──────────────────────────────
function populateFilters() {
    populateSelect('filter-animal', [...new Set(rawData.map(r => r.Animal_Type))].sort());
    populateSelect('filter-disease', [...new Set(rawData.map(r => r.Disease_Prediction))].sort());
}

function populateSelect(id, values) {
    const sel = document.getElementById(id);
    if (!sel) return;
    const first = sel.options[0];
    sel.innerHTML = '';
    sel.appendChild(first.cloneNode(true));
    values.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v; opt.textContent = v;
        sel.appendChild(opt);
    });
}

function applyFilters() {
    const animal  = document.getElementById('filter-animal').value;
    const disease = document.getElementById('filter-disease').value;
    const gender  = document.querySelector('input[name="filter-gender"]:checked')?.value || 'all';
    const ageMin  = parseFloat(document.getElementById('filter-age-min').value) || 0;
    const ageMax  = parseFloat(document.getElementById('filter-age-max').value) || 25;
    const health  = document.getElementById('filter-health').value;

    workingData = rawData.filter(r => {
        if (animal  !== 'all' && r.Animal_Type     !== animal)  return false;
        if (disease !== 'all' && r.Disease_Prediction !== disease) return false;
        if (gender  !== 'all' && r.Gender           !== gender)  return false;
        if (r.Age < ageMin || r.Age > ageMax)                    return false;
        if (health  !== 'all' && r.Health_Status    !== health)  return false;
        return true;
    });

    // update breadcrumb filter desc
    const parts = [];
    if (animal  !== 'all') parts.push(animal);
    if (disease !== 'all') parts.push(disease);
    if (gender  !== 'all') parts.push(gender);
    if (health  !== 'all') parts.push(health);
    const desc = parts.length ? `Filters: ${parts.join(', ')}` : 'No active filters';
    setText('footer-filter-desc', desc);

    updateDashboard();
}

// ── UI EVENTS ─────────────────────────────────────────
function initUI() {
    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const page = item.dataset.page;
            navigateTo(page);
        });
    });

    // Sidebar toggle
    document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
        const sidebar = document.getElementById('sidebar');
        const main    = document.querySelector('.main-wrap');
        sidebar.classList.toggle('open');
        sidebar.classList.toggle('collapsed');
        main.classList.toggle('expanded');
    });

    // Filters
    document.getElementById('filter-animal')?.addEventListener('change', applyFilters);
    document.getElementById('filter-disease')?.addEventListener('change', applyFilters);
    document.querySelectorAll('input[name="filter-gender"]').forEach(r => r.addEventListener('change', applyFilters));
    document.getElementById('filter-age-min')?.addEventListener('input', debounce(applyFilters, 400));
    document.getElementById('filter-age-max')?.addEventListener('input', debounce(applyFilters, 400));
    document.getElementById('filter-health')?.addEventListener('change', applyFilters);

    // Reset
    document.getElementById('btn-reset-filters')?.addEventListener('click', () => {
        document.getElementById('filter-animal').value = 'all';
        document.getElementById('filter-disease').value = 'all';
        document.querySelector('input[name="filter-gender"][value="all"]').checked = true;
        document.getElementById('filter-age-min').value = 0;
        document.getElementById('filter-age-max').value = 25;
        document.getElementById('filter-health').value = 'all';
        applyFilters();
    });

    // Reload
    document.getElementById('btn-reload')?.addEventListener('click', () => {
        setStatus('Reloading…', 'orange');
        loadCSV(CSV_PATH);
    });

    // File upload
    document.getElementById('file-upload')?.addEventListener('change', e => {
        const file = e.target.files[0];
        if (!file) return;
        setStatus(`Loading ${file.name}…`, 'orange');
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => { processData(results.data); },
            error:   ()       => { setStatus('File parse failed', 'red'); }
        });
    });
}

function navigateTo(page) {
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

    const navEl  = document.getElementById(`nav-${page}`);
    const pageEl = document.getElementById(`page-${page}`);
    if (navEl)  navEl.classList.add('active');
    if (pageEl) {
        pageEl.classList.add('active');
        // Re-init Lucide for newly rendered icons
        lucide.createIcons();
        renderPage(`page-${page}`);
    }

    // Breadcrumb
    const labels = { overview: 'Overview', disease: 'Disease Analysis', animal: 'Animal Analysis', prediction: 'Prediction Engine' };
    setText('breadcrumb', `Home / ${labels[page] || page}`);
}

// ── CHART.JS HELPERS ──────────────────────────────────
function createOrUpdateChart(id, config) {
    if (chartRegistry[id]) {
        chartRegistry[id].destroy();
        delete chartRegistry[id];
    }
    const canvas = document.getElementById(id);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    chartRegistry[id] = new Chart(ctx, config);
    return chartRegistry[id];
}

Chart.defaults.font.family = 'Outfit';
Chart.defaults.color        = '#888';

function axisStyle() {
    return {
        grid:  { color: 'rgba(255,255,255,0.04)' },
        ticks: { color: '#888', font: { family: 'Outfit', size: 11 } },
        border: { color: 'rgba(255,255,255,0.06)' }
    };
}

function tooltipStyle() {
    return {
        backgroundColor: '#1e1e1e',
        borderColor:      '#333',
        borderWidth:      1,
        titleColor:       '#f0f0f0',
        bodyColor:        '#aaa',
        padding:          10,
        cornerRadius:     8,
    };
}

function barOptions({ indexAxis='x', showLegend=false, stacked=false, maxX, maxY, xLabel, yLabel } = {}) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis,
        plugins: {
            legend:  { display: showLegend, labels: { color: '#888', font: { family:'Outfit', size:11 }, boxWidth:12, padding:10 } },
            tooltip: { ...tooltipStyle() }
        },
        scales: {
            x: {
                stacked,
                ...axisStyle(),
                max: maxX || maxY || undefined,
                title: xLabel ? { display: true, text: xLabel, color:'#888', font:{ family:'Outfit' } } : undefined,
                ticks: { maxRotation: 40, color:'#888', font:{ family:'Outfit', size:10 } }
            },
            y: {
                stacked,
                ...axisStyle(),
                max: maxY || undefined,
                title: yLabel ? { display: true, text: yLabel, color:'#888', font:{ family:'Outfit' } } : undefined,
            }
        }
    };
}

function donutOptions() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
            legend:  { position: 'bottom', labels: { color: '#888', font: { family:'Outfit', size:11 }, boxWidth:12, padding:10 } },
            tooltip: { ...tooltipStyle() }
        }
    };
}

// ── UTILITY ───────────────────────────────────────────
function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}
function setHTML(id, val) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = val;
}
function countBy(arr, key) {
    const out = {};
    arr.forEach(r => { out[r[key]] = (out[r[key]] || 0) + 1; });
    return out;
}
function sortedTop(obj, n) {
    return Object.entries(obj).sort((a,b) => b[1]-a[1]).slice(0, n);
}
function avg(nums) {
    const valid = nums.filter(n => n !== null && !isNaN(n));
    return valid.length ? valid.reduce((a,b) => a+b, 0) / valid.length : 0;
}
function truncate(str, max) {
    return str && str.length > max ? str.slice(0, max) + '…' : (str || '');
}
function setStatus(msg, type) {
    const text = document.getElementById('status-text');
    const dot  = document.querySelector('.status-dot');
    if (text) text.textContent = msg;
    if (dot)  {
        dot.className = 'status-dot';
        if (type) dot.classList.add(type);
    }
}
function debounce(fn, delay) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
}
