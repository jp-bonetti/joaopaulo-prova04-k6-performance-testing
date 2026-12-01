import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/latest/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

export const getCrocodilesDuration = new Trend('get_crocodiles', true);
export const RateContentOK = new Rate('content_OK');

export const options = {
  thresholds: {
    http_req_failed: ['rate<0.05'],
    get_crocodiles: ['p(99)<500'],
    content_OK: ['rate>0.95']
  },
  stages: [
    { duration: '10s', target: 5 },
    { duration: '10s', target: 10 },
    { duration: '10s', target: 10 },
    { duration: '10s', target: 0 }
  ]
};

export function handleSummary(data) {
  return {
    './src/output/index.html': htmlReport(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true })
  };
}

export default function () {
  const baseUrl = 'https://test-api.k6.io/public/crocodiles/';
  const res = http.get(baseUrl, { headers: { Accept: 'application/json' } });
  let body = null;
  let validJson = false;

  try {
    body = res.json();
    validJson = true;
  } catch {
    body = null;
  }

  const validList = Array.isArray(body) && body.length > 0;
  const validContent =
    validList &&
    body.every(
      (crocodile) =>
        crocodile !== null &&
        typeof crocodile.id === 'number' &&
        typeof crocodile.name === 'string' &&
        typeof crocodile.sex === 'string' &&
        typeof crocodile.date_of_birth === 'string' &&
        typeof crocodile.age === 'number'
    );

  getCrocodilesDuration.add(res.timings.duration);
  RateContentOK.add(res.status === 200 && validContent);

  check(res, {
    'GET Crocodiles - Status 200': (r) => r.status === 200,
    'GET Crocodiles - Valid JSON': () => validJson,
    'GET Crocodiles - Non-empty list': () => validList,
    'GET Crocodiles - Valid content': () => validContent
  });

  sleep(1);
}
