import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/latest/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

export const getCrocodilesDuration = new Trend('get_crocodiles', true);
export const RateContentOK = new Rate('content_OK');

export const options = {
  vus: 7,
  thresholds: {
    http_req_failed: ['rate<0.25'],
    http_req_duration: ['p(90)<6800']
  },
  stages: [
    { duration: '1m', target: 92 },
    { duration: '1m30s', target: 92 },
    { duration: '1m', target: 0 }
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
