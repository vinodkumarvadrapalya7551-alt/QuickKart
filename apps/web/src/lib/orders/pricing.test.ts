import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOrderFees } from "./pricing";

test("waives delivery at the free-delivery threshold", () => {
  assert.deepEqual(calculateOrderFees(19_899), {
    deliveryPaise: 2_500,
    handlingPaise: 400,
  });
  assert.deepEqual(calculateOrderFees(19_900), {
    deliveryPaise: 0,
    handlingPaise: 400,
  });
});

test("does not charge fees for an empty order", () => {
  assert.deepEqual(calculateOrderFees(0), {
    deliveryPaise: 0,
    handlingPaise: 0,
  });
});
