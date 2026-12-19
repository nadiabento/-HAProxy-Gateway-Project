import http from "k6/http";
import { check, sleep } from "k6";

// Login: pequeno, para não bater no limite de tentativas (429)
export const options = {
  vus: 3,
  duration: "30s",
  thresholds: {
    http_req_duration: ["p(95)<1500"],
  },
};

const URL = "http://clinicaprc.duckdns.org:8880";

export default function () {
  const body = JSON.stringify({
    email: __ENV.EMAIL,
    password: __ENV.PASSWORD,
  });
  const r = http.post(`${URL}/api/auth/login`, body, {
    headers: { "Content-Type": "application/json" },
  });
  check(r, {
    "login 200": (x) => x.status === 200,
    "tem token": (x) =>
      (x.json("token") || x.json("accessToken")) !== undefined,
  });
  sleep(3);
}
