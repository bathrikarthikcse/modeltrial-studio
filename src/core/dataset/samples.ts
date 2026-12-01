import { DataRow, Dataset, ProblemType } from '../../types';
import { SeededPRNG } from '../../utils/prng';
import { buildDataset } from './profiler';

export interface SampleDatasetDescriptor {
  id: string;
  title: string;
  subtitle: string;
  problemType: ProblemType;
  recommendedTarget: string;
  rows: number;
  cols: number;
  highlights: string;
  build: () => Dataset;
}

function buildIrisSample(): Dataset {
  const rng = new SeededPRNG(101);
  const columns = ['sepal_length', 'sepal_width', 'petal_length', 'petal_width', 'species'];
  const specs = [
    { name: 'setosa', sl: [5.0, 0.35], sw: [3.4, 0.38], pl: [1.46, 0.17], pw: [0.24, 0.1] },
    { name: 'versicolor', sl: [5.94, 0.52], sw: [2.77, 0.31], pl: [4.26, 0.47], pw: [1.33, 0.2] },
    { name: 'virginica', sl: [6.59, 0.63], sw: [2.97, 0.32], pl: [5.55, 0.55], pw: [2.03, 0.27] },
  ];
  const rawRows: DataRow[] = [];
  for (const sp of specs) {
    for (let i = 0; i < 50; i++) {
      rawRows.push({
        sepal_length: Number((sp.sl[0] + rng.nextGaussian() * sp.sl[1]).toFixed(2)),
        sepal_width: Number((sp.sw[0] + rng.nextGaussian() * sp.sw[1]).toFixed(2)),
        petal_length: Number(Math.max(0.5, sp.pl[0] + rng.nextGaussian() * sp.pl[1]).toFixed(2)),
        petal_width: Number(Math.max(0.1, sp.pw[0] + rng.nextGaussian() * sp.pw[1]).toFixed(2)),
        species: sp.name,
      });
    }
  }
  return buildDataset({
    id: 'sample_iris',
    name: 'Iris Botanical Classification',
    sourceType: 'sample',
    fileSizeBytes: 5400,
    columns,
    rawRows: rng.shuffle(rawRows),
    targetColumn: 'species',
  });
}

function buildHousingSample(): Dataset {
  const rng = new SeededPRNG(202);
  const columns = [
    'median_income',
    'house_age',
    'avg_rooms',
    'population',
    'coastal_proximity',
    'median_house_value',
  ];
  const proximities = ['INLAND', 'NEAR BAY', 'NEAR OCEAN', '<1H OCEAN'];
  const rawRows: DataRow[] = [];
  for (let i = 0; i < 220; i++) {
    const income = Math.max(1.2, Math.min(14.0, 4.2 + rng.nextGaussian() * 1.9));
    const age = Math.round(Math.max(2, Math.min(52, 27 + rng.nextGaussian() * 12)));
    const rooms = Math.max(2.5, Math.min(10.5, 5.4 + rng.nextGaussian() * 1.1));
    const pop = Math.round(Math.max(180, 1250 + rng.nextGaussian() * 520));
    const prox = proximities[rng.nextInt(proximities.length)];
    const proxBonus = prox === 'NEAR OCEAN' ? 58 : prox === 'NEAR BAY' ? 46 : prox === '<1H OCEAN' ? 32 : -18;
    const noise = rng.nextGaussian() * 24;
    const price = Math.max(
      45,
      Number((42 + income * 38.5 + age * 0.75 + rooms * 9.5 + proxBonus + noise).toFixed(1))
    );

    const row: DataRow = {
      median_income: Number(income.toFixed(3)),
      house_age: age,
      avg_rooms: Number(rooms.toFixed(2)),
      population: pop,
      coastal_proximity: prox,
      median_house_value: price,
    };

    // Inject realistic missing values and mild outliers for preprocessing demos
    if (i % 19 === 0) row.avg_rooms = null;
    if (i % 27 === 0) row.house_age = null;
    if (i === 15 || i === 98) row.population = 9800; // outlier
    rawRows.push(row);
  }
  // Inject 3 duplicate rows
  rawRows.push({ ...rawRows[4] }, { ...rawRows[12] }, { ...rawRows[45] });

  return buildDataset({
    id: 'sample_housing',
    name: 'District Housing Valuation',
    sourceType: 'sample',
    fileSizeBytes: 12800,
    columns,
    rawRows,
    targetColumn: 'median_house_value',
  });
}

function buildChurnSample(): Dataset {
  const rng = new SeededPRNG(303);
  const columns = [
    'customer_id',
    'tenure_months',
    'monthly_charges',
    'support_tickets',
    'contract_type',
    'autopay_enabled',
    'churned',
  ];
  const contracts = ['Month-to-month', 'One year', 'Two year'];
  const rawRows: DataRow[] = [];

  for (let i = 0; i < 200; i++) {
    const tenure = Math.round(Math.max(1, Math.min(72, 26 + rng.nextGaussian() * 19)));
    const monthly = Number(Math.max(19, Math.min(125, 68 + rng.nextGaussian() * 24)).toFixed(2));
    const tickets = Math.max(0, Math.round(Math.abs(rng.nextGaussian() * 1.8)));
    const contract = contracts[rng.nextInt(contracts.length)];
    const autopay = rng.next() > 0.42;

    const logit =
      -0.9 +
      (contract === 'Month-to-month' ? 1.35 : contract === 'One year' ? -0.35 : -1.1) +
      (monthly - 65) * 0.028 -
      tenure * 0.045 +
      tickets * 0.48 -
      (autopay ? 0.55 : 0);
    const prob = 1 / (1 + Math.exp(-logit));
    const churned = rng.next() < prob ? 'Yes' : 'No';

    const row: DataRow = {
      customer_id: `CUST-${1000 + i}`,
      tenure_months: tenure,
      monthly_charges: monthly,
      support_tickets: tickets,
      contract_type: contract,
      autopay_enabled: autopay,
      churned,
    };

    if (i % 23 === 0) row.monthly_charges = null;
    if (i % 31 === 0) row.contract_type = null;
    rawRows.push(row);
  }

  return buildDataset({
    id: 'sample_churn',
    name: 'Subscription Customer Churn',
    sourceType: 'sample',
    fileSizeBytes: 11200,
    columns,
    rawRows,
    targetColumn: 'churned',
  });
}

export const SAMPLE_DATASETS: SampleDatasetDescriptor[] = [
  {
    id: 'sample_iris',
    title: 'Iris Botanical Classification',
    subtitle: '3-class flower morphology benchmark (clean numeric features)',
    problemType: 'classification',
    recommendedTarget: 'species',
    rows: 150,
    cols: 5,
    highlights: 'Multi-class classification · 2D decision boundary friendly',
    build: buildIrisSample,
  },
  {
    id: 'sample_housing',
    title: 'District Housing Valuation',
    subtitle: 'Continuous price prediction with missing values, outliers & duplicates',
    problemType: 'regression',
    recommendedTarget: 'median_house_value',
    rows: 223,
    cols: 6,
    highlights: 'Regression · Ideal for Preprocessing Impact Analyzer',
    build: buildHousingSample,
  },
  {
    id: 'sample_churn',
    title: 'Subscription Customer Churn',
    subtitle: 'Mixed numeric, categorical & boolean predictors plus an ID column',
    problemType: 'classification',
    recommendedTarget: 'churned',
    rows: 200,
    cols: 7,
    highlights: 'Binary classification · ROC-AUC & Health Checker diagnostics',
    build: buildChurnSample,
  },
];
