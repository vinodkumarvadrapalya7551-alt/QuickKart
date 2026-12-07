import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

test("allows Vercel origins and rejects unconfigured origins", () => {
  const environmentKeys = [
    "APP_ORIGIN",
    "CORS_ALLOWED_ORIGINS",
    "VERCEL_URL",
    "VERCEL_PROJECT_PRODUCTION_URL",
  ] as const;
  const previousEnvironment = new Map(environmentKeys.map((key) => [key, process.env[key]]));

  try {
    delete process.env.APP_ORIGIN;
    delete process.env.CORS_ALLOWED_ORIGINS;
    process.env.VERCEL_URL = "quickkart-preview.vercel.app";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "quickkart.vercel.app";

    const previewOrigin = "https://quickkart-preview.vercel.app";
    const previewResponse = proxy(
      new NextRequest(`${previewOrigin}/api/auth/login`, {
        headers: { origin: previewOrigin },
      }),
    );
    assert.equal(previewResponse.status, 200);
    assert.equal(previewResponse.headers.get("access-control-allow-origin"), previewOrigin);

    const productionOrigin = "https://quickkart.vercel.app";
    const productionResponse = proxy(
      new NextRequest(`${productionOrigin}/api/assistant`, {
        headers: { origin: productionOrigin },
      }),
    );
    assert.equal(productionResponse.status, 200);
    assert.equal(productionResponse.headers.get("access-control-allow-origin"), productionOrigin);

    const deniedResponse = proxy(
      new NextRequest(`${previewOrigin}/api/assistant`, {
        headers: { origin: "https://untrusted.example" },
      }),
    );
    assert.equal(deniedResponse.status, 403);
  } finally {
    for (const [key, value] of previousEnvironment) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
