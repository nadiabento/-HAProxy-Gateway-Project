import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "1m", target: 600 }, // Base validada
    { duration: "1m", target: 780 }, // +30%
    { duration: "1m", target: 900 }, // +50%
    { duration: "1m", target: 1050 }, // +75%
    { duration: "1m", target: 1200 }, // Dobro dos 600
    { duration: "1m", target: 0 }, // Arrefecimento
  ],
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<500"],
  },
};

const URL = "http://clinicaprc.duckdns.org:8880";

export default function () {
  const r = http.get(`${URL}/api/health`);
  check(r, { "api 200": (x) => x.status === 200 });
  sleep(1);
}
